# Roadmap

- [x] Import `elgiza2/repo-awaiting-cues` and rebrand app to STONE and currency to STON
- [x] Update community link to `https://t.me/stonerno` and save new Telegram bot token (`@Noveaibot`)
- [x] Update Monetag ad SDK to zone `12137490` (`show_12137490`)
- [x] Run unit tests and verify build logs
- [x] Register Telegram webhook on the new bot and verify live preview
- [x] Commit all changes
- [x] Redesign all 5 pages with Obsidian Stone & Molten Gold aesthetic
- [x] Replace Play Talon with Mikasa & Nors tasks in English and keep all app UI in English
- [x] Update welcome gift to $72 and verification/withdrawal fee to 0.3 GRAM
- [x] Run unit tests, check build, verify all 5 screens visually, and commit
- [x] Automatically credit the $72 welcome balance once at live prices
- [x] Replace STONE imagery and shared icons
- [x] Raise task and referral rewards to $5 and $7
- [x] Confirm /start photo and app button delivery to a real subscribed Telegram chat
- [x] Run tests and verify the updated app
- [x] Set each task reward to $5 and each qualified referral reward to $7
- [x] Update /start message with new image and automatic welcome credit
- [x] Redesign every app page to match the uploaded reference
- [x] Update /start app link and request publication of the completed changes
- [x] Remove emoji from the /start message and its buttons
- [x] Update the /start message image to the new purple and pink artwork
- [x] Fix the wallet connection problem reported from the TON Keeper screenshot
- [x] Point the wallet manifest at the published site (preview hosts answer 401/403 to wallets)
- [x] Remove the requested withdrawal-terms and disclaimer text from /start and the servers page
- [x] Create dedicated STONE database tables (stone_players, stone_verified_withdrawals, stone_referral_rewards) and switch server functions to them
- [x] Remove dots from bottom navigation and redesign all 5 pages + withdrawal box with a brand-new UI
- [x] Generate a clean landscape iOS 27.5 style image for the /start bot message and update bot-messages.ts
- [x] Hide the Step 1 / Step 2 / Step 3 progress bar from the withdrawal box
- [x] Add smooth page transition animation and sliding bottom-nav indicator animation
- [x] Fix page hydration mismatch / reload flicker on entry
- [x] Calculate welcome reward in USD (> $20) from Telegram account age and show first-entry welcome screen
- [x] Move the invite/share withdrawal step before the ads step
- [x] Rename app to Lumi and coin to LUMI, set new payout address
- [x] Full iOS-style clean redesign with animated background
- [x] Add two clean mini games
- [x] Replace all reward, server and bot welcome images with Lumi glass artwork
- [x] Telegram bot key saved securely and connected
- [x] Declutter pages, background-free images, real games (Lumi Flight, 2048)

- [x] Complete connected bot, /start photo, daily posts, persistent tasks and secure /101 admin
- [x] Verify receiving TON address in every payment flow without changing it

- [x] Direct secure bot configuration (no connector); luma belongs beside the bot token, not the payment address

- [x] Keep receiving address unchanged; luma is bot configuration label only

- [x] Update stable production bot, image, menu and wallet manifest links; verify /start photo

- [x] Format and publish first Pengu post with clear spacing and bold headings

- [x] Verify persistent game rewards and mining using a synthetic signed Telegram test account; remove test data
- [x] Verify admin task creation, editing, deletion and unauthorized access with a temporary test account
- [ ] Confirm published content pages are publicly reachable: stable production root currently returns Forbidden; latest public deployment needs confirmation
- [ ] Enable real withdrawals and payment/advertisement verification: requires a payout provider or signing service and verifiable payment/ad confirmations; no client flags grant entitlement

- [x] Upload /start Pengu JPEG bytes directly, remove text-only fallback, verify photo delivery to a real subscriber

- [x] Add public TON metadata endpoint and accessible icon; verify local manifest and icon return 200 and wallet chooser opens
- [ ] Verify phone wallet pairing after publishing the latest endpoint: external dev endpoint was still on older deployment when checked

- [ ] Replace ad SDK with zone 12414832, add ad actions across screens and ad tasks
- [ ] Require exactly two completed ads; qualify referrals on account verification, not withdrawal
- Verification fee 0.22 GRAM, min withdrawal 150, new withdraw sheet, real GRAM icon
- Withdraw sheet: one step at a time; 150 minimum LUMI only, shown last
- Home redesign + new penguin images (home, refer, tasks); games = two image cards; new withdraw currency picker
- Instant navigation: cache data locally, preload images, keep background/glass
