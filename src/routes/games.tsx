import { createFileRoute } from "@tanstack/react-router";
import { AppScreen } from "@/components/gram/AppScreen";
import { UserHeader } from "@/components/gram/UserHeader";
import { DropRush } from "@/components/games/DropRush";
import { MemoryMatch } from "@/components/games/MemoryMatch";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Gamepad2, Ticket } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useMining } from "@/hooks/use-mining";
import dropArt from "@/assets/arcade/drop-rush.png.asset.json";
import memoryArt from "@/assets/arcade/memory-match.png.asset.json";
import { attemptsRemaining } from "@/lib/arcade";
import { COIN_SYMBOL, GAME_DAILY_CAP, dayKey } from "@/lib/mining";

export const Route = createFileRoute("/games")({
  head: () => ({
    meta: [
      { title: "Arcade — UTYA Miner" },
      { name: "description", content: "Play Drop Rush and Memory Match, track scores and collect verified HPO rewards." },
      { property: "og:title", content: "Arcade — UTYA Miner" },
      {
        property: "og:description",
        content: "Drop Rush and Memory Match: quick skill games with verified scores and daily rewards.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

function GamesPage() {
  const { state, now, rewardGame, startGame } = useMining();
  const [open, setOpen] = useState<"drop" | "memory" | null>(null);
  const earned = now > 0 && state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  return (
    <AppScreen>
      <UserHeader balance={state.coins} />
      <header className="mb-5 flex items-center justify-between" data-enter>
        <div><p className="mb-1 text-xs font-semibold text-primary">UTYA / ARCADE</p><h1 className="text-3xl font-bold">Your daily play.</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Earn {COIN_SYMBOL} from every score · today {earned.toFixed(2)} / {GAME_DAILY_CAP} {COIN_SYMBOL}
        </p>
        </div><Gamepad2 className="size-8 shrink-0 text-primary"/>
      </header>
      <div className="mb-6 flex items-center justify-between border-y border-border py-3 text-sm"><span className="flex items-center gap-2"><Ticket className="size-4 text-primary"/>{attemptsRemaining(state, dayKey(now))} plays available</span><Button asChild variant="link" className="h-auto p-0"><Link to="/shop">Get more <ArrowUpRight/></Link></Button></div>
      {open === null ? (
        <div className="grid grid-cols-2 gap-3" data-enter>
          {([
            { id: "drop" as const, name: "Drop Rush", art: dropArt },
            { id: "memory" as const, name: "Memory Match", art: memoryArt },
          ]).map((game) => (
            <Button
              key={game.id}
              type="button"
              onClick={() => setOpen(game.id)}
              variant="secondary"
              className="group relative block h-auto overflow-hidden rounded-lg border border-border p-0 text-left transition active:scale-[0.98]"
            >
              <img src={game.art.url} alt={game.name} width={1152} height={1440} className="aspect-[4/5] w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-background to-transparent p-3 pt-10 font-display text-base font-bold">
                {game.name}
              </span>
            </Button>
          ))}
        </div>
      ) : (
        <div data-enter>
          <Button variant="ghost" type="button" onClick={() => setOpen(null)} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> All games
          </Button>
          {open === "drop" ? (
            <DropRush onStart={() => startGame("drop")} onFinish={(score, proof) => rewardGame("drop", score, proof)} />
          ) : (
            <MemoryMatch onStart={() => startGame("memory")} onFinish={(score, proof) => rewardGame("memory", score, proof)} />
          )}
        </div>
      )}
    </AppScreen>
  );
}
