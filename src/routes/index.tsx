import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Gift, Users, Zap, Gamepad2, ShoppingBag } from "lucide-react";
import { AppScreen } from "@/components/gram/AppScreen";
import { GramIcon } from "@/components/gram/GramIcon";
import penguinsHero from "@/assets/pengu/home-ducks.webp.asset.json";
import { UserHeader } from "@/components/gram/UserHeader";
import { Button } from "@/components/ui/button";
import { useMining } from "@/hooks/use-mining";
import { formatUsd, GRAM_SWAP_URL, pricesQuery, usePrices } from "@/lib/gram-price";
import { COIN_SYMBOL, dailyMiningCap, nextSessionReward, REFERRAL_USD, SESSION_MS, sessionProgress, TASK_USD } from "@/lib/mining";

import { haptic } from "@/lib/telegram";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "UTYA — Your mining overview" },
    { name: "description", content: "Your UTYA Miner overview. Mine HPO, collect Duck NFTs and manage your TON wallet." },
    { property: "og:title", content: "UTYA — Your mining overview" },
    { property: "og:description", content: "Mine HPO, collect rewards and manage your wallet at live market prices." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: HomePage,
});

function HomePage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, now, start, claim } = useMining();
  const progress = sessionProgress(state, now);
  const mining = state.sessionStartedAt != null;
  const done = mining && progress >= 1;
  const reward = nextSessionReward(state, now);
  const liveCoins = state.coins + (mining ? reward * progress : 0);
  const usd = prices.coin != null ? liveCoins * prices.coin : null;
  const minedToday = now > 0 && state.minedDay === new Date(now).toISOString().slice(0, 10) ? state.minedToday : state.minedToday;
  const remainingMs = mining ? Math.max(0, SESSION_MS - (now - (state.sessionStartedAt ?? now))) : 0;
  const dailyCap = dailyMiningCap(state);
  const ringRatio = Math.min(1, Math.max(0, mining ? progress : minedToday / dailyCap));
  const onMainButton = () => { haptic("medium"); if (done) claim(); else if (!mining) start(); };

  return <AppScreen home>
    <UserHeader balance={state.coins} />
    <section className="mx-auto flex max-w-xl flex-col gap-4">
      <div className="balance-overview" data-enter>
        <img src={penguinsHero.url} alt="Utya duckling with reward coins" width={1792} height={1008} />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">UTYA · Total balance</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight tabular-nums">
            {liveCoins.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: mining ? 5 : 3 })}{" "}
            <span className="text-symbol-gradient">{COIN_SYMBOL}</span>
          </h1>
          <p className="text-sm font-semibold text-success tabular-nums">≈ {usd != null ? formatUsd(usd) : "$—"}</p>
        </div>
      </div>

      <div className="stone-surface p-4" data-enter>
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="inline-flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${mining ? "bg-primary animate-live" : "bg-muted-foreground"}`} />
            {done ? "Session complete" : mining ? `Mining · ${formatRemaining(remainingMs)}` : "Ready to mine"}
          </span>
          <a href={GRAM_SWAP_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-success">
            1 {COIN_SYMBOL} = {prices.coin != null ? formatUsd(prices.coin) : "$—"} <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-peach-gradient transition-all duration-700" style={{ width: `${ringRatio * 100}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-3 text-center">
          <div><p className="font-display text-base font-bold tabular-nums">{reward}</p><p className="text-[11px] text-muted-foreground">{COIN_SYMBOL} / 2h</p></div>
          <div><p className="font-display text-base font-bold tabular-nums">{minedToday}<span className="text-xs font-normal text-muted-foreground">/{dailyCap}</span></p><p className="text-[11px] text-muted-foreground">Today</p></div>
          <div><p className="font-display text-base font-bold tabular-nums text-primary">{state.serverPurchases.length}</p><p className="text-[11px] text-muted-foreground">NFTs</p></div>
        </div>
        <Button
          onClick={onMainButton}
          disabled={mining && !done}
          className="mt-4 h-13 w-full rounded-2xl bg-peach-gradient font-display text-base font-bold text-primary-foreground shadow-peach transition active:scale-[0.98]"
        >
          {done ? <Gift className="h-5 w-5" /> : <Zap className="h-5 w-5" />}
          {done ? `Claim ${reward} ${COIN_SYMBOL}` : mining ? `Mining · ${formatRemaining(remainingMs)}` : reward > 0 ? "Start mining" : "Daily limit reached"}
        </Button>
      </div>

      <div className="flex items-center justify-between pt-2"><h2 className="text-xl font-bold">Your next move</h2><span className="text-xs text-primary">Play. Collect. Grow.</span></div>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="secondary" className="h-20 justify-start"><Link to="/games"><Gamepad2 className="size-6"/>Arcade<ArrowUpRight/></Link></Button>
        <Button asChild variant="secondary" className="h-20 justify-start"><Link to="/shop"><ShoppingBag className="size-6"/>Boost shop<ArrowUpRight/></Link></Button>
      </div>
      <div className="grid grid-cols-2 gap-3" data-enter>
        <Link to="/wallet" className="stone-surface flex items-center gap-3 p-3.5">
          <GramIcon className="h-10 w-10" />
          <span className="min-w-0">
            <span className="block text-[11px] text-muted-foreground">Withdrawable</span>
            <span className="block truncate font-display text-base font-bold tabular-nums">{state.gram.toFixed(3)} GRAM</span>
          </span>
        </Link>
        <Link to="/refer" className="stone-surface flex items-center gap-3 p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"><Users className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block text-[11px] text-muted-foreground">Invite bonus</span>
            <span className="block truncate font-display text-base font-bold text-accent">+${REFERRAL_USD} / friend</span>
          </span>
        </Link>
      </div>
    </section>
  </AppScreen>;
}
function formatRemaining(ms: number) {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 3600)}:${String(Math.floor((total % 3600) / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
