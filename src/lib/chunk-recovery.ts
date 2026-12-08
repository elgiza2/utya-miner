/**
 * Stale-chunk recovery — why the wallet page (and any route) can get stuck
 * on "This page didn't load" after a production deploy.
 *
 * A new deploy ships new hashed JS chunks; the production host only serves
 * the latest deployment's files. A Telegram WebView that has the app open
 * across a deploy still holds the old entry script, so navigating to a route
 * whose chunk changed requests an old hash that 404s. That is a *transient*
 * failure — a fresh load fixes it — but the old recovery could not:
 *
 * - it reloaded exactly once per session (a write-once session flag), so if
 *   the reload landed on cached HTML again, the player was stranded;
 * - "Try again" retried the same dead import inside the SPA, which can
 *   never succeed for a 404 chunk.
 *
 * Recovery now: reload to a cache-busted URL (same page + `_r` timestamp,
 * so no cached HTML/entry can answer), budgeted to a few attempts close
 * together so a genuinely broken deploy cannot loop forever, and "Try
 * again" always does the same hard reload for chunk errors.
 */

const CHUNK_RELOAD_KEY = "ducky-chunk-reload";
/** How many automatic reloads are allowed inside one window. */
export const MAX_CHUNK_RELOADS = 3;
/** Attempts older than this stop counting toward the budget. */
export const CHUNK_RELOAD_WINDOW_MS = 60_000;

const CHUNK_ERROR_PATTERN =
  /loading chunk|failed to fetch dynamically imported module|importing a module script failed/i;

/** True when the thrown error is a failed dynamic JS import (stale chunk). */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return CHUNK_ERROR_PATTERN.test(message);
}

/**
 * Same page with a fresh `_r` timestamp so the browser cannot answer from
 * a cached copy of the HTML/entry script. Existing query params are kept.
 */
export function chunkReloadUrl(href: string, now = Date.now()): string {
  const url = new URL(href);
  url.searchParams.set("_r", String(now));
  return url.toString();
}

function readChunkReloadAttempts(now = Date.now()): number[] {
  try {
    const raw = sessionStorage.getItem(CHUNK_RELOAD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is number => typeof t === "number" && now - t < CHUNK_RELOAD_WINDOW_MS,
    );
  } catch {
    return [];
  }
}

/** True when the automatic-reload budget still has room. */
export function shouldReloadForChunkError(now = Date.now()): boolean {
  return readChunkReloadAttempts(now).length < MAX_CHUNK_RELOADS;
}

function recordChunkReloadAttempt(now = Date.now()): void {
  try {
    sessionStorage.setItem(
      CHUNK_RELOAD_KEY,
      JSON.stringify([...readChunkReloadAttempts(now), now]),
    );
  } catch {
    /* storage unavailable — the reload below still runs once */
  }
}

/**
 * Reload the current page from the server (cache-busted) after a chunk
 * failed to load. Returns false when the budget is spent — the caller then
 * shows the manual "close the app and reopen it" guidance instead of
 * looping forever.
 */
export function reloadForChunkError(now = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  if (!shouldReloadForChunkError(now)) return false;
  recordChunkReloadAttempt(now);
  window.location.href = chunkReloadUrl(window.location.href, now);
  return true;
}
