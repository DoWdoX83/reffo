export declare function securityHeaders(options: {
  kind: "frontend" | "api";
  connectSrc?: string[];
  imgSrc?: string[];
}): { key: string; value: string }[];
