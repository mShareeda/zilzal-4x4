import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// The refresh token is stored encrypted. The key is derived from the Google client secret,
// which exists only in the server's environment, never in the database or the browser.
function key(secret: string): Buffer {
  if (!secret) throw new Error("Missing encryption secret");
  return Buffer.from(hkdfSync("sha256", secret, "zilzal-dashboard", "drive-refresh-token-v1", 32));
}

export function encryptToken(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), ct.toString("base64")].join(".");
}

export function decryptToken(payload: string, secret: string): string {
  const [version, iv, tag, ct] = payload.split(".");
  if (version !== "v1" || !iv || !tag || !ct) throw new Error("Unrecognised token format");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
}
