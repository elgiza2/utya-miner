import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, Crown, Gift, History, LoaderCircle, PackageOpen, Sparkles, Star, Store, Ticket } from 'lucide-react';
import { FlintShell } from '@/components/flint/FlintShell';
import { BigButton, Chip, FlintCard, FlintKicker, FlintSheet, FlintTitle } from '@/components/flint/primitives';
import { claimDailyTicket, openLuckBox } from '@/lib/luckbox.functions';
import { BOX_DAILY_CAP, dayKey } from '@/lib/mining';
import { BOX_ODDS, BOX_TIERS, boxCost, type BoxRarity, type BoxTier } from '@/lib/luckbox';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { FLINT_CHARACTERS, FLINT_COIN } from '@/lib/flint-characters';

export const Route = createFileRoute('/games')({
  head: () => ({ meta: [
    { title: 'Luck Boxes — Ducky' }, { name: 'description', content: 'Claim a free ticket every day and open Bronze, Silver and Gold luck boxes to win FLNT. Server-rolled, capped at 20 FLNT a day.' },
    { property: 'og:title', content: 'Luck Boxes — Ducky' }, { property: 'og:description', content: 'Daily free tickets. Three luck boxes. Real FLNT prizes, rolled on the server.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: GamesPage,
});

const RARITY_TONE: Record<BoxRarity, "plain" | "red" | "gold" | "green"> = {
  Common: 'plain',
  Rare: 'green',
  Epic: 'gold',
  Legendary: 'red',
};

/** Gold bar colour per rarity for the odds board. */
const RARITY_BAR: Record<BoxRarity, string> = {
  Common: 'var(--muted-foreground)',
  Rare: 'var(--success)',
  Epic: 'var(--poster-yellow)',
  Legendary: 'var(--primary)',
};

import boxBronze from '@/assets/boxes/box-bronze.webp';
import boxSilver from '@/assets/boxes/box-silver.webp';
import boxGold from '@/assets/boxes/box-gold.webp';
import ticketArt from '@/assets/ticket.webp';

const BOX_ART: Record<BoxTier, string> = { bronze: boxBronze, silver: boxSilver, gold: boxGold };

function GamesPage() {
  const { state, now } = useMining(), client = useQueryClient(), navigate = useNavigate();
  const claim = useServerFn(claimDailyTicket), open = useServerFn(openLuckBox);
  const signed = now > 0 && !!getWebApp()?.initData;
  const today = dayKey(now);
  const claimedToday = now > 0 && state.ticketsDay === today;
  const openedToday = state.boxesDay === today ? state.boxesOpenedToday : 0;
  const earnedToday = state.boxesDay === today ? state.boxesEarnedToday : 0;
  const earnedRatio = Math.min(1, earnedToday / BOX_DAILY_CAP);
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
    {/* ===== HERO — the luck stage: fox, giant ticket balance, daily progress ===== */}
    <section className="flint-poster flint-hero" data-flint-enter>
      <div className="flint-hero-top">
        <div>
          <FlintKicker>DUCKY / LUCK BOXES — VOL. 03</FlintKicker>
          <FlintTitle className="mt-2 text-5xl">OPEN THE<br />BOX.<br />WIN FLNT.</FlintTitle>
          <p className="mt-2 max-w-xs text-sm opacity-85">One free ticket a day. Three boxes. Real FLNT inside — up to {BOX_DAILY_CAP} FLNT a day.</p>
        </div>
        <img src={FLINT_CHARACTERS.fox.url} alt="" className="luck-hero-avatar" />
      </div>
      <div className="mt-4">
        <img src={FLINT_CHARACTERS.fox.url} alt={FLINT_CHARACTERS.fox.alt} className="luck-hero-img flint-float" />
      </div>

      <div className="luck-balance">
        <img src={ticketArt} alt="Ticket" className="luck-balance-ticket" />
        <div className="min-w-0 flex-1">
          <p className="luck-balance-num">{state.tickets}</p>
          <p className="text-[10px] font-bold tracking-[0.3em] opacity-80">TICKET{state.tickets === 1 ? '' : 'S'} IN HAND</p>
        </div>
        <div className="w-40 shrink-0">
          <BigButton variant="cream" disabled={!signed || claimedToday || claiming} onClick={doClaim}>
            {claiming ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <Gift className="mr-2 inline size-5" />}
            {claimedToday ? 'Claimed' : 'Free ticket'}
          </BigButton>
        </div>
      </div>

      <div className="luck-progress">
        <div className="flex items-baseline justify-between text-[11px] font-bold tracking-wide">
          <span className="flex items-center gap-1.5"><History className="size-4" />TODAY&rsquo;S LUCK</span>
          <span>{earnedToday.toFixed(2)} / {BOX_DAILY_CAP} FLNT · {openedToday} box{openedToday === 1 ? '' : 'es'} opened</span>
        </div>
        <div className="luck-progress-track mt-2">
          <div className="luck-progress-fill" style={{ width: `${Math.max(earnedRatio * 100, earnedToday > 0 ? 4 : 0)}%` }} />
        </div>
        <p className="mt-2 text-[11px] opacity-80">{claimedToday ? 'Daily ticket claimed — come back tomorrow for another.' : 'Claim your free daily ticket above. Cap resets every day.'}</p>
      </div>
      {!signed && <p className="mt-3 flex items-center gap-2 text-xs opacity-90"><img src={FLINT_CHARACTERS.penguin.url} alt="" className="size-8 rounded-full object-cover" />Open Ducky from Telegram to claim tickets and open boxes.</p>}
    </section>

    {/* ===== THE BOXES — swipeable showcase, one big poster card per tier ===== */}
    <div className="luck-stage-head" data-flint-enter>
      <div>
        <FlintKicker>Pick a box</FlintKicker>
        <h2 className="font-display mt-1 text-3xl">THREE BOXES.<br />ONE WINNER — YOU.</h2>
      </div>
      <span className="shrink-0 text-xs font-bold text-muted-foreground">Swipe →</span>
    </div>

    <div className="luck-strip" data-flint-enter>
      {BOX_TIERS.map((info) => {
        const cost = boxCost(info.tier);
        const afford = state.tickets >= cost;
        const shaking = opening && openingTier === info.tier;
        const maxPrize = info.ranges.Legendary[1];
        return (
          <article key={info.tier} className="luck-box">
            <div className={`luck-box-media ${shaking ? 'luck-shake luck-glow' : ''}`}>
              <img src={BOX_ART[info.tier]} alt={`${info.name} art`} />
              {info.tier === 'gold' && <span className="luck-box-best"><Crown className="size-3.5" />BEST VALUE</span>}
              <span className="luck-box-cost"><Ticket className="size-4" />{cost} ticket{cost === 1 ? '' : 's'}</span>
            </div>
            <div className="luck-box-body">
              <h3 className="font-display text-3xl">{info.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{info.tagline}</p>
              <p className="mt-3 text-[10px] font-bold tracking-[0.3em] text-muted-foreground">UP TO</p>
              <p className="luck-max"><img src={FLINT_COIN.url} alt="" className="mr-1 inline-block size-6 rounded-full object-cover align-[-4px]" />{maxPrize} <span className="text-xl">FLNT</span></p>
              <p className="mt-1 text-xs text-muted-foreground">
                Common {info.ranges.Common[0]}–{info.ranges.Common[1]} · Rare {info.ranges.Rare[0]}–{info.ranges.Rare[1]} · Epic {info.ranges.Epic[0]}–{info.ranges.Epic[1]} · Legendary {info.ranges.Legendary[0]}–{info.ranges.Legendary[1]}
              </p>
              <div className="mt-4">
                <BigButton disabled={!signed || !afford || opening} onClick={() => doOpen(info.tier)}>
                  {shaking ? <LoaderCircle className="mr-2 inline size-5 animate-spin" /> : <PackageOpen className="mr-2 inline size-5" />}
                  {shaking ? 'Opening…' : !afford ? `Need ${cost} ticket${cost === 1 ? '' : 's'}` : `Open ${info.name}`}
                </BigButton>
              </div>
            </div>
          </article>
        );
      })}
    </div>

    <div className="mt-4 flex items-center justify-between gap-3" data-flint-enter>
      <p className="text-xs text-muted-foreground">Out of tickets? Ticket packs live in the shop.</p>
      <Link to="/shop" className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary"><Store className="size-4" />Get tickets<ArrowRight className="size-4" /></Link>
    </div>

    {/* ===== ODDS — visual board, no table ===== */}
    <FlintCard className="mt-6 p-5" data-flint-enter>
      <h2 className="font-display flex items-center gap-2 text-2xl"><Sparkles className="size-5 text-primary" />WHAT&rsquo;S INSIDE</h2>
      <p className="mt-1 text-xs text-muted-foreground">Every box is rolled on the server. All prizes are FLNT, capped at {BOX_DAILY_CAP} FLNT won per day.</p>
      <div className="mt-4">
        {BOX_ODDS.map(({ rarity, chance }) => (
          <div key={rarity} className="luck-odds-row">
            <Chip tone={RARITY_TONE[rarity]}>{rarity === 'Legendary' ? <><Star className="mr-1 inline size-3" />Legendary</> : rarity}</Chip>
            <div className="luck-odds-bar"><div className="luck-odds-fill" style={{ width: `${Math.max(chance, 6)}%`, background: RARITY_BAR[rarity] }} /></div>
            <span className="w-10 shrink-0 text-right font-display text-lg">{chance}%</span>
            <span className="hidden w-28 shrink-0 text-right text-[11px] text-muted-foreground sm:block">
              up to {Math.max(...BOX_TIERS.map((t) => t.ranges[rarity][1]))} FLNT
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><img src={FLINT_COIN.url} alt="" className="size-4 shrink-0 rounded-full object-cover" />Prizes land in your FLNT balance instantly. Legendary hits are rare — 3 out of every 100 boxes.</p>
    </FlintCard>

    {/* ===== REVEAL — the win moment ===== */}
    <FlintSheet open={reveal !== null} onClose={() => { setReveal(null); setOpeningTier(null); }} title={reveal ? `${BOX_TIERS.find((t) => t.tier === reveal.box)?.name} opened` : 'Box opened'}>
      {reveal && <div className="pb-2 text-center">
        <div className="luck-reveal-art luck-burst">
          <img src={BOX_ART[reveal.box]} alt={`${BOX_TIERS.find((t) => t.tier === reveal.box)?.name} art`} />
        </div>
        <div className="mt-4"><Chip tone={RARITY_TONE[reveal.rarity]}>{reveal.rarity === 'Legendary' ? <><Star className="mr-1 inline size-3" />Legendary</> : reveal.rarity}</Chip></div>
        <img src={FLINT_COIN.url} alt="" className="luck-burst mx-auto mb-3 block size-14 rounded-full object-cover" />
        <p className="luck-reveal-amount luck-burst mt-3">+{reveal.amount} FLNT</p>
        <p className="mt-2 text-sm text-muted-foreground">{reveal.ticketsLeft} ticket{reveal.ticketsLeft === 1 ? '' : 's'} left{reveal.ticketsLeft === 0 ? ' — grab a pack in the shop' : ''}</p>
        <div className="mt-5 flex gap-3">
          <BigButton onClick={() => { setReveal(null); setOpeningTier(null); }}>Keep going<ArrowRight className="ml-2 inline size-5" /></BigButton>
          {reveal.ticketsLeft === 0 && <BigButton variant="dark" onClick={() => { setReveal(null); setOpeningTier(null); navigate({ to: '/shop' }); }}>Get tickets</BigButton>}
        </div>
      </div>}
    </FlintSheet>
  </FlintShell>;
}
