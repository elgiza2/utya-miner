<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Every player gets one server-granted FREE_GIFT_HPO gift (flag freeGiftGranted); it is in-app HPO only, never a dollar value or payout promise.
- Keep generated STONE imagery in asset pointers and reuse the shared mint mark across navigation and balances so branding stays consistent.
- Use shared reward-image pointers for game artwork across the five screens; global semantic tokens control the reference-inspired theme.

- Mini games live in src/components/games; best scores are local while reward balances are server-owned, replay-verified, single-use per issued session and capped by UTC day.
- Telegram identity comes only from signed initData or authenticated webhook deliveries; privileged data stays in server-only helpers.
- Admin task writes require a database admin role or a freshly verified Telegram community owner; the /101 UI is not an authorization boundary.
- Bot credentials use encrypted environment secrets; the bot label is separate and never alters the token.
- Wallet submissions are pending payments, not verified ownership or withdrawal eligibility.

- Telegram welcome photos upload JPEG bytes and fail retryably instead of substituting text, so gated image URLs cannot silently remove the requested photo.
- TON wallet metadata uses a public API manifest and public asset pointer icon; previews use the published public API, never a temporary dev deployment, and TWA wallet actions return to the shared bot Mini App link to preserve navigation.
- Query data for mining, tasks, prices and referrals is mirrored to localStorage (src/lib/query-cache.ts) so pages paint instantly; the server stays the source of truth and refreshes it.
- The background video and noise filter render once in __root, never per page, so navigation doesn't reload them.
- Include both asset contract addresses in the price query key so persisted prices cannot cross currency changes.

- Reward arcade simulations use seeded fixed-step engines shared by canvas play and server replay; client scores alone never authorize a reward, and each rewarded start consumes one confirmed provider ad atomically. Legacy engines remain for old sessions and regression tests.
- Signal Tap and Number Grid keep scores local and issue no HPO rewards, but authenticated starts atomically consume the shared arcade attempts through beginPractice; signed-out starts are explicitly practice. Sudoku uses sudoku-gen for puzzle validity.
- Games-placement ads grant one extra attempt only through an authenticated, idempotent provider postback; hide playback behind server-reported configuration, never grant from SDK completion.
- Store product media uses immutable video/poster asset pairs with visibility-aware playback and reduced-motion posters to avoid multiple hidden loops on phones.
- Paid game attempts and timed boosts are delivered atomically from server-verified TON events with order-specific comments and unique event IDs, never from wallet submission alone.
- New visual roles use global semantic tokens and bundled sans-serif typography so all screens share the refreshed mobile design.
- Shared navigation and semantic design tokens define the editorial shell; legacy background media stays unmounted because the replacement visual direction uses flat poster fields.

- The announced withdrawal date is shared configuration, not an entitlement; keep fee collection disabled when payout fulfillment is unavailable so the UI never sells a guaranteed unlock.

- Arcade cover pointers show captured gameplay, not collectible art, so players can inspect each game before opening it.
- Game covers use the public published asset URL from initial render, with a same-origin retry, so preview failures before hydration cannot strand images.
