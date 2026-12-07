import { createFileRoute, Link } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI } from "@tonconnect/ui-react";
import {
  ArrowDownUp,
  ArrowUpRight,
  Check,
  ChevronRight,
  Info,
  Loader2,
  ShieldCheck,
  Tv,
  Wallet,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FlintShell } from "@/components/flint/FlintShell";
import { BigButton, Chip, FlintKicker, FlintSheet } from "@/components/flint/primitives";
import { FLINT_CHARACTERS } from "@/lib/flint-characters";
import { GramMark } from "@/components/gram/GramMark";
import { GramIcon } from "@/components/gram/GramIcon";
import { Button } from "@/components/ui/button";
import { useAds } from "@/hooks/use-ads";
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
} from "@/lib/mining";
import { shortAddress, withdrawalFeeTx } from "@/lib/payments";
import flintIcon from "@/assets/hpo-icon.svg.asset.json";
import { WITHDRAWAL_OPEN_LABEL, withdrawalWindow } from "@/lib/withdrawal-window";
import { haptic } from "@/lib/telegram";
import { toast } from "sonner";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Vault — UTYA Miner" },
      {
        name: "description",
        content: "Convert FLNT to GRAM at live prices and withdraw to your TON wallet.",
      },
      { property: "og:title", content: "Vault — UTYA Miner" },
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

function WalletPage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, now, convert, markFeePaid } = useMining();
  const referrals = useReferrals();
  const ads = useAds("wallet-verification");
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress();
  const [sheet, setSheet] = useState<"convert" | "withdraw" | null>(null);
  const [withdrawAsset, setWithdrawAsset] = useState<typeof COIN_SYMBOL | "GRAM">("GRAM");
  const resumeWithdrawal = useRef(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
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

  return (
    <FlintShell>
      {/* Balance as the poster headline. */}
      <section className="flint-poster p-5 text-center" data-flint-enter>
        <div className="flex items-center justify-between">
          <FlintKicker>UTYA / VAULT</FlintKicker>
          <Chip tone={address ? "green" : "plain"}>{address ? "TON" : "OFF"}</Chip>
        </div>
        <img src={FLINT_CHARACTERS.panther.url} alt={FLINT_CHARACTERS.panther.alt} className="mx-auto mt-4 h-28 w-28 rounded-full object-cover object-[center_25%] ring-4 ring-[--poster-cream]" />
        <p className="flint-hero-balance mt-3">{formatUsd(gramUsd + coinsUsd)}</p>
        <p className="mt-2 font-mono text-sm opacity-85">
          {address ? shortAddress(address) : "No wallet connected"}
        </p>
        <div className="mx-auto mt-4 max-w-xs">
          <BigButton variant="cream" disabled={connecting} onClick={() => void connectWallet()}>
            {connecting ? <Loader2 className="mr-2 inline size-5 animate-spin" /> : <Wallet className="mr-2 inline size-5" />}
            {address ? "Disconnect" : "Connect wallet"}
          </BigButton>
        </div>
        <p className="mt-3 text-xs opacity-80">
          {now > 0 && withdrawalWindow(now).open ? 'Announced withdrawal date reached' : 'Withdrawals scheduled for 10 December'} · {WITHDRAWAL_OPEN_LABEL}
        </p>
      </section>

      {/* Two big poster actions. */}
      <div className="mt-4 grid grid-cols-2 gap-3" data-flint-enter>
        <BigButton variant="red" onClick={() => { haptic("light"); setSheet("convert"); }}>
          <ArrowDownUp className="mr-2 inline size-5" /> Convert
        </BigButton>
        <BigButton variant="dark" onClick={() => { haptic("medium"); setSheet("withdraw"); }}>
          <ArrowUpRight className="mr-2 inline size-5" /> Withdraw
        </BigButton>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Verification fee: 0.5 TON, then an NFT purchase is required. Paying does not guarantee a payout. The payout service is not active yet.
      </p>

      <div className="mt-6 flex items-center justify-between px-1" data-flint-enter>
        <h2 className="inline-flex items-center gap-1 font-display text-2xl">
          ASSETS <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success animate-live" /> Live
        </span>
      </div>
      <section className="flint-card flint-receipt mt-3" data-flint-enter>
        <AssetRow
          icon={<GramIcon className="h-9 w-9" />}
          name="GRAM"
          price={prices.gram}
          amount={state.gram.toFixed(3)}
          usd={gramUsd}
        />
        <AssetRow
          icon={<img src={flintIcon.url} alt="" className="h-9 w-9 object-contain" />}
          name={COIN_SYMBOL}
          price={prices.coin}
          amount={state.coins.toFixed(2)}
          usd={coinsUsd}
        />
      </section>
      <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0" />
        {prices.coin && prices.gram
          ? `${Math.round(prices.gram / prices.coin)} ${COIN_SYMBOL} ≈ 1 GRAM`
          : "Live rates"}
      </p>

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
        onWatchAd={ads.showAd}
        purchasedServer={false}
        address={address}
        onConnect={connectForWithdrawal}
        onPayFee={async () => {
          const result = await tonConnectUI.sendTransaction(withdrawalFeeTx());
          markFeePaid(result.boc);
        }}
      />
    </FlintShell>
  );
}

