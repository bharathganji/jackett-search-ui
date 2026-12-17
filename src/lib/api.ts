/**
 * Shared API configuration and FastAPI error parsing.
 */

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_JACKETT_API_URL ?? "").trim();
  if (!raw) {
    return "/api";
  }
  return raw.replace(/\/+$/, "");
}

export function getApiHeaders(
  extraHeaders?: Record<string, string>
): Record<string, string> {
  return { ...extraHeaders };
}

function extractDetailFromJson(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const detail = record.detail;

  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "msg" in item) {
          const msg = (item as { msg?: unknown }).msg;
          return typeof msg === "string" ? msg.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message.trim();
  }

  return null;
}

export async function parseApiError(response: Response): Promise<string> {
  let detail: string | null = null;

  try {
    const text = await response.text();
    if (text.trim()) {
      try {
        const parsed: unknown = JSON.parse(text);
        detail = extractDetailFromJson(parsed);
      } catch {
        detail = text.trim();
      }
    }
  } catch {
    // Ignore body read errors and fall back to status text
  }

  if (response.status === 401) {
    return detail
      ? `Authentication failed (401): ${detail}`
      : "Authentication failed (401): Invalid or missing API token";
  }

  if (response.status === 403) {
    return detail
      ? `Access denied (403): ${detail}`
      : "Access denied (403): You do not have permission to access this resource";
  }

  if (response.status === 503) {
    return detail
      ? `Service unavailable (503): ${detail}`
      : "Service unavailable (503): Backend authentication or API proxy is not configured";
  }

  if (detail) {
    return detail;
  }

  return `HTTP error! status: ${response.status}`;
}
