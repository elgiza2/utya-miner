import { createFileRoute } from "@tanstack/react-router";
import { AppScreen } from "@/components/gram/AppScreen";
import { UserHeader } from "@/components/gram/UserHeader";
import { DropRush } from "@/components/games/DropRush";
import { MemoryMatch } from "@/components/games/MemoryMatch";
import { NumberGrid, SignalTap } from "@/components/games/PracticeGames";
import signalArt from "@/assets/arcade/game-signal.webp.asset.json";
import gridArt from "@/assets/arcade/game-grid.webp.asset.json";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Gamepad2, Ticket } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useMining } from "@/hooks/use-mining";
import dropArt from "@/assets/arcade/drop-rush.png.asset.json";
import memoryArt from "@/assets/arcade/memory-match.png.asset.json";
import { attemptsRemaining } from "@/lib/arcade";
import { COIN_SYMBOL, GAME_DAILY_CAP, dayKey } from "@/lib/mining";
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { beginPractice } from '@/lib/practice.functions';
import { getWebApp } from '@/lib/telegram';
import { PlayAccess } from '@/components/gram/PlayAccess';

export const Route = createFileRoute("/games")({
  head: () => ({
    meta: [
      { title: "Arcade — UTYA Miner" },
      { name: "description", content: "Play Signal Tap, Number Grid, Drop Rush and Memory Match in the UTYA arcade." },
      { property: "og:title", content: "Arcade — UTYA Miner" },
      {
        property: "og:description",
        content: "Four skill games with shared attempts, local-score challenges and daily verified HPO reward games.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

function GamesPage() {
  const { state, now, rewardGame, startGame } = useMining();
  const begin = useServerFn(beginPractice), client = useQueryClient();
  const startChallenge = async (game: 'signal' | 'sudoku') => {
    const initData = getWebApp()?.initData ?? '';
    if (!initData) return;
    await begin({ data: { initData, game } });
    await client.invalidateQueries({ queryKey: ['lumi-mining'] });
  };
  const [open, setOpen] = useState<"drop" | "memory" | "signal" | "sudoku" | null>(null);
  const earned = now > 0 && state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  return (
    <AppScreen>
      <UserHeader balance={state.coins} />
      <header className="mb-5 flex items-center justify-between" data-enter>
        <div><p className="mb-1 text-xs font-semibold text-primary">UTYA / ARCADE</p><h1 className="text-3xl font-bold">Your daily play.</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Reward games · today {earned.toFixed(2)} / {GAME_DAILY_CAP} {COIN_SYMBOL}
        </p>
        </div><Gamepad2 className="size-8 shrink-0 text-primary"/>
      </header>
      <div className="mb-6 flex items-center justify-between border-y border-border py-3 text-sm"><span className="flex items-center gap-2"><Ticket className="size-4 text-primary"/>{attemptsRemaining(state, dayKey(now))} plays available</span><Button asChild variant="link" className="h-auto p-0"><Link to="/shop">Get more <ArrowUpRight/></Link></Button></div>
      {now > 0 && !getWebApp()?.initData && <p className="mb-4 text-xs text-muted-foreground">Practice session · no HPO rewards</p>}
      {open === null && <PlayAccess/>}
      {open === null ? (
        <div className="grid grid-cols-2 gap-3" data-enter>
          {([
            { id: "signal" as const, name: "Signal Tap", detail: "Reflex / Local scores", art: signalArt, fresh: true },
            { id: "sudoku" as const, name: "Number Grid", detail: "Sudoku / Local scores", art: gridArt, fresh: true },
            { id: "drop" as const, name: "Drop Rush", detail: "Skill / HPO rewards", art: dropArt, fresh: false },
            { id: "memory" as const, name: "Memory Match", detail: "Pairs / HPO rewards", art: memoryArt, fresh: false },
          ]).map((game) => (
            <Button
              key={game.id}
              type="button"
              onClick={() => setOpen(game.id)}
              variant="secondary"
              className="group relative block h-auto overflow-hidden rounded-lg border border-border bg-card p-0 text-left transition active:scale-[0.98]"
            >
              <img src={game.art.url} alt="" width={1152} height={1440} className="aspect-square w-full object-cover motion-safe:animate-coin-float" />
              {game.fresh && <span className="absolute left-3 top-3 rounded-sm bg-accent px-2 py-1 text-[10px] font-semibold text-accent-foreground">NEW</span>}
              <span className="relative block border-t border-border p-3 text-base font-bold">
                {game.name}<span className="mt-1 block whitespace-normal text-xs font-normal text-muted-foreground">{game.detail}</span>
              </span>
            </Button>
          ))}
        </div>
      ) : (
        <div data-enter>
          <Button variant="ghost" type="button" onClick={() => setOpen(null)} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> All games
          </Button>
          {open === "signal" ? <SignalTap onStart={() => startChallenge('signal')}/> : open === "sudoku" ? <NumberGrid onStart={() => startChallenge('sudoku')}/> : open === "drop" ? (
            <DropRush onStart={() => startGame("drop")} onFinish={(score, proof) => rewardGame("drop", score, proof)} />
          ) : (
            <MemoryMatch onStart={() => startGame("memory")} onFinish={(score, proof) => rewardGame("memory", score, proof)} />
          )}
        </div>
      )}
    </AppScreen>
  );
}
