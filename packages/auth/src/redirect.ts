/**
 * Returns `next` only when it is a same-origin relative path, preventing open
 * redirects (`//evil.com`, `/\evil.com`, absolute URLs, control characters).
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(next)) return fallback;
  try {
    const url = new URL(next, "http://reffo.invalid");
    if (url.origin !== "http://reffo.invalid") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
