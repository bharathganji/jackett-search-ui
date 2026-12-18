/**
 * Shared timeout-aware fetch helper and structured HTTP/timeout errors.
 * Uses standard Web APIs (AbortController + setTimeout) for compatibility
 * across browsers, Vitest jsdom, and Cloudflare Workers.
 */

export class FetchTimeoutError extends Error {
  constructor(message = "Request timed out") {
    super(message);
    this.name = "FetchTimeoutError";
  }
}

export class ApiHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

export interface FetchWithTimeoutOptions extends Omit<RequestInit, "signal"> {
  signal?: AbortSignal | null | undefined;
  timeoutMs: number;
  timeoutMessage?: string;
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  options: FetchWithTimeoutOptions
): Promise<Response> {
  const { signal: callerSignal, timeoutMs, timeoutMessage, ...init } = options;

  if (callerSignal?.aborted) {
    const abortErr = new Error("The operation was aborted.");
    abortErr.name = "AbortError";
    throw abortErr;
  }

  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => {
    controller.abort();
  };

  if (callerSignal) {
    callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut && !callerSignal?.aborted) {
      throw new FetchTimeoutError(
        timeoutMessage ??
          `Request timed out after ${Math.round(timeoutMs / 1000)}s`
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }
}
