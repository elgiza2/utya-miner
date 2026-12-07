import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, Coins, Crown, Dices, History, LoaderCircle, PackageOpen, Sparkle, Star, TicketCheck } from 'lucide-react';
import { FlintShell } from '@/components/flint/FlintShell';
import { BigButton, Chip, FlintCard, FlintKicker, FlintSheet, FlintTitle } from '@/components/flint/primitives';
import { claimDailyTicket, openLuckBox } from '@/lib/luckbox.functions';
import { BOX_DAILY_CAP, dayKey } from '@/lib/mining';
import { BOX_ODDS, BOX_TIERS, boxCost, type BoxRarity, type BoxTier } from '@/lib/luckbox';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';

export const Route = createFileRoute('/games')({
  head: () => ({ meta: [
    { title: 'Tickets & Luck Boxes — STONE' }, { name: 'description', content: 'Claim a free ticket every day and open Bronze, Silver and Gold luck boxes to win FLNT. Server-rolled, capped at 20 FLNT a day.' },
    { property: 'og:title', content: 'Tickets & Luck Boxes — STONE' }, { property: 'og:description', content: 'Daily free tickets. Three luck boxes. Real FLNT prizes, rolled on the server.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: GamesPage,
});

const RARITY_TONE: Record<BoxRarity, "plain" | "red" | "gold" | "green"> = {
  Common: 'plain',
  Rare: 'green',
  Epic: 'gold',
  Legendary: 'red',
};

import boxBronze from '@/assets/boxes/box-bronze.webp';
import boxSilver from '@/assets/boxes/box-silver.webp';
import boxGold from '@/assets/boxes/box-gold.webp';

const BOX_ART: Record<BoxTier, string> = { bronze: boxBronze, silver: boxSilver, gold: boxGold };

/** Box art slot — real box images, imported statically via Vite. */
function BoxArt({ tier, shaking }: { tier: BoxTier; shaking: boolean }) {
  const info = BOX_TIERS.find((t) => t.tier === tier)!;
  return (
    <div className={`overflow-hidden rounded-2xl ${shaking ? 'luckbox-shake luckbox-glow' : ''}`}>
      <img src={BOX_ART[tier]} alt={`${info.name} art`} className="h-28 w-full object-cover" />
    </div>
  );
}

function GamesPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const claim = useServerFn(claimDailyTicket), open = useServerFn(openLuckBox);
  const signed = now > 0 && !!getWebApp()?.initData;
  const today = dayKey(now);
  const claimedToday = now > 0 && state.ticketsDay === today;
  const openedToday = state.boxesDay === today ? state.boxesOpenedToday : 0;
  const earnedToday = state.boxesDay === today ? state.boxesEarnedToday : 0;
  const [claiming, setClaiming] = useState(false);
  const [openingTier, setOpeningTier] = useState<BoxTier | null>(null);
  const [opening, setOpening] = useState(false);
  const [reveal, setReveal] = useState<{ box: BoxTier; rarity: BoxRarity; amount: number; ticketsLeft: number } | null>(null);

  const doClaim = async () => {
    if (!signed || claimedToday || claiming) return;
    setClaiming(true);
    try {
      const next = await claim({ data: { initData: getWebApp()?.initData ?? '' } });
      client.setQueryData(['lumi-mining'], next);
      toast.success('Daily ticket claimed. Come back tomorrow for another.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not claim your ticket.');
    } finally {
      setClaiming(false);
    }
  };

  const doOpen = async (tier: BoxTier) => {
    if (!signed || opening || state.tickets < boxCost(tier)) return;
    setOpeningTier(tier);
    setOpening(true);
    try {
      const result = await open({ data: { initData: getWebApp()?.initData ?? '', box: tier } });
      client.setQueryData(['lumi-mining'], result.state);
      // Let the shake play, then reveal the prize.
      window.setTimeout(() => {
        setReveal({ box: tier, rarity: result.rarity, amount: result.amount, ticketsLeft: result.ticketsLeft });
        setOpening(false);
      }, 900);
    } catch (error) {
      setOpening(false);
      setOpeningTier(null);
      toast.error(error instanceof Error ? error.message : 'Could not open the box.');
    }
  };

  return <FlintShell>
    <style>{`@keyframes luckbox-shake { 0%,100% { transform: rotate(0deg) scale(1); } 20% { transform: rotate(-4deg) scale(1.04); } 40% { transform: rotate(4deg) scale(1.06); } 60% { transform: rotate(-3deg) scale(1.05); } 80% { transform: rotate(2deg) scale(1.03); } } .luckbox-shake { animation: luckbox-shake .9s ease-in-out; } @keyframes luckbox-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0); } 50% { box-shadow: 0 0 32px 6px rgba(250, 204, 21, .55); } } .luckbox-glow { animation: luckbox-glow .9s ease-in-out; }`}</style>
    <section className="flint-poster" data-flint-enter>
      <div className="flex items-start justify-between gap-3">
        <div>
          <FlintKicker>STONE / LUCK BOXES</FlintKicker>
          <FlintTitle className="mt-2 text-5xl">TICKETS<br />&amp; LUCK BOXES.</FlintTitle>
          <p className="mt-2 max-w-xs text-sm opacity-85">One free ticket a day. Open a box, win FLNT — up to {BOX_DAILY_CAP} FLNT a day.</p>
        </div>
        <Dices className="size-10 shrink-0 opacity-80" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-lg font-bold"><TicketCheck className="size-5" />{state.tickets} ticket{state.tickets === 1 ? '' : 's'}</span>
        <BigButton variant="cream" disabled={!signed || claimedToday || claiming} onClick={doClaim}>
          {claiming ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <TicketCheck className="mr-2 inline size-5" />}
          {claimedToday ? 'Ticket claimed for today' : 'Claim free daily ticket'}
        </BigButton>
      </div>
      {!signed && <p className="mt-3 text-xs opacity-80">Open STONE from Telegram to claim tickets and open boxes.</p>}
    </section>

    <div className="mb-5 mt-5 flex flex-wrap items-center justify-between gap-3 text-xs" data-flint-enter>
      <span className="flex items-center gap-2"><History className="size-4 text-primary" />Today: {openedToday} box{openedToday === 1 ? '' : 'es'} opened · {earnedToday.toFixed(2)} / {BOX_DAILY_CAP} FLNT won</span>
      <Link to="/shop" className="flex items-center gap-1 font-semibold text-primary">Get more tickets<ArrowRight className="size-4" /></Link>
    </div>

    <div className="grid gap-4" data-flint-enter>
      {BOX_TIERS.map((info) => {
        const cost = boxCost(info.tier);
        const afford = state.tickets >= cost;
        const shaking = opening && openingTier === info.tier;
        return (
          <FlintCard key={info.tier}>
            <BoxArt tier={info.tier} shaking={shaking} />
            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl flex items-center gap-2">{info.name}{info.tier === 'gold' && <Crown className="size-5 text-amber-400" />}</h2>
                <p className="text-xs text-muted-foreground">{info.tagline}</p>
              </div>
              <Chip tone="gold">{cost} ticket{cost === 1 ? '' : 's'}</Chip>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Common {info.ranges.Common[0]}–{info.ranges.Common[1]} · Rare {info.ranges.Rare[0]}–{info.ranges.Rare[1]} · Epic {info.ranges.Epic[0]}–{info.ranges.Epic[1]} · Legendary {info.ranges.Legendary[0]}–{info.ranges.Legendary[1]} FLNT
            </p>
            <div className="mt-3">
              <BigButton disabled={!signed || !afford || opening} onClick={() => doOpen(info.tier)}>
                {shaking ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <PackageOpen className="mr-2 inline size-5" />}
                {shaking ? 'Opening…' : !afford ? `Need ${cost} ticket${cost === 1 ? '' : 's'}` : `Open ${info.name}`}
              </BigButton>
            </div>
          </FlintCard>
        );
      })}
    </div>

    <FlintCard className="mt-5" >
      <h2 className="font-display text-2xl flex items-center gap-2"><Sparkle className="size-5 text-primary" />Odds &amp; prizes</h2>
      <p className="mt-1 text-xs text-muted-foreground">Every box is rolled on the server. All prizes are FLNT, capped at {BOX_DAILY_CAP} FLNT won per day across all boxes.</p>
      <table className="mt-3 w-full text-left text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground"><th className="py-1 font-medium">Rarity</th><th className="py-1 font-medium">Chance</th><th className="py-1 font-medium">Bronze</th><th className="py-1 font-medium">Silver</th><th className="py-1 font-medium">Gold</th></tr>
        </thead>
        <tbody>
          {BOX_ODDS.map(({ rarity, chance }) => (
            <tr key={rarity} className="border-t border-border/60">
              <td className="py-2"><Chip tone={RARITY_TONE[rarity]}>{rarity === 'Legendary' ? <><Star className="mr-1 inline size-3" />Legendary</> : rarity}</Chip></td>
              <td className="py-2">{chance}%</td>
              {BOX_TIERS.map((t) => <td key={t.tier} className="py-2">{t.ranges[rarity][0]}–{t.ranges[rarity][1]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Coins className="size-4 text-primary" />Prizes land in your FLNT balance instantly. Need tickets? Grab a ticket pack in the shop.</p>
    </FlintCard>

    <FlintSheet open={reveal !== null} onClose={() => { setReveal(null); setOpeningTier(null); }} title={reveal ? `${BOX_TIERS.find((t) => t.tier === reveal.box)?.name} opened` : 'Box opened'}>
      {reveal && <div className="pb-2 text-center">
        <PackageOpen className="mx-auto size-12 text-primary" />
        <div className="mt-3"><Chip tone={RARITY_TONE[reveal.rarity]}>{reveal.rarity === 'Legendary' ? <><Star className="mr-1 inline size-3" />Legendary</> : reveal.rarity}</Chip></div>
        <p className="font-display mt-3 text-5xl">+{reveal.amount} FLNT</p>
        <p className="mt-2 text-sm text-muted-foreground">{reveal.ticketsLeft} ticket{reveal.ticketsLeft === 1 ? '' : 's'} left</p>
        <div className="mt-4"><BigButton onClick={() => { setReveal(null); setOpeningTier(null); }}>Keep going<ArrowRight className="ml-2 inline size-5" /></BigButton></div>
      </div>}
    </FlintSheet>
  </FlintShell>;
}
