export const TRAILER_CODE = "FFFFFFFF";
export const TRAILER_NAME = "SS Retirement";

export function isTrailerCode(raw: string): boolean {
  return raw.trim().toUpperCase().replace(/[\s-]/g, "") === TRAILER_CODE;
}
