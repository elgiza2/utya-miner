import { createFileRoute, Link } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import {
  ArrowLeftRight,
  BadgeCheck,
  Banknote,
  Clapperboard,
  Diamond,
  Hourglass,
  KeyRound,
  Landmark,
  LoaderCircle,
  Send,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FlintShell } from "@/components/flint/FlintShell";
import { BigButton, Chip, FlintKicker, FlintSheet } from "@/components/flint/primitives";
import { FLINT_CHARACTERS, FLINT_COIN } from "@/lib/flint-characters";
import { GramIcon } from "@/components/gram/GramIcon";
import { Button } from "@/components/ui/button";
import { recordWithdrawalLinkAd } from "@/lib/ads.functions";
import { WITHDRAWAL_AD_URL } from "@/lib/ads";
import { useMining } from "@/hooks/use-mining";
import { useReferrals } from "@/hooks/use-referrals";
import { formatUsd, pricesQuery, usePrices } from "@/lib/gram-price";
import {
  checkWithdrawal,
  WITHDRAWAL_ADS,
  COIN_SYMBOL,
  coinsToGram,
  WITHDRAWAL_FEE,
  MIN_WITHDRAWAL,
  MIN_CONVERT_RECEIVE_GRAM,
  type WithdrawalRequest,
} from "@/lib/mining";
import { shortAddress, withdrawalFeeTx } from "@/lib/payments";
import { verifyFeeFn } from "@/lib/shop.functions";
import { WITHDRAWAL_OPEN_LABEL, withdrawalWindow } from "@/lib/withdrawal-window";
import { getTelegramUser, getWebApp, haptic, openTelegramLink } from "@/lib/telegram";
import { userErrorMessage } from "@/lib/user-errors";
import { toast } from "sonner";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Vault — Ducky" },
      {
        name: "description",
        content: "Convert FLNT to GRAM at live prices and withdraw to your TON wallet.",
      },
      { property: "og:title", content: "Vault — Ducky" },
      {
        property: "og:description",
        content: "Convert FLNT to GRAM at live prices and withdraw to your TON wallet.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: WalletPage,
});

/**
 * Vault v3 — a membership-card layout, nothing like the v1 ledger or the
 * v2 poster hero: a dark vault card with side-by-side balances, a
 * ticket-stub fee card (verification fee is 0.5 TON), action tiles that
 * open the convert/withdraw sheets, and a rates strip. All convert,
 * withdraw, fee, ad and referral logic is unchanged.
 */
