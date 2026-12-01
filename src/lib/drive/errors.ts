export type DriveErrorCode =
  | "not_configured"
  | "not_connected"
  | "expired"
  | "api_disabled"
  | "forbidden"
  | "not_found"
  | "outside_root"
  | "rate_limited"
  | "bad_request"
  | "failed";

const DEFAULT_STATUS: Record<DriveErrorCode, number> = {
  not_configured: 503,
  not_connected: 409,
  expired: 409,
  api_disabled: 503,
  forbidden: 403,
  not_found: 404,
  outside_root: 403,
  rate_limited: 429,
  bad_request: 400,
  failed: 502,
};

/** An error with a message that is safe to show to the team. */
export class DriveError extends Error {
  code: DriveErrorCode;
  status: number;
  constructor(code: DriveErrorCode, message: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status ?? DEFAULT_STATUS[code];
  }
}
