import { reportClientError } from "./client-error.functions";

/** Fire-and-forget: reporting a crash must never cause a second crash. */
let lastMessage = "";
let lastReportedAt = 0;
const THROTTLE_MS = 10_000;

function describeThrown(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return { message: error.message, ...(error.stack !== undefined && { stack: error.stack }) };
  }
  if (typeof error === "string") return { message: error };
  try {
    return { message: JSON.stringify(error)?.slice(0, 500) ?? String(error) };
  } catch {
    return { message: String(error) };
  }
}

/**
 * Send a client-side failure to the server log (Vercel logs). Throttled so
 * a looping error cannot spam the endpoint. Never throws.
 */
export function reportClientErrorToServer(
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  if (typeof window === "undefined") return;
  const { message, stack } = describeThrown(error);
  const now = Date.now();
  if (message === lastMessage && now - lastReportedAt < THROTTLE_MS) return;
  lastMessage = message;
  lastReportedAt = now;
  const boundary = typeof context["boundary"] === "string" ? context["boundary"] : undefined;
  void reportClientError({
    data: {
      message: message.slice(0, 500),
      route: window.location.pathname.slice(0, 200),
      ...(stack !== undefined && { stack: stack.slice(0, 2000) }),
      ...(boundary !== undefined && { boundary }),
    },
  }).catch(() => {
    /* beacon failed — the console.error in the boundary already kept a trace */
  });
}
