import { ApiError } from "./errors";

/** Seconds the server asked the phone to wait (`retryAfterSeconds` of a 429 or a 423 lock), or null when it did not say. */
export function retryAfterOf(e: unknown): number | null {
  if (!(e instanceof ApiError) || (e.status !== 429 && e.status !== 423)) return null;
  const seconds = Number(e.extra.retryAfterSeconds);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

/** "45 секундийн" / "15 минутын" (rounded up; reads as «… дараа» = "after …"). */
export function waitIn(seconds: number): string {
  const s = Math.max(1, Math.ceil(seconds));
  return s < 60 ? `${s} секундийн` : `${Math.ceil(s / 60)} минутын`;
}