function WalletPage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, now, convert, withdraw, markFeePaid } = useMining();
  const referrals = useReferrals();
  const recordLinkAd = useServerFn(recordWithdrawalLinkAd);
  // Withdrawal verification ads are the user's own link, not the Monetag
  // SDK (never configured): one tap opens the link and records one view.
  // The link opens first, from the tap gesture, then the view is recorded.
  const watchWithdrawalLinkAd = async () => {
    const initData = getWebApp()?.initData ?? "";
    if (!initData) { toast.info("Open Ducky from Telegram to watch ads."); return; }
    openTelegramLink(WITHDRAWAL_AD_URL);
    const state = await recordLinkAd({ data: { initData } });
    client.setQueryData(["lumi-mining"], state);
  };
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress();
  const [sheet, setSheet] = useState<"convert" | "withdraw" | null>(null);
  const [withdrawAsset, setWithdrawAsset] = useState<typeof COIN_SYMBOL | "GRAM">("GRAM");
  const resumeWithdrawal = useRef(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  // True once this session sent a fee payment: the sheet then offers a
  // "Check payment" retry instead of a second payment.
  const [feeAttempted, setFeeAttempted] = useState(false);
  const client = useQueryClient();
  const checkFee = useServerFn(verifyFeeFn);
  const connectWallet = async () => {
    setConnecting(true);
    try {
      if (address) await tonConnectUI.disconnect();
      else await tonConnectUI.openModal();
    } catch {
      toast.error("Could not open your wallet. Please try again.");
    } finally {
      setConnecting(false);
    }
  };
  useEffect(
    () => tonConnectUI.onStatusChange(() => {}, () => {
      toast.error("Wallet connection failed. Reopen Connect wallet and try again.");
    }),
    [tonConnectUI],
  );
  useEffect(
    () =>
      tonConnectUI.onModalStateChange((modal) => {
        setWalletModalOpen(modal.status === "opened");
        if (modal.status === "closed" && resumeWithdrawal.current) {
          resumeWithdrawal.current = false;
          setSheet("withdraw");
        }
      }),
    [tonConnectUI],
  );
  const connectForWithdrawal = async () => {
    resumeWithdrawal.current = true;
    setWalletModalOpen(true);
    try {
      await tonConnectUI.openModal();
    } catch {
      resumeWithdrawal.current = false;
      setWalletModalOpen(false);
      setSheet("withdraw");
      toast.error("Could not open your wallet. Please try again.");
    }
  };

  const gramUsd = state.gram * (prices.gram ?? 0);
  const coinsUsd = state.coins * (prices.coin ?? 0);
  const totalUsd = gramUsd + coinsUsd;
  const windowOpen = now > 0 && withdrawalWindow(now).open;

  return (
    <FlintShell>
      <div className="mb-4 flex items-center justify-between" data-flint-enter>
        <FlintKicker className="text-primary">DUCKY / VAULT</FlintKicker>
        <Chip tone={address ? "green" : "plain"}>
          <KeyRound className="size-3" />
          {address ? "LINKED" : "GUEST"}
        </Chip>
      </div>

      {/* Vault membership card — dark, horizontal, balances side by side. */}
      <section className="flint-vault-card" data-flint-enter>
        <div className="flint-vault-top">
          <span className="flint-vault-disc">
            <Landmark className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg leading-none">DUCKY VAULT</p>
            <p className="mt-1 truncate font-mono text-xs opacity-70">
              {address ? shortAddress(address) : "No wallet connected"}
            </p>
          </div>
          <img src={FLINT_CHARACTERS.fox.url} alt={FLINT_CHARACTERS.fox.alt} className="flint-vault-stamp" />
        </div>
        <div className="flint-vault-balances">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] opacity-70">
              <img src={FLINT_COIN.url} alt="" className="size-3.5 rounded-full object-cover" /> {COIN_SYMBOL}
            </p>
            <p className="mt-1 font-display text-3xl tabular-nums">{state.coins.toFixed(2)}</p>
            <p className="text-xs opacity-70 tabular-nums">{formatUsd(coinsUsd)}</p>
          </div>
          <div className="flint-vault-divider" aria-hidden="true" />
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] opacity-70">
              <Diamond className="size-3.5" /> GRAM
            </p>
            <p className="mt-1 font-display text-3xl tabular-nums">{state.gram.toFixed(3)}</p>
            <p className="text-xs opacity-70 tabular-nums">{formatUsd(gramUsd)}</p>
          </div>
        </div>
        <div className="flint-vault-foot">
          <span>TOTAL {formatUsd(totalUsd)}</span>
          <span>{prices.coin && prices.gram ? `${Math.round(prices.gram / prices.coin)} ${COIN_SYMBOL} ≈ 1 GRAM` : "Live rates"}</span>
        </div>
        <div className="mt-4">
          <BigButton variant="cream" disabled={connecting} onClick={() => void connectWallet()}>
            {connecting ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <KeyRound className="mr-2 inline size-5" />}
            {address ? "Disconnect wallet" : "Connect wallet"}
          </BigButton>
        </div>
      </section>

      {/* Verification fee as a ticket stub — the 0.5 TON fee is the hero here. */}
      <section className="flint-fee-stub" data-flint-enter>
        <div className="flint-fee-stub-main">
          <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
            <Banknote className="size-3.5" /> VERIFICATION FEE
          </p>
          <p className="mt-1 font-display text-4xl">
            {WITHDRAWAL_FEE} <span className="text-xl text-muted-foreground">TON</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">One-time · then an NFT purchase is required to unlock withdrawals.</p>
        </div>
        <div className="flint-fee-stub-side">
          {state.feePaid ? (
            <span className="flint-fee-paid"><BadgeCheck className="size-5" /> PAID</span>
          ) : (
            <Button
              type="button"
              onClick={() => { haptic("medium"); setSheet("withdraw"); }}
              className="h-11 rounded-xl bg-primary px-4 font-display text-sm font-bold text-primary-foreground"
            >
              Pay {WITHDRAWAL_FEE} TON
            </Button>
          )}
        </div>
      </section>

      {/* Action tiles. */}
      <div className="mt-4 grid grid-cols-2 gap-3" data-flint-enter>
        <button
          type="button"
          onClick={() => { haptic("light"); setSheet("convert"); }}
          className="flint-tile"
        >
          <span className="flint-tile-icon"><ArrowLeftRight className="size-5" /></span>
          <span className="font-display text-xl">CONVERT</span>
          <span className="text-xs text-muted-foreground">{COIN_SYMBOL} → GRAM · live rate</span>
        </button>
        <button
          type="button"
          onClick={() => { haptic("medium"); setSheet("withdraw"); }}
          className="flint-tile"
        >
          <span className="flint-tile-icon"><Send className="size-5" /></span>
          <span className="font-display text-xl">WITHDRAW</span>
          <span className="text-xs text-muted-foreground">To your TON wallet</span>
        </button>
      </div>

      {/* Rates strip. */}
      <div className="mt-4 grid grid-cols-3 gap-2" data-flint-enter>
        <div className="flint-card px-3 py-3 text-center">
          <p className="text-[10px] font-bold text-muted-foreground">1 {COIN_SYMBOL}</p>
          <p className="mt-1 font-display text-lg tabular-nums">{prices.coin != null ? formatUsd(prices.coin) : "$—"}</p>
        </div>
        <div className="flint-card px-3 py-3 text-center">
          <p className="text-[10px] font-bold text-muted-foreground">1 GRAM</p>
          <p className="mt-1 font-display text-lg tabular-nums">{prices.gram != null ? formatUsd(prices.gram) : "$—"}</p>
        </div>
        <div className="flint-card px-3 py-3 text-center">
          <p className="flex items-center justify-center gap-1 text-[10px] font-bold text-muted-foreground"><Hourglass className="size-3" /> PAYOUTS</p>
          <p className="mt-1 font-display text-lg">{windowOpen ? "OPEN" : "DEC 10"}</p>
        </div>
      </div>

      {/* Pending withdrawal requests — recorded, paid manually after review. */}
      {(state.withdrawals ?? []).filter((w) => w.status === "pending").length > 0 && (
        <div className="mt-4 space-y-2" data-flint-enter>
          {(state.withdrawals ?? [])
            .filter((w) => w.status === "pending")
            .map((w) => (
              <div key={w.id} className="flint-card px-4 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-muted-foreground">
                  <Hourglass className="size-3.5" /> WITHDRAWAL PENDING
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums">
                  {w.amount.toFixed(w.asset === "GRAM" ? 3 : 2)} {w.asset} → {shortAddress(w.address)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Request recorded. Payouts are processed manually by the Ducky team after review — no instant payout is guaranteed.
                </p>
              </div>
            ))}
        </div>
      )}

      <ConvertSheet
        open={sheet === "convert"}
        onClose={() => setSheet(null)}
        coins={state.coins}
        coinUsd={prices.coin}
        gramUsd={prices.gram}
        onConvert={(amount) => convert(amount, prices.coin, prices.gram)}
      />

      <WithdrawSheet
        open={sheet === "withdraw" && !walletModalOpen}
        onClose={() => setSheet(null)}
        asset={withdrawAsset}
        amount={withdrawAsset === "GRAM" ? state.gram : state.coins}
        gramBalance={state.gram}
        flintBalance={state.coins}
        onAssetChange={setWithdrawAsset}
        feePaid={state.feePaid}
        referrals={referrals.data?.qualified ?? 0}
        adsWatched={state.adsWatched}
        onWatchAd={watchWithdrawalLinkAd}
        purchasedServer={state.serverPurchases.length > 0}
        address={address}
        onConnect={connectForWithdrawal}
        windowOpen={windowOpen}
        pending={state.withdrawals ?? []}
        onWithdraw={async (asset, amount, walletAddress) => {
          const initData = getWebApp()?.initData ?? "";
          if (!initData) { toast.info("Open Ducky from Telegram to withdraw."); return; }
          // The server confirms by returning the new state (the sheet then
          // shows the pending request); a rejection surfaces as an error toast.
          await withdraw(asset, amount, walletAddress);
        }}
        feeAttempted={feeAttempted}
        onCheckFee={async () => {
          const initData = getWebApp()?.initData ?? "";
          if (!initData) { toast.info("Open Ducky from Telegram to check your payment."); return; }
          const result = await checkFee({ data: { initData, sender: address || undefined } });
          await client.invalidateQueries({ queryKey: ["lumi-mining"] });
          if (result.paid) toast.success("Verification fee confirmed.");
          else toast.info("Payment not confirmed yet. Wait a few seconds and check again.");
        }}
        onPayFee={async () => {
          const playerId = getTelegramUser()?.id;
          if (!playerId) { toast.error("Open Ducky from Telegram to pay the verification fee."); return; }
          const result = await tonConnectUI.sendTransaction(withdrawalFeeTx(playerId));
          setFeeAttempted(true);
          markFeePaid(result.boc);
        }}
      />
    </FlintShell>
  );
}

