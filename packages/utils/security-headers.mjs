// Shared HTTP security headers for every Next.js app (used in next.config.ts headers()).

const isDev = process.env.NODE_ENV !== "production";

/**
 * @param {{ kind: "frontend" | "api", connectSrc?: string[], imgSrc?: string[] }} options
 * @returns {{ key: string, value: string }[]}
 */
export function securityHeaders({ kind, connectSrc = [], imgSrc = [] }) {
  const csp =
    kind === "api"
      ? "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
      : [
          "default-src 'self'",
          // Next.js injects inline bootstrap scripts; nonce-based CSP is tracked in docs/SECURITY.md.
          `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
          "style-src 'self' 'unsafe-inline'",
          `img-src 'self' data: blob: ${imgSrc.join(" ")}`.trim(),
          "font-src 'self' data:",
          `connect-src 'self' ${connectSrc.join(" ")}${isDev ? " ws: wss:" : ""}`.trim(),
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "object-src 'none'",
          ...(isDev ? [] : ["upgrade-insecure-requests"]),
        ].join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ...(isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
  ];
}
