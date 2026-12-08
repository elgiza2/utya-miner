import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Clipboard, Hourglass, Package, Share2, UsersRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FlintShell } from "@/components/flint/FlintShell";
import { BigButton, Chip, FlintKicker } from "@/components/flint/primitives";
import { FLINT_CHARACTERS, FLINT_COIN } from "@/lib/flint-characters";
import { GramMark } from "@/components/gram/GramMark";
import { useMining } from "@/hooks/use-mining";
import { useReferrals } from "@/hooks/use-referrals";
import { BOT_URL, inviteLink } from "@/lib/bot";
import { pricesQuery, usePrices } from "@/lib/gram-price";
import { COIN_SYMBOL, REFERRAL_USD, usdToCoins } from "@/lib/mining";
import { haptic, openTelegramLink } from "@/lib/telegram";

export const Route = createFileRoute("/refer")({
  head: () => ({
    meta: [
      { title: "Invite friends — Ducky" },
      { name: "description", content: "Share your Ducky invite link and view referral rewards." },
      { property: "og:title", content: "Invite friends — Ducky" },
      { property: "og:description", content: "Share your Ducky invite link and view referral rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: ReferPage,
});

function ReferPage() {
  const prices = usePrices(Route.useLoaderData());
  const perFriend = usdToCoins(REFERRAL_USD, prices.coin);
  const { state } = useMining();
  const referrals = useReferrals();
  const link = referrals.data ? inviteLink(referrals.data.userId) : null;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!link) return;
    haptic("light");
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const share = () => {
    if (!link) return;
    haptic("medium");
    const text = `Mine ${COIN_SYMBOL} with me and cash out in GRAM.`;
    openTelegramLink(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`,
    );
  };

  const earned = referrals.data?.earnedCoins ?? 0;

  return (
    <FlintShell>
      {/* Invite poster: FLINT holding the giant invite card. */}
      <section className="flint-poster p-5" data-flint-enter>
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <FlintKicker>DUCKY / YOUR CREW</FlintKicker>
            <h1 className="flint-title mt-2 text-4xl">BETTER<br />TOGETHER.</h1>
            <p className="mt-2 text-sm opacity-85">Earn <span className="font-bold text-[--poster-yellow]">${REFERRAL_USD}</span> in {COIN_SYMBOL} per qualified friend</p>
            <p className="mt-3 font-display text-4xl">
              <img src={FLINT_COIN.url} alt="" className="mr-2 inline-block size-8 rounded-full object-cover align-[-4px]" />
              +{perFriend.toFixed(1)} <span className="text-xl text-[--poster-yellow]">{COIN_SYMBOL}</span>
            </p>
          </div>
          <img src={FLINT_CHARACTERS.hero.url} alt={FLINT_CHARACTERS.hero.alt} className="h-32 w-32 shrink-0 rounded-2xl object-cover object-[center_25%]" />
        </div>
        <div className="mt-4 rounded-2xl bg-[--poster-ink]/25 p-3">
          <p className="text-[11px] font-bold tracking-[0.2em] opacity-80">PERSONAL INVITE LINK</p>
          <p className="mt-1 truncate font-mono text-xs sm:text-sm">
            {link ?? (referrals.inTelegram ? "Loading your invite link…" : "Open in Telegram")}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              type="button"
              onClick={() => void copy()}
              disabled={!link}
              className="h-11 flex-1 rounded-xl bg-[--poster-cream] font-display text-sm font-bold text-[--poster-ink]"
            >
              {copied ? <BadgeCheck className="h-4 w-4 text-success" /> : <Clipboard className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              type="button"
              onClick={share}
              disabled={!link}
              className="h-11 flex-1 rounded-xl bg-[--poster-ink] font-display text-sm font-bold text-[--poster-cream]"
            >
              <Share2 className="h-4 w-4" /> Share
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2" data-flint-enter>
        <Stat icon={<UsersRound className="h-4 w-4" />} value={referrals.data?.qualified ?? 0} label="QUALIFIED" highlight />
        <Stat icon={<Hourglass className="h-4 w-4" />} value={referrals.data?.pending ?? 0} label="PENDING" />
        <Stat icon={<GramMark className="h-4 w-4" />} value={Number(earned.toFixed(1))} label="EARNED" />
      </section>

      {!referrals.inTelegram && <Button variant="outline" className="mt-4 h-12 w-full rounded-xl" onClick={() => openTelegramLink(BOT_URL)}>Open Telegram bot <Share2 className="h-4 w-4" /></Button>}
      {referrals.error && <div role="alert" className="mt-4 text-sm text-destructive">Couldn't load your invites. Check your connection and try again.<Button variant="ghost" onClick={() => void referrals.refetch()}>Retry</Button></div>}
      {(referrals.data?.awaitingPriceUsd ?? 0) > 0 && <p className="mt-4 text-sm text-muted-foreground">${referrals.data?.awaitingPriceUsd} awaiting {COIN_SYMBOL} market price.</p>}
      {referrals.data && referrals.data.friends.length > 0 && <section className="flint-card mt-4 p-5" data-flint-enter>
        <h2 className="font-display text-xl">RECENT FRIENDS · {referrals.data.total}</h2>
        <ul className="mt-3 divide-y divide-border">{referrals.data.friends.map((friend, index) => <li key={`${friend.joinedAt}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0 break-words">{friend.name || "Telegram friend"}</span>
          <span className={`flex shrink-0 items-center gap-1 ${friend.qualified ? "text-success" : "text-muted-foreground"}`}>{friend.qualified ? <BadgeCheck className="h-4 w-4" /> : <Hourglass className="h-4 w-4" />}{friend.qualified ? "Qualified" : "Pending verification"}</span>
        </li>)}</ul>
      </section>}

      <section className="flint-card mt-4 p-5" data-flint-enter>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">How it works</p>
        <ol className="mt-3.5 grid gap-3">
          {[
            "Share your link.",
            "Your friend joins and withdraws.",
            `Earn $${REFERRAL_USD} in ${COIN_SYMBOL}.`,
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-display text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground" data-flint-enter>
        <Package className="size-4 text-primary" />
        <span>Your crew, your cut — every qualified friend pays you in FLNT.</span>
        <Chip tone="gold" >{state.referrals} friends</Chip>
      </div>
    </FlintShell>
  );
}

function Stat({
  icon,
  value,
  label,
  highlight = false,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  highlight?: boolean;
}) {
  return (
    <div className="flint-card flex flex-col items-center px-2 py-3.5 text-center">
      <span
        className={
          highlight
            ? "flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary"
            : "flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground"
        }
      >
        {icon}
      </span>
      <span className="mt-2 font-display text-xl font-bold tabular-nums">{value}</span>
      <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground">{label}</span>
    </div>
  );
}
