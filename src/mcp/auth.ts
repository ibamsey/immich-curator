import { timingSafeEqual } from "node:crypto";

export const MCP_ALLOWED_HOSTS = ["10.0.2.77", "10.0.2.71", "127.0.0.1", "localhost"];
export const MCP_PORT = 3020;
export const MCP_BIND = "0.0.0.0";
export const MCP_PATH = "/mcp";

/** True when the header is `Bearer <expected>`. Length mismatches are not equal. */
export function bearerMatches(header: string | undefined, expected: string): boolean {
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice("Bearer ".length));
  const want = Buffer.from(expected);
  if (given.length !== want.length || want.length === 0) return false;
  return timingSafeEqual(given, want);
}
