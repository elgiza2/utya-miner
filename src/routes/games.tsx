import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Play, Ticket } from 'lucide-react';
import { FlintShell } from '@/components/flint/FlintShell';
import { BigButton, Chip, FlintKicker } from '@/components/flint/primitives';
import { FLINT_CHARACTERS } from '@/lib/flint-characters';
import { VideoGame } from '@/components/games/video/VideoGame';
import { FEATURED_GAMES, videoGame, type VideoGameId } from '@/lib/video-games';
import { beginVideoGame, finishVideoGame } from '@/lib/video-games.functions';
import { useMining } from '@/hooks/use-mining';
import { useAds } from '@/hooks/use-ads';
import { getWebApp } from '@/lib/telegram';
import { GAME_DAILY_CAP, dayKey } from '@/lib/mining';
import { videoCovers } from '@/lib/video-covers';

export const Route = createFileRoute('/games')({
  head: () => ({ meta: [
    { title: '3 Arcade Games — STONE' }, { name: 'description', content: 'Play Duck Subway, Flap Duck and Neon Snake — three polished STONE arcade games. Verified games earn capped FLNT rewards.' },
    { property: 'og:title', content: '3 Arcade Games — STONE' }, { property: 'og:description', content: 'Three polished skill games. Practice freely; rewarded play requires a confirmed ad and verified session.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: GamesPage,
});

function GamesPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const [open, setOpen] = useState<VideoGameId | null>(null);
  const begin = useServerFn(beginVideoGame), finish = useServerFn(finishVideoGame), ads = useAds('games');
  const signed = now > 0 && !!getWebApp()?.initData;
  const rewardAvailable = signed && ads.available;
  const earned = state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  const start = async () => {
    if (!open) throw new Error('Select a game');
    if (!rewardAvailable) return { id: 'practice', seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 1 };
    const adId = await ads.showAd();
    if (!adId) throw new Error('Waiting for ad confirmation. Try again after confirmation.');
    const result = await begin({ data: { initData: getWebApp()?.initData ?? '', game: open, adId } });
    await client.invalidateQueries({ queryKey: ['lumi-mining'] }); return result;
  };
  return <FlintShell>
    {open ? <><div className="mb-4 flex items-center gap-3"><button type="button" aria-label="Back to games" onClick={() => setOpen(null)} className="flint-card flex h-11 w-11 items-center justify-center"><ArrowLeft className="size-5" /></button><h1 className="font-display text-3xl">{videoGame(open)?.name}</h1></div><VideoGame key={open} game={open} rewardAvailable={rewardAvailable} onExit={() => setOpen(null)} onStart={start} onFinish={async (score, proof) => { if (proof.runId === 'practice') return; const result = await finish({ data: { initData: getWebApp()?.initData ?? '', score, ...proof } }); client.setQueryData(['lumi-mining'], result); }}/></> : <>
      <section className="flint-poster flint-game-hero" data-flint-enter>
        <img src={FLINT_CHARACTERS.fox.url} alt={FLINT_CHARACTERS.fox.alt} />
        <div className="flint-game-hero-copy">
          <FlintKicker>STONE / ARCADE · 03 GAMES</FlintKicker>
          <h1 className="flint-title mt-2 text-5xl">PLAY<br />IT HARD.</h1>
          <p className="mt-2 max-w-xs text-sm opacity-85">Three games, done properly. No filler — every run counts.</p>
          <div className="mt-4 max-w-[220px]"><BigButton variant="cream" onClick={() => setOpen('runner')}><Play className="mr-2 inline size-5" />Duck Subway<ArrowUpRight className="ml-1 inline size-4" /></BigButton></div>
        </div>
      </section>
      <div className="mb-5 mt-5 flex flex-wrap items-center justify-between gap-3 text-xs" data-flint-enter>
        <span className="flex items-center gap-2"><Ticket className="size-4 text-primary" />3 polished games · {rewardAvailable ? 'Ad before every rewarded play' : 'Practice available'}</span>
        <Chip tone="gold">{earned.toFixed(2)} / {GAME_DAILY_CAP} FLNT today</Chip>
      </div>
      {!ads.checking && !ads.available && <p className="mb-5 text-xs text-muted-foreground">Rewarded ads unavailable. Practice scores are not withdrawable.</p>}
      <div className="grid gap-4" data-flint-enter>
        {FEATURED_GAMES.map((id) => {
          const game = videoGame(id);
          if (!game) return null;
          return (
            <button key={game.id} type="button" onClick={() => setOpen(game.id)} aria-label={`Open ${game.name}`} className="flint-game-card">
              <div className="flint-game-cover">
                <img src={videoCovers[game.id].url} alt={`${game.name} gameplay`} />
                <span className="flint-game-cover-name">{game.name}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1">
                <span className="text-xs text-muted-foreground">{game.tag} · {game.how}</span>
                <ArrowUpRight className="size-4 shrink-0 text-primary" />
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">More games return once they are polished to the same standard.</p>
    </>}
  </FlintShell>;
}
