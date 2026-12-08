/**
 * User-facing error copy. Users see plain English with a next step — never
 * raw server, chain, or Supabase messages, error codes, or jargon. The
 * technical detail stays in the console (and the client-error beacon) so
 * developers can still diagnose the failure.
 *
 * Rule: every `toast.error(e.message)` / `toast.error(String(error))` in the
 * app goes through `userErrorMessage` instead.
 */

const PAYMENT_NOT_CONFIRMED =
  "We couldn't confirm your payment yet. Nothing was lost — wait a few seconds and check again.";
const NO_CONNECTION = "No connection right now. Check your internet and try again.";
const APP_UPDATED =
  "The app just updated and this page didn't load. Close the app completely and open it again from Telegram.";

/** Keep the technical detail for developers; never show it to the user. */
export function logTechnicalError(error: unknown, where: string): void {
  console.error(`[${where}]`, error);
}

/**
 * Plain-English message for a failure. Known technical failures map to a
 * fixed friendly sentence; anything else falls back to the caller-supplied
 * message (which must itself be plain English).
 */
export function userErrorMessage(error: unknown, fallback: string): string {
  logTechnicalError(error, "user-error");
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const text = raw.toLowerCase();
  // Chunk check first: "Failed to fetch dynamically imported module" also
  // contains "failed to fetch", but it is a stale-app problem, not a
  // connection problem — the fix is reopening the app, not the internet.
  if (/chunk|dynamically imported module|module script/i.test(text)) {
    return APP_UPDATED;
  }
  if (
    /different confirmation path|confirmation (response )?unavailable|not confirmed|payment (remains )?pending|on-chain|blockchain|\bton\b|transfer/i.test(
      text,
    )
  ) {
    return PAYMENT_NOT_CONFIRMED;
  }
  if (
    /network|fetch|failed to fetch|timeout|timed out|offline|econn|socket|dns|load failed/i.test(
      text,
    )
  ) {
    return NO_CONNECTION;
  }
  return fallback;
}
