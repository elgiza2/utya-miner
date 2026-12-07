import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Gem, Users, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { FlintShell } from "@/components/flint/FlintShell";
import { Chip, FlintKicker } from "@/components/flint/primitives";
import { FLINT_CHARACTERS } from "@/lib/flint-characters";
import { useMining } from "@/hooks/use-mining";
import { useReferrals } from "@/hooks/use-referrals";
import { COIN_SYMBOL, SERVERS } from "@/lib/mining";
import { serverImages } from "@/lib/server-images";
import { getTelegramUser, type TgUser } from "@/lib/telegram";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile — UTYA Miner" },
      { name: "description", content: "Your FLINT miner profile: level, stats and your duck collection." },
      { property: "og:title", content: "Profile — UTYA Miner" },
      { property: "og:description", content: "Your FLINT miner profile: level, stats and your duck collection." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { state, now } = useMining();
  const referrals = useReferrals();
  const [user, setUser] = useState<TgUser | null>(null);
  useEffect(() => setUser(getTelegramUser()), []);
  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(" ") : "Miner";
  const handle = user?.username ? `@${user.username}` : "UTYA Miner";
  const qualified = referrals.data?.qualified ?? 0;
  const level = 1 + Math.floor((state.completedTasks.length + qualified) / 3);
  const minedToday = state.minedDay === new Date(now).toISOString().slice(0, 10) ? state.minedToday : 0;
  const owned = SERVERS.filter((s) => state.serverPurchases.some((p) => p.serverId === s.id));

  return (
    <FlintShell>
      {/* Avatar character + identity. */}
      <section className="flint-poster p-5 text-center" data-flint-enter>
        <img
          src={user?.photo_url ?? FLINT_CHARACTERS.hero.url}
          alt={name}
          className="mx-auto h-28 w-28 rounded-full object-cover object-[center_25%] ring-4 ring-[--poster-cream]"
        />
        <h1 className="flint-title mt-3 text-4xl">{name}</h1>
        <p className="mt-1 text-sm opacity-85">{handle}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Chip tone="gold">MINER LEVEL {level}</Chip>
          {state.accountYears != null && <Chip>Telegram · {state.accountYears} yrs</Chip>}
          {state.welcomeUsd != null && <Chip>Welcome ${state.welcomeUsd}</Chip>}
        </div>
      </section>

      {/* Stats. */}
      <section className="mt-4 grid grid-cols-2 gap-2" data-flint-enter>
        <div className="flint-card p-4 text-center"><p className="text-[10px] font-bold text-muted-foreground">FLNT BALANCE</p><p className="mt-1 font-display text-2xl tabular-nums">{state.coins.toFixed(2)}</p></div>
        <div className="flint-card p-4 text-center"><p className="text-[10px] font-bold text-muted-foreground">GRAM BALANCE</p><p className="mt-1 font-display text-2xl tabular-nums">{state.gram.toFixed(3)}</p></div>
        <div className="flint-card p-4 text-center"><p className="text-[10px] font-bold text-muted-foreground">MINED TODAY</p><p className="mt-1 font-display text-2xl tabular-nums">{minedToday.toFixed(2)} {COIN_SYMBOL}</p></div>
        <div className="flint-card p-4 text-center"><p className="text-[10px] font-bold text-muted-foreground">GAMES EARNED</p><p className="mt-1 font-display text-2xl tabular-nums">{state.gamesEarnedToday.toFixed(2)} {COIN_SYMBOL}</p></div>
      </section>

      {/* Owned ducks. */}
      <section className="mt-6" data-flint-enter>
        <div className="mb-3 flex items-end justify-between">
          <div><FlintKicker className="text-primary">YOUR DUCKS</FlintKicker><h2 className="mt-1 font-display text-3xl">{owned.length} / 9 OWNED</h2></div>
          <Link to="/servers" className="flex items-center gap-1 text-xs font-bold text-primary">Collection <ArrowUpRight className="size-3" /></Link>
        </div>
        {owned.length === 0 ? (
          <div className="flint-card flex items-center gap-3 p-4">
            <img src={FLINT_CHARACTERS.penguin.url} alt={FLINT_CHARACTERS.penguin.alt} className="h-16 w-16 rounded-2xl object-cover object-[center_25%]" />
            <div><p className="font-display text-lg">NO DUCKS YET</p><p className="text-xs text-muted-foreground">Collect your first duck to boost mining.</p></div>
          </div>
        ) : (
          <div className="flint-strip">
            {owned.map((nft) => (
              <Link key={nft.id} to="/servers" className="flint-strip-card">
                <img src={serverImages[nft.imageIndex]?.url} alt={nft.name} />
                <div className="flint-strip-body">
                  <h3>{nft.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{nft.rarity} · +{nft.sessionReward} FLNT / 2h</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Quick links. */}
      <section className="mt-6 grid gap-2" data-flint-enter>
        <Link to="/wallet" className="flint-card flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Wallet className="size-5" /></span>
          <span className="flex-1"><span className="block font-display text-lg">VAULT</span><span className="text-xs text-muted-foreground">Convert FLNT, withdraw to TON</span></span>
          <ArrowUpRight className="size-5 text-primary" />
        </Link>
        <Link to="/servers" className="flint-card flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Gem className="size-5" /></span>
          <span className="flex-1"><span className="block font-display text-lg">COLLECTION</span><span className="text-xs text-muted-foreground">9 ducks · boost your mining</span></span>
          <ArrowUpRight className="size-5 text-primary" />
        </Link>
        <Link to="/refer" className="flint-card flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15 text-primary"><Users className="size-5" /></span>
          <span className="flex-1"><span className="block font-display text-lg">INVITE CREW</span><span className="text-xs text-muted-foreground">{qualified} qualified friends · earn $7 each</span></span>
          <ArrowUpRight className="size-5 text-primary" />
        </Link>
      </section>
    </FlintShell>
  );
}