function ConvertSheet({
  open,
  onClose,
  coins,
  coinUsd,
  gramUsd,
  onConvert,
}: {
  open: boolean;
  onClose: () => void;
  coins: number;
  coinUsd: number | null;
  gramUsd: number | null;
  onConvert: (amount: number) => void;
}) {
  const [amount, setAmount] = useState("");
  const value = Math.min(Number(amount) || 0, coins);
  const receive = coinsToGram(value, coinUsd, gramUsd);
  const flntPerGram = coinUsd && gramUsd && coinUsd > 0 ? gramUsd / coinUsd : null;
  const tooSmall = value > 0 && receive < MIN_CONVERT_RECEIVE_GRAM;

  return (
    <FlintSheet open={open} onClose={onClose} title={`Convert ${COIN_SYMBOL}`}>
      <div className="mt-4 rounded-2xl bg-secondary/60 p-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>You pay</span>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 font-medium text-accent"
            onClick={() => setAmount(String(coins))}
          >
            Max {coins.toFixed(2)}
          </Button>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="0.00"
            className="min-w-0 flex-1 bg-transparent text-3xl font-extrabold tabular-nums outline-none placeholder:text-muted-foreground"
          />
          <span className="flex items-center gap-1.5 font-bold"><img src={FLINT_COIN.url} alt="" className="size-4 rounded-full object-cover" />{COIN_SYMBOL}</span>
        </div>
      </div>
      <div className="-my-3 flex justify-center">
        <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-4 border-popover bg-primary text-primary-foreground">
          <ArrowLeftRight className="h-4 w-4" />
        </span>
      </div>
      <div className="rounded-2xl bg-secondary/60 p-4">
        <p className="text-sm text-muted-foreground">You receive</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex-1 text-3xl font-extrabold tabular-nums">{receive.toFixed(4)}</span>
          <span className="flex items-center gap-1.5 font-bold"><Diamond className="size-4 text-primary" />GRAM</span>
        </div>
      </div>
      <Button
        type="button"
        disabled={value <= 0 || receive < MIN_CONVERT_RECEIVE_GRAM}
        onClick={() => {
          haptic("heavy");
          onConvert(value);
          setAmount("");
          onClose();
        }}
        className="mt-5 flex h-13 w-full items-center justify-center rounded-xl bg-primary font-display text-base font-bold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50"
      >
        Convert to GRAM
      </Button>
      <div className="mt-3 space-y-1 text-center text-xs text-muted-foreground">
        <p>
          {flntPerGram != null
            ? `Live rate: 1 GRAM ≈ ${flntPerGram.toFixed(2)} ${COIN_SYMBOL} · 1 ${COIN_SYMBOL} ≈ ${formatUsd(coinUsd ?? 0)}`
            : "Live rate: loading prices…"}
        </p>
        <p>Minimum receive: {MIN_CONVERT_RECEIVE_GRAM} GRAM · no maximum · no hidden fees</p>
        {tooSmall && (
          <p className="text-destructive">Too small — enter an amount that gives at least {MIN_CONVERT_RECEIVE_GRAM} GRAM.</p>
        )}
      </div>
    </FlintSheet>
  );
}

