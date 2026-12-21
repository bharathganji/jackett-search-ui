import { getApiHeaders, parseApiError } from "./apiClient";

export interface SSEFrame {
  event: string;
  data: string;
}

export interface SSEParser {
  feed: (chunk: string) => void;
  flush: () => void;
}

export class SSETimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SSETimeoutError";
  }
}

export class SSEHttpError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "SSEHttpError";
    this.status = status;
  }
}

/**
 * WHATWG-compliant incremental Server-Sent Events (SSE) parser.
 * Handles arbitrary chunk boundaries, \n / \r\n / \r line endings,
 * comment lines, event: headers, and multi-line data: fields.
 */
export function createSSEParser(onEvent: (frame: SSEFrame) => void): SSEParser {
  let lineBuffer = "";
  let currentEvent = "";
  let dataLines: string[] = [];
  let skipLeadingLF = false;

  const dispatchEvent = () => {
    if (dataLines.length === 0 && !currentEvent) {
      return;
    }
    const frame: SSEFrame = {
      event: currentEvent || "message",
      data: dataLines.join("\n"),
    };
    currentEvent = "";
    dataLines = [];
    onEvent(frame);
  };

  const processLine = (line: string) => {
    if (line === "") {
      dispatchEvent();
      return;
    }

    // Comment line
    if (line.startsWith(":")) {
      return;
    }

    const colonIndex = line.indexOf(":");
    let field: string;
    let value: string;

    if (colonIndex === -1) {
      field = line;
      value = "";
    } else {
      field = line.slice(0, colonIndex);
      value = line.slice(colonIndex + 1);
      if (value.startsWith(" ")) {
        value = value.slice(1);
      }
    }

    if (field === "event") {
      currentEvent = value;
    } else if (field === "data") {
      dataLines.push(value);
    }
  };

  const feed = (chunk: string) => {
    if (!chunk) return;

    let pos = 0;
    const len = chunk.length;

    if (skipLeadingLF) {
      skipLeadingLF = false;
      if (chunk.charCodeAt(0) === 10) {
        pos = 1;
      }
    }

    while (pos < len) {
      const lfIndex = chunk.indexOf("\n", pos);
      const crIndex = chunk.indexOf("\r", pos);

      if (lfIndex === -1 && crIndex === -1) {
        lineBuffer += chunk.slice(pos);
        break;
      }

      let breakIndex: number;
      let isCR = false;
      if (crIndex !== -1 && (lfIndex === -1 || crIndex < lfIndex)) {
        breakIndex = crIndex;
        isCR = true;
      } else {
        breakIndex = lfIndex;
      }

      const segment = chunk.slice(pos, breakIndex);
      if (lineBuffer.length > 0) {
        processLine(lineBuffer + segment);
        lineBuffer = "";
      } else {
        processLine(segment);
      }

      pos = breakIndex + 1;
      if (isCR) {
        if (pos < len) {
          if (chunk.charCodeAt(pos) === 10) {
            pos++;
          }
        } else {
          skipLeadingLF = true;
        }
      }
    }
  };

  const flush = () => {
    if (lineBuffer.length > 0) {
      processLine(lineBuffer);
      lineBuffer = "";
    }
    dispatchEvent();
  };

  return { feed, flush };
}

export interface StreamSSEOptions {
  url: string;
  method?: "GET" | "POST";
  body?: unknown;
  signal: AbortSignal;
  inactivityTimeoutMs?: number;
  onEvent: (frame: SSEFrame) => void;
}

export const DEFAULT_SSE_INACTIVITY_TIMEOUT_MS = 135_000;

/**
 * Unified fetch() + ReadableStream SSE client for GET and POST search streams.
 * Supports optional Bearer auth headers, FastAPI error detail parsing,
 * inactivity timeout reset on every chunk, and clean AbortSignal cancellation.
 */
export async function streamSSE({
  url,
  method = "GET",
  body,
  signal,
  inactivityTimeoutMs = DEFAULT_SSE_INACTIVITY_TIMEOUT_MS,
  onEvent,
}: StreamSSEOptions): Promise<void> {
  const internalController = new AbortController();
  let timedOut = false;
  let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

  const clearInactivityTimer = () => {
    if (inactivityTimer !== null) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
  };

  const resetInactivityTimer = () => {
    clearInactivityTimer();
    if (inactivityTimeoutMs > 0) {
      inactivityTimer = setTimeout(() => {
        timedOut = true;
        internalController.abort();
      }, inactivityTimeoutMs);
    }
  };

  const onExternalAbort = () => {
    clearInactivityTimer();
    internalController.abort();
  };

  if (signal.aborted) {
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    throw abortErr;
  }

  signal.addEventListener("abort", onExternalAbort, { once: true });

  try {
    resetInactivityTimer();

    const extraHeaders: Record<string, string> = {
      Accept: "text/event-stream",
    };
    if (method === "POST") {
      extraHeaders["Content-Type"] = "application/json";
    }

    const fetchInit: RequestInit = {
      method,
      headers: getApiHeaders(extraHeaders),
      signal: internalController.signal,
    };

    if (method === "POST" && body !== undefined) {
      fetchInit.body = JSON.stringify(body);
    }

    const response = await fetch(url, fetchInit);
    resetInactivityTimer();

    if (!response.ok) {
      const errorMessage = await parseApiError(response);
      throw new SSEHttpError(response.status, errorMessage);
    }

    if (!response.body) {
      throw new Error("No response body received from search stream");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const parser = createSSEParser(onEvent);

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          const remaining = decoder.decode();
          if (remaining) {
            parser.feed(remaining);
          }
          parser.flush();
          break;
        }

        resetInactivityTimer();
        if (value) {
          parser.feed(decoder.decode(value, { stream: true }));
        }
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // Ignore if already released
      }
    }
  } catch (err) {
    if (timedOut) {
      throw new SSETimeoutError(
        `Search timed out after ${Math.round(inactivityTimeoutMs / 1000)} seconds of inactivity`
      );
    }
    throw err;
  } finally {
    clearInactivityTimer();
    signal.removeEventListener("abort", onExternalAbort);
  }
}
