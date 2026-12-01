// Google endpoints and credentials. The base URLs can be overridden by environment
// variables so the Drive code can be tested against a local stand-in for Google.
export function driveConfig() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    apiBase: process.env.DRIVE_API_BASE ?? "https://www.googleapis.com/drive/v3",
    uploadBase: process.env.DRIVE_UPLOAD_BASE ?? "https://www.googleapis.com/upload/drive/v3",
    tokenUrl: process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
    authUrl: process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    revokeUrl: process.env.GOOGLE_REVOKE_URL ?? "https://oauth2.googleapis.com/revoke",
  };
}

export const isDriveConfigured = () => {
  const c = driveConfig();
  return Boolean(c.clientId && c.clientSecret);
};

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export * from "./shared";
