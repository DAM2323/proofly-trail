import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** A share token: 256 random bits. Only its SHA-256 is stored, so a database leak does not leak live links. */
export function newShareToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