function AssetRow({
  icon,
  name,
  price,
  amount,
  usd,
}: {
  icon: ReactNode;
  name: string;
  price: number | null;
  amount: string;
  usd: number;
}) {
  return (
    <div className="flint-receipt-row">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-primary">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-base font-bold">{name}</p>
        <p className="truncate text-sm text-muted-foreground tabular-nums">
          {price != null ? formatUsd(price) : "—"}
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-base font-bold tabular-nums">{amount}</p>
        <p className="text-sm text-muted-foreground tabular-nums">{formatUsd(usd)}</p>
      </div>
    </div>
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
          <span className="font-bold">{COIN_SYMBOL}</span>
        </div>
      </div>
      <div className="-my-3 flex justify-center">
        <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-4 border-popover bg-primary text-primary-foreground">
          <ArrowDownUp className="h-4 w-4" />
        </span>
      </div>
      <div className="rounded-2xl bg-secondary/60 p-4">
        <p className="text-sm text-muted-foreground">You receive</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex-1 text-3xl font-extrabold tabular-nums">{receive.toFixed(4)}</span>
          <span className="font-bold">GRAM</span>
        </div>
      </div>
      <Button
        type="button"
        disabled={value <= 0 || receive <= 0}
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
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Live FLNT rate · no hidden fees
      </p>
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

  const steps = [
    { id: "fee", label: "Verify wallet", detail: `${WITHDRAWAL_FEE} TON one-time`, done: feePaid },
    { id: "nft", label: "Buy an NFT", detail: "Verification paid. Own at least one NFT to unlock withdrawals.", done: check.nftOk },
    { id: "ads", label: "Watch ads", detail: `${Math.min(adsWatched, WITHDRAWAL_ADS)} / ${WITHDRAWAL_ADS}`, done: adsWatched >= WITHDRAWAL_ADS },
    { id: "balance", label: asset === COIN_SYMBOL ? `Reach ${MIN_WITHDRAWAL} ${COIN_SYMBOL}` : "Add GRAM balance", detail: asset === COIN_SYMBOL ? `${amount.toFixed(2)} / ${MIN_WITHDRAWAL} ${COIN_SYMBOL} minimum` : `Convert ${COIN_SYMBOL} to GRAM first`, done: check.balanceOk },
  ];
  const watchAd = async () => {
    setError(null);
    setPaying(true);
    try {
      await onWatchAd();
      haptic("light");
    } catch {
      setError("Ad not available. Try again.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <FlintSheet open={open} onClose={onClose} title="Withdraw">
      <p className="mt-4 border-y border-border py-3 text-xs text-muted-foreground">Scheduled for {WITHDRAWAL_OPEN_LABEL}. Payout service is not active. Do not pay to expect an immediate withdrawal; the fee and NFT purchase do not guarantee a payout.</p>
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Withdrawal currency">
        {([
          { id: "GRAM" as const, balance: gramBalance.toFixed(3), icon: <GramIcon className="h-10 w-10" /> },
          { id: COIN_SYMBOL, balance: flintBalance.toFixed(2), icon: <img src={flintIcon.url} alt="" className="h-10 w-10 object-contain" /> },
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
                {active && <Check className="h-3.5 w-3.5" />}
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
          <PrimaryButton onClick={address ? payFee : onConnect} disabled={paying || !!address}>
            {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : address ? <><Wallet className="h-5 w-5" /> Pay {WITHDRAWAL_FEE} TON</> : <><Wallet className="h-5 w-5" /> Connect wallet</>}
          </PrimaryButton>
        </>
      )}
      {check.nextStep === "nft" && (
        <Link to="/servers" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground">
          Buy NFT
        </Link>
      )}
      {check.nextStep === "ads" && (
        <PrimaryButton onClick={watchAd} disabled={paying}>
          {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Tv className="h-5 w-5" /> Watch ad</>}
        </PrimaryButton>
      )}
      {check.nextStep === "balance" && (
        <Link to="/" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-secondary font-display text-sm font-bold">
          Keep mining
        </Link>
      )}
      {check.nextStep === "ready" && (
        <p role="status" className="mt-4 rounded-2xl bg-secondary/60 p-3 text-center text-sm text-muted-foreground">
          All steps complete. Withdrawal service unavailable right now.
        </p>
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
