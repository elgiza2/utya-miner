# Vendored `Buffer` implementation — read before touching

`buffer-polyfill.ts` (one folder up) defines the browser `Buffer` global
that `@ton/core` needs at module-evaluation time. It imports the
implementation from here, NOT from the `buffer` npm package.

## Why vendored

The `buffer` npm package (6.0.3) is CommonJS. Its `index.js` starts with:

```js
const base64 = require('base64-js')
const ieee754 = require('ieee754')
```

Rolldown inlines the `buffer` code itself into the SSR bundle, but those
two `require()` calls survive as runtime `__require("base64-js")` /
`__require("ieee754")`. Vercel's function tracer cannot see them (the
identifier is renamed), so the deployed function ships without
`base64-js`/`ieee754` — and every SSR request threw
`Cannot find module 'base64-js'` (PR #11 outage, Dec 8 2026: all routes
500, production down until the revert). Locally it worked because the
repo's `node_modules` sits next to the build output and Node resolved
the runtime requires from there.

These three files are the same code converted to ESM (mechanical
`require` → `import`, `exports` → `export`). There are no `require()`
calls anywhere in this folder, so the bundler inlines everything and
the deployed function is self-contained — on Vercel, locally, SSR and
client alike. A build-time check for this: after `npm run build`, the
SSR router chunk must contain NO `__require("base64-js")` and NO
`__require("ieee754")`.

## Sources (do not edit by hand — regenerate with /tmp/vendor-buffer.py)

- `buffer.ts` — `buffer@6.0.3` (MIT), `node_modules/buffer/index.js`
- `base64-js.ts` — `base64-js@1.5.1` (MIT), `node_modules/base64-js/index.js`
- `ieee754.ts` — `ieee754@1.2.1` (BSD-3-Clause), `node_modules/ieee754/index.js`

If the `buffer` package is ever bumped, re-vendor from the new version
and re-run the full verification (tsc, tests, Vercel-preset build,
simulated-deployment smoke test, real browser test of /wallet).
