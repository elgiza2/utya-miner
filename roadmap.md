# Roadmap

- [x] Repair wallet connection configuration and verify the wallet selection flow.
- [x] Repair broken game cover images and verify all fifteen covers load.
- [x] Review TON transfer construction and run payment validation tests (40 tests passed).
- [ ] Complete a real wallet connection and TON transfer — blocked: requires the owner's wallet approval and funded TON balance.

- [x] Replace the shared design and page layouts with clean editorial red/cream/black typography inspired by the three uploaded references.
- [x] Show the new nine duck collectible posters with clear prices and honest pending-payment states.
- [x] Add and exercise fifteen distinct canvas arcade games, with seeded server replay and capped rewards.
- [x] Enforce one verified, single-use games ad before each rewarded start; keep paid/practice access clearly separated.
- [x] Show the global withdrawal date: 10 December 2026 at 04:19 UTC (three days after the owner clarification); never imply that fees guarantee a payout.
- [ ] Verify admin task add/edit/delete end-to-end — blocked: no authorized session can be supplied for this external Supabase project; validation and permission tests pass.
- [x] Check phone/desktop pages, media, relevant tests and save changes.

- [x] Replace the merchant TON address with the owner-provided address across all payment flows and test the exact destination.

## External blockers
- Existing Monetag zone retained; provider confirmation is not configured, so rewarded play stays inactive and only practice is available.
- Live Telegram rewards, funded TON payments and NFT/payout delivery need authorized real-service sessions; do not claim tested without them.
