import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, Bolt, Package, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FlintShell } from '@/components/flint/FlintShell';
import { BigButton, Chip, FlintKicker, Ring } from '@/components/flint/primitives';
import { FLINT_CHARACTERS, FLINT_COIN } from '@/lib/flint-characters';
import { useMining } from '@/hooks/use-mining';
import { useTasks } from '@/hooks/use-tasks';
import { formatUsd, GRAM_SWAP_URL, pricesQuery, usePrices } from '@/lib/gram-price';
import { COIN_SYMBOL, dailyMiningCap, nextSessionReward, REFERRAL_USD, SESSION_MS, sessionProgress } from '@/lib/mining';
import { getTelegramUser, haptic, type TgUser } from '@/lib/telegram';
import { serverImages } from '@/lib/server-images';
import bronzeBox from '@/assets/boxes/box-bronze.webp';
import silverBox from '@/assets/boxes/box-silver.webp';
import goldBox from '@/assets/boxes/box-gold.webp';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Ducky — Mining Overview' }, { name: 'description', content: 'Your Ducky account: FLNT mining, tickets, luck boxes, collectible tigers, tasks and TON purchases.' },
    { property: 'og:title', content: 'Ducky — Mining Overview' }, { property: 'og:description', content: 'Your mining balance, active session and next Ducky challenge in one place.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery), component: HomePage,
});

