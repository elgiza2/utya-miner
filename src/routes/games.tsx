import { createFileRoute } from "@tanstack/react-router";
import { AppScreen } from "@/components/gram/AppScreen";
import { UserHeader } from "@/components/gram/UserHeader";
import { Game2048 } from "@/components/games/Game2048";
import { LumiFlight } from "@/components/games/LumiFlight";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useMining } from "@/hooks/use-mining";
import flightArt from "@/assets/pengu/game-flight-duck.webp.asset.json";
import g2048Art from "@/assets/pengu/game-2048-duck.webp.asset.json";
import { COIN_SYMBOL, GAME_DAILY_CAP, dayKey } from "@/lib/mining";

export const Route = createFileRoute("/games")({
  head: () => ({
    meta: [
      { title: "Games — Utya" },
      { name: "description", content: "Play Utya Flight and 2048 and earn HPO from every score." },
      { property: "og:title", content: "Games — Utya" },
      {
        property: "og:description",
        content: "Play Utya Flight and 2048 and earn HPO from every score.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

function GamesPage() {
  const { state, now, rewardGame, startGame } = useMining();
  const [open, setOpen] = useState<"flight" | "g2048" | null>(null);
  const earned = now > 0 && state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  return (
    <AppScreen>
      <UserHeader balance={state.coins} />
      <header className="mb-5" data-enter>
        <h1 className="text-3xl font-bold">Games</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Earn {COIN_SYMBOL} from every score · today {earned.toFixed(2)} / {GAME_DAILY_CAP} {COIN_SYMBOL}
        </p>
      </header>
      {open === null ? (
        <div className="grid grid-cols-2 gap-3" data-enter>
          {([
            { id: "flight" as const, name: "Utya Flight", art: flightArt },
            { id: "g2048" as const, name: "2048", art: g2048Art },
          ]).map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => setOpen(game.id)}
              className="group relative overflow-hidden rounded-[28px] border border-border text-left transition active:scale-[0.98]"
            >
              <img src={game.art.url} alt={game.name} width={1152} height={1440} className="aspect-[4/5] w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-background to-transparent p-3 pt-10 font-display text-base font-bold">
                {game.name}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div data-enter>
          <button type="button" onClick={() => setOpen(null)} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> All games
          </button>
          {open === "flight" ? (
            <LumiFlight onStart={() => startGame("flight")} onFinish={(score, proof) => rewardGame("flight", score, proof)} />
          ) : (
            <Game2048 onStart={() => startGame("g2048")} onFinish={(score, proof) => rewardGame("g2048", score, proof)} />
          )}
        </div>
      )}
    </AppScreen>
  );
}