function WithdrawSheet({
  open,
  onClose,
  asset,
  amount,
  gramBalance,
  flintBalance,
  onAssetChange,
  feePaid,
  referrals,
  adsWatched,
  onWatchAd,
  purchasedServer,
  address,
  onConnect,
  onPayFee,
  feeAttempted,
  onCheckFee,
  windowOpen,
  pending,
  onWithdraw,
}: {
  open: boolean;
  onClose: () => void;
  asset: typeof COIN_SYMBOL | "GRAM";
  amount: number;
  gramBalance: number;
  flintBalance: number;
  onAssetChange: (asset: typeof COIN_SYMBOL | "GRAM") => void;
  feePaid: boolean;
  referrals: number;
  adsWatched: number;
  onWatchAd: () => Promise<unknown>;
  purchasedServer: boolean;
  address: string;
  onConnect: () => void;
  onPayFee: () => Promise<void>;
  feeAttempted: boolean;
  onCheckFee: () => Promise<void>;
  windowOpen: boolean;
  pending: WithdrawalRequest[];
  onWithdraw: (asset: typeof COIN_SYMBOL | "GRAM", amount: number, address: string) => Promise<void>;
}) {
  const check = checkWithdrawal({
    balance: amount,
    asset,
    feePaid,
    referrals,
    purchasedServer,
    adsWatched,
  });
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payFee = async () => {
    setError(null);
    setPaying(true);
    try {
      await onPayFee();
      haptic("heavy");
    } catch {
      setError("Payment was cancelled. Try again when you're ready.");
    } finally {
      setPaying(false);
    }
  };

  // Re-check a fee payment that was sent but not indexed yet — never send
  // the fee twice.
  const checkFeePayment = async () => {
    setError(null);
    setPaying(true);
    try {
      await onCheckFee();
      haptic("light");
    } catch (error) {
      setError(
        userErrorMessage(
          error,
          "Could not check your payment yet. Wait a few seconds and try again.",
        ),
      );
    } finally {
      setPaying(false);
    }
  };

  const steps = [
    { id: "fee", label: "Verify wallet", detail: `${WITHDRAWAL_FEE} TON one-time`, done: feePaid },
    { id: "nft", label: "Buy an NFT", detail: "Verification paid. Own at least one NFT to unlock withdrawals.", done: check.nftOk },
    { id: "ads", label: "Watch ads", detail: `${Math.min(adsWatched, WITHDRAWAL_ADS)} / ${WITHDRAWAL_ADS}`, done: adsWatched >= WITHDRAWAL_ADS },
    { id: "balance", label: asset === COIN_SYMBOL ? `Reach ${MIN_WITHDRAWAL} ${COIN_SYMBOL}` : "Add GRAM balance", detail: asset === COIN_SYMBOL ? `${amount.toFixed(2)} / ${MIN_WITHDRAWAL} ${COIN_SYMBOL} minimum` : `Convert ${COIN_SYMBOL} to GRAM first`, done: check.balanceOk },
  ];
  // Withdrawal request form (ready step only): amount defaults to the full
  // balance; an empty field means "withdraw everything".
  const [withdrawAmount, setWithdrawAmount] = useState("");
  useEffect(() => { if (open) setWithdrawAmount(""); }, [open, asset]);
  const pendingForAsset = pending.find((w) => w.asset === asset && w.status === "pending");
  const submitAmount = withdrawAmount === "" ? amount : Math.min(Number(withdrawAmount) || 0, amount);
  const submitDisabled =
    paying ||
    submitAmount <= 0 ||
    (asset === COIN_SYMBOL && submitAmount < MIN_WITHDRAWAL);
  const submitWithdrawal = async () => {
    setError(null);
    setPaying(true);
    try {
      await onWithdraw(asset, submitAmount, address);
      haptic("heavy");
    } catch (error) {
      setError(userErrorMessage(error, "Could not submit your withdrawal. Try again."));
    } finally {
      setPaying(false);
    }
  };
  const watchAd = async () => {
    setError(null);
    setPaying(true);
    try {
      await onWatchAd();
      haptic("light");
    } catch (error) {
      setError(userErrorMessage(error, "Ad not available. Try again."));
    } finally {
      setPaying(false);
    }
  };

  return (
    <FlintSheet open={open} onClose={onClose} title="Withdraw">
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Withdrawal currency">
        {([
          { id: "GRAM" as const, balance: gramBalance.toFixed(3), icon: <GramIcon className="h-10 w-10" /> },
          { id: COIN_SYMBOL, balance: flintBalance.toFixed(2), icon: <img src={FLINT_COIN.url} alt="" className="h-10 w-10 rounded-full object-cover" /> },
        ] as const).map((item) => {
          const active = item.id === asset;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onAssetChange(item.id)}
              className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-primary bg-primary/10" : "border-border bg-card/60"}`}
            >
              {item.icon}
              <span className="min-w-0">
                <span className="block font-display text-sm font-bold">{item.id}</span>
                <span className="block truncate text-xs text-muted-foreground tabular-nums">Balance {item.balance}</span>
              </span>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"}`}>
                {active && <BadgeCheck className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Available</p>
        <p className="mt-1 font-display text-4xl font-bold tabular-nums">
          {asset === "GRAM" ? gramBalance.toFixed(3) : flintBalance.toFixed(2)}
          <span className="ml-2 text-lg text-muted-foreground">{asset}</span>
        </p>
      </div>

      {(() => {
        const index = steps.findIndex((step) => step.id === check.nextStep);
        const step = steps[index];
        if (!step) return null;
        return (
          <div className="mt-5 rounded-3xl border border-border bg-card/70 p-4 text-center">
            <p className="font-display text-lg font-bold">{step.label}</p>
            <p className="mt-1 text-sm text-muted-foreground">{step.detail}</p>
          </div>
        );
      })()}

      {error && <p className="mt-3 text-center text-sm text-destructive">{error}</p>}

      {check.nextStep === "fee" && (
        <>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Wallet: {address ? shortAddress(address) : "Not connected"}
          </p>
          <PrimaryButton onClick={address ? payFee : onConnect} disabled={paying}>
            {paying ? <LoaderCircle className="h-5 w-5 animate-spin" /> : address ? <><Banknote className="h-5 w-5" /> Pay {WITHDRAWAL_FEE} TON</> : <><KeyRound className="h-5 w-5" /> Connect wallet</>}
          </PrimaryButton>
          {feeAttempted && address && (
            <>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Already paid? Don&apos;t pay again — check the payment instead.
              </p>
              <Button type="button" variant="outline" onClick={checkFeePayment} disabled={paying} className="mt-2 h-12 w-full rounded-xl font-display text-sm font-bold">
                {paying ? <LoaderCircle className="h-5 w-5 animate-spin" /> : "Check payment"}
              </Button>
            </>
          )}
        </>
      )}
      {check.nextStep === "nft" && (
        <Link to="/servers" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground">
          Buy NFT
        </Link>
      )}
      {check.nextStep === "ads" && (
        <PrimaryButton onClick={watchAd} disabled={paying}>
          {paying ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <><Clapperboard className="h-5 w-5" /> Watch ad</>}
        </PrimaryButton>
      )}
      {check.nextStep === "balance" && (
        <Link to="/" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-secondary font-display text-sm font-bold">
          Keep mining
        </Link>
      )}
      {check.nextStep === "ready" && (
        <>
          {pendingForAsset ? (
            <div role="status" className="mt-4 rounded-2xl bg-secondary/60 p-4 text-center">
              <p className="font-display text-lg font-bold">Request recorded</p>
              <p className="mt-1 text-sm font-bold tabular-nums">
                {pendingForAsset.amount.toFixed(asset === "GRAM" ? 3 : 2)} {asset} → {shortAddress(pendingForAsset.address)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Payouts are processed manually by the Ducky team after review — no instant payout is guaranteed.
              </p>
            </div>
          ) : !windowOpen ? (
            <div role="status" className="mt-4 rounded-2xl bg-secondary/60 p-4 text-center">
              <p className="font-display text-lg font-bold">Withdrawals open soon</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Payouts open {WITHDRAWAL_OPEN_LABEL}. Your balance is safe until then.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-4 rounded-2xl bg-secondary/60 p-4">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>You withdraw</span>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 font-medium text-accent"
                    onClick={() => setWithdrawAmount(String(amount))}
                  >
                    Max {amount.toFixed(asset === "GRAM" ? 3 : 2)}
                  </Button>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    inputMode="decimal"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                    placeholder={amount.toFixed(asset === "GRAM" ? 3 : 2)}
                    className="min-w-0 flex-1 bg-transparent text-3xl font-extrabold tabular-nums outline-none placeholder:text-muted-foreground"
                  />
                  <span className="font-bold">{asset}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  To: {address ? shortAddress(address) : "No wallet connected"}
                </p>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Your request is recorded and paid manually by the Ducky team after review — no instant payout is guaranteed.
              </p>
              {address ? (
                <PrimaryButton onClick={submitWithdrawal} disabled={submitDisabled}>
                  {paying ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <><Send className="h-5 w-5" /> Submit withdrawal request</>}
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={onConnect}>
                  <KeyRound className="h-5 w-5" /> Connect wallet
                </PrimaryButton>
              )}
              {asset === COIN_SYMBOL && submitAmount > 0 && submitAmount < MIN_WITHDRAWAL && (
                <p className="mt-2 text-center text-xs text-destructive">
                  Minimum {COIN_SYMBOL} withdrawal is {MIN_WITHDRAWAL}.
                </p>
              )}
            </>
          )}
        </>
      )}
    </FlintSheet>
  );
}

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground transition active:scale-[0.98] disabled:opacity-60"
    >
      {children}
    </Button>
  );
}