function HomePage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, now, start, claim } = useMining();
  const { tasks: TASKS } = useTasks();
  const [user, setUser] = useState<TgUser | null>(null);
  useEffect(() => setUser(getTelegramUser()), []);
  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : 'Miner';
  const progress = sessionProgress(state, now), mining = state.sessionStartedAt != null, done = mining && progress >= 1;
  const reward = nextSessionReward(state, now), liveCoins = state.coins + (mining ? reward * progress : 0);
  const usd = prices.coin != null ? liveCoins * prices.coin : null;
  const minedToday = state.minedDay === new Date(now).toISOString().slice(0, 10) ? state.minedToday : 0;
  const remaining = mining ? Math.max(0, SESSION_MS - (now - (state.sessionStartedAt ?? now))) : 0;
  const dailyCap = dailyMiningCap(state);
  const ratio = Math.min(1, Math.max(0, mining ? progress : minedToday / dailyCap));
  const openTasks = TASKS.filter((t) => !state.completedTasks.includes(t.id)).length;

  return <FlintShell>
    {/* Poster hero: FLINT the tiger inside the session ring, balance as the headline. */}
    <section className="flint-poster flint-hero" data-flint-enter>
      <div className="flint-hero-top">
        <div>
          <FlintKicker>THE DUCKY<br />MINING CLUB</FlintKicker>
          <p className="mt-2 text-[10px] font-bold tracking-[0.25em] opacity-80">FLNT / VOL. 02</p>
        </div>
        <Link to="/profile" className="flint-avatar-btn" aria-label="Your profile">
          <img src={FLINT_CHARACTERS.hero.url} alt="" />
          {name}
        </Link>
      </div>
      <div className="flint-hero-character">
        <Ring progress={ratio} size={248} stroke={10}>
          <img src={FLINT_CHARACTERS.hero.url} alt={FLINT_CHARACTERS.hero.alt} className="flint-ring-img flint-float" />
        </Ring>
      </div>
      <div className="pb-6 pt-5 text-center">
        <p className="flint-hero-balance">
          <img src={FLINT_COIN.url} alt={FLINT_COIN.alt} className="mr-2 inline-block size-9 rounded-full object-cover align-[-7px]" />
          {liveCoins.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} <small>{COIN_SYMBOL}</small>
        </p>
        <p className="mt-1 text-sm opacity-85">≈ {usd != null ? formatUsd(usd) : '$—'} · <a href={GRAM_SWAP_URL} target="_blank" rel="noreferrer" className="underline">1 FLNT = {prices.coin != null ? formatUsd(prices.coin) : '$—'}</a></p>
        <p className="mt-3 text-xs font-bold tracking-[0.2em] uppercase opacity-90">
          {done ? 'Session complete — claim it' : mining ? `Mining · ${formatRemaining(remaining)}` : 'Ready to mine'}
        </p>
        <div className="mx-auto mt-4 max-w-xs">
          <BigButton variant="cream" disabled={mining && !done} onClick={() => { haptic('medium'); if (done) claim(); else if (!mining) start(); }}>
            {done ? <><Package className="mr-2 inline size-5" />Claim {reward} FLNT</> : mining ? <>Mining · {formatRemaining(remaining)}</> : reward > 0 ? <><Bolt className="mr-2 inline size-5" />Start mining</> : 'Daily limit reached'}
          </BigButton>
        </div>
      </div>
    </section>

    {/* Stats, no ledger table. */}
    <div className="mt-4 grid grid-cols-3 gap-2" data-flint-enter>
      <div className="flint-card px-3 py-3 text-center"><p className="text-[10px] font-bold text-muted-foreground">PER 2 HOURS</p><p className="mt-1 font-display text-2xl">{reward} <span className="text-sm text-primary">FLNT</span></p></div>
      <div className="flint-card px-3 py-3 text-center"><p className="text-[10px] font-bold text-muted-foreground">TODAY / LIMIT</p><p className="mt-1 font-display text-2xl">{minedToday} / {dailyCap}</p></div>
      <div className="flint-card px-3 py-3 text-center"><p className="text-[10px] font-bold text-muted-foreground">YOUR TIGERS</p><p className="mt-1 font-display text-2xl">{state.serverPurchases.length} / 9</p></div>
    </div>

    {/* Tonight's drops — luck boxes + the collection. */}
    <section className="mt-6" data-flint-enter>
      <div className="mb-3 flex items-end justify-between">
        <div><FlintKicker className="text-primary">TONIGHT'S DROPS</FlintKicker><h2 className="mt-1 font-display text-3xl">FEELING LUCKY?</h2></div>
        <Link to="/games" className="flex items-center gap-1 text-xs font-bold text-primary">All boxes <ArrowRight className="size-3" /></Link>
      </div>
      <div className="flint-strip">
        {([
          { name: "Bronze Box", img: bronzeBox, cost: "1 ticket", tag: "Small thrill" },
          { name: "Silver Box", img: silverBox, cost: "3 tickets", tag: "Bigger prizes" },
          { name: "Gold Box", img: goldBox, cost: "5 tickets", tag: "The big one" },
        ] as const).map((box) => (
          <Link key={box.name} to="/games" className="flint-strip-card">
            <img src={box.img} alt={box.name} />
            <div className="flint-strip-body">
              <h3>{box.name}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{box.tag}</p>
              <span className="mt-3 inline-block"><Chip tone="red">{box.cost}</Chip></span>
            </div>
          </Link>
        ))}
        <Link to="/servers" className="flint-strip-card">
          <img src={serverImages[0]?.url} alt="Tiger NFT collectible" />
          <div className="flint-strip-body">
            <h3>The Collection</h3>
            <p className="mt-1 text-xs text-muted-foreground">9 tigers · boost your mining</p>
            <span className="mt-3 inline-block"><Chip tone="gold">Collect</Chip></span>
          </div>
        </Link>
      </div>
    </section>

    {/* Missions teaser + invite poster. */}
    <section className="mt-6 grid gap-3" data-flint-enter>
      <Link to="/tasks" className="flint-card flex items-center gap-3 p-4">
        <img src={FLINT_CHARACTERS.penguin.url} alt={FLINT_CHARACTERS.penguin.alt} className="h-16 w-16 rounded-2xl object-cover object-[center_25%]" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl">MISSIONS</p>
          <p className="text-xs text-muted-foreground">{openTasks === 0 ? 'All missions done — nice work' : `${openTasks} open · earn FLNT per mission`}</p>
        </div>
        <ArrowRight className="size-5 shrink-0 text-primary" />
      </Link>
      <Link to="/refer" className="flint-poster flex items-center gap-3 p-4">
        <img src={FLINT_CHARACTERS.fox.url} alt={FLINT_CHARACTERS.fox.alt} className="h-16 w-16 rounded-2xl object-cover object-[center_25%]" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl text-[--poster-cream]">BRING YOUR CREW</p>
          <p className="text-xs opacity-85">Earn ${REFERRAL_USD} in {COIN_SYMBOL} per qualified friend</p>
        </div>
        <UsersRound className="size-5 shrink-0" />
      </Link>
    </section>
  </FlintShell>;
}

function formatRemaining(ms: number) { const total = Math.ceil(ms / 1000); return `${Math.floor(total / 3600)}:${String(Math.floor(total % 3600 / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
