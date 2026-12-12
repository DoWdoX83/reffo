import "server-only";
import { headers } from "next/headers";

/**
 * The API is called from this server: forward the signer's IP and browser so the
 * signature evidence records the actual signer, not the frontend server.
 */
export async function signerHeaders(): Promise<Record<string, string>> {
  const incoming = await headers();
  const forwarded: Record<string, string> = {};
  const ip = incoming.get("x-forwarded-for") ?? incoming.get("x-real-ip");
  const userAgent = incoming.get("user-agent");
  if (ip) forwarded["X-Client-Ip"] = ip.split(",")[0]!.trim();
  if (userAgent) forwarded["X-Client-User-Agent"] = userAgent.slice(0, 500);
  return forwarded;
}
