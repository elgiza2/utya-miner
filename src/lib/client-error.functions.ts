import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Client crash beacon. Until now a production page crash was invisible:
 * the error boundary only called `console.error` and the Lovable editor
 * hooks, which do not exist in the production Telegram WebView — so the
 * real error behind "This page didn't load" left no trace anywhere. This
 * endpoint logs the error to the server console (visible in Vercel logs)
 * so the next crash can be diagnosed from evidence instead of a screenshot.
 * It carries no user data — only the error text, the route, and a stack
 * snippet — and it never throws back to the client.
 */
export const reportClientError = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      message: z.string().max(500),
      route: z.string().max(200),
      stack: z.string().max(2000).optional(),
      boundary: z.string().max(100).optional(),
    }),
  )
  .handler(async ({ data }) => {
    console.error(
      "[client-error]",
      data.route,
      data.boundary ?? "",
      data.message,
      data.stack ?? "",
    );
    return { ok: true };
  });
