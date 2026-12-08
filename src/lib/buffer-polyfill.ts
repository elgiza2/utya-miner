/**
 * Browser polyfill for the Node `Buffer` global.
 *
 * `@ton/core` — imported by the wallet and servers routes through
 * `src/lib/payments.ts` — touches `Buffer` while its modules are being
 * evaluated (`BitString.EMPTY = new BitString(Buffer.alloc(0), 0, 0)`),
 * not just when a function runs. Browsers have no `Buffer`, so opening
 * /wallet (or /servers) threw `ReferenceError: Buffer is not defined` on
 * every load — while SSR rendered fine, because Node has `Buffer`. That
 * is why the crash looked like a deploy/chunk problem: the page rendered
 * on the server, then died the moment the client bundle ran.
 *
 * Call `ensureBuffer()` at the top of the root route, before any route
 * chunk can load. It is a plain function call (not a bare side-effect
 * import) because this repo sets `"sideEffects": false`, which tree-shakes
 * side-effect-only imports out of the bundle — the first version of this
 * fix silently vanished from the production build for exactly that reason.
 * On the server it is a no-op (`Buffer` already exists).
 *
 * The implementation is VENDORED as ESM in `./vendor/` — see
 * `./vendor/README.md`. Do NOT switch this import to the `buffer` npm
 * package: its CommonJS `require('base64-js')` / `require('ieee754')`
 * survive bundling as runtime requires, Vercel's function tracer does
 * not deploy those two packages, and every SSR request then throws
 * `Cannot find module 'base64-js'` — that is exactly what took all of
 * production down in PR #11 (Dec 8, 2026).
 */
import { Buffer } from "./vendor/buffer.js";

export function ensureBuffer(): void {
  if (typeof globalThis.Buffer === "undefined") {
    (globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
  }
}
