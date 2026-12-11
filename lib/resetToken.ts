import { createHash, randomBytes } from "crypto";

// Reset links last 30 minutes and work once. Only the hash is kept in the database,
// so a copy of the database can't be used to reset anyone's password.
export const RESET_MINUTES = 30;

export function newResetToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashResetToken(token) };
}

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
