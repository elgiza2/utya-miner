import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Check, CheckCircle2, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FlintShell } from "@/components/flint/FlintShell";
import { Chip, FlintKicker } from "@/components/flint/primitives";
import { FLINT_CAST, FLINT_CHARACTERS } from "@/lib/flint-characters";
import { GramMark } from "@/components/gram/GramMark";
import { useMining } from "@/hooks/use-mining";
import { pricesQuery, usePrices } from "@/lib/gram-price";
import { COIN_SYMBOL, TASK_USD, usdToCoins } from "@/lib/mining";
import { type GramTask } from "@/lib/tasks";
import { useTasks } from "@/hooks/use-tasks";
import { haptic, openTelegramLink } from "@/lib/telegram";

export const Route = createFileRoute("/tasks")({
  head: () => ({
    meta: [
      { title: "Missions — UTYA Miner" },
      { name: "description", content: "Complete partner and community missions to earn FLNT rewards at live prices." },
      { property: "og:title", content: "Missions — UTYA Miner" },
      { property: "og:description", content: "Complete partner and community missions to earn FLNT rewards at live prices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: TasksPage,
});

function TasksPage() {
  const prices = usePrices(Route.useLoaderData());
  const reward = usdToCoins(TASK_USD, prices.coin);
  const { state, completeTaskReward } = useMining();
  const { tasks: TASKS } = useTasks();
  const completedCount = TASKS.filter((t) => state.completedTasks.includes(t.id)).length;
  const left = TASKS.filter((t) => !state.completedTasks.includes(t.id)).length;

  return (
    <FlintShell>
      <section className="flint-poster flex items-center gap-4 p-5" data-flint-enter>
        <img src={FLINT_CHARACTERS.panther.url} alt={FLINT_CHARACTERS.panther.alt} className="h-24 w-24 shrink-0 rounded-2xl object-cover object-[center_25%]" />
        <div className="min-w-0">
          <FlintKicker>UTYA / MISSIONS</FlintKicker>
          <h1 className="flint-title mt-2 text-4xl">MAKE IT<br />COUNT.</h1>
          <p className="mt-2 text-xs opacity-85">
            {left === 0 ? "All missions completed" : `${left} open · ${reward.toFixed(1)} ${COIN_SYMBOL} per mission`}
          </p>
        </div>
      </section>

      {/* Progress as stamps, not a checklist bar. */}
      <div className="mt-5 flex items-center justify-between gap-3" data-flint-enter>
        <div className="flint-stamp-row">
          {TASKS.map((task, i) => {
            const done = state.completedTasks.includes(task.id);
            return (
              <span key={task.id} className={`flint-stamp ${done ? "flint-stamp-done" : ""}`} aria-label={done ? `${task.title} done` : task.title}>
                {done ? <Check className="size-4" /> : i + 1}
              </span>
            );
          })}
        </div>
        <Chip tone={completedCount === TASKS.length && TASKS.length > 0 ? "green" : "plain"}>
          {completedCount} / {TASKS.length} done
        </Chip>
      </div>

      <ul className="mt-4 grid gap-3" data-flint-enter>
        {TASKS.map((task, index) => (
          <QuestCard
            key={task.id}
            task={task}
            reward={reward}
            character={FLINT_CAST[index % FLINT_CAST.length] ?? 'hero'}
            done={state.completedTasks.includes(task.id)}
            onComplete={() => completeTaskReward(task.id, reward)}
          />
        ))}
      </ul>
    </FlintShell>
  );
}

type Phase = "idle" | "checking" | "ready";

function QuestCard({
  task,
  reward,
  character,
  done,
  onComplete,
}: {
  task: GramTask;
  reward: number;
  character: keyof typeof FLINT_CHARACTERS;
  done: boolean;
  onComplete: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    if (phase !== "checking") return;
    const id = setTimeout(() => setPhase("ready"), 6000);
    return () => clearTimeout(id);
  }, [phase]);

  const onClick = () => {
    haptic("light");
    if (done) return;
    if (phase === "ready") {
      onComplete();
      haptic("heavy");
      return;
    }
    openTelegramLink(task.url);
    setPhase("checking");
  };

  const art = FLINT_CHARACTERS[character];

  return (
    <li className={`flint-card flint-quest ${done ? "opacity-70" : ""}`}>
      <img src={art.url} alt={art.alt} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-display text-base font-bold">{task.title}</p>
          {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.handle}</p>
        <div className="mt-2">
          <Chip tone="gold">
            <GramMark className="h-3 w-3 text-primary" />
            +{reward.toFixed(1)} {COIN_SYMBOL}
          </Chip>
        </div>
      </div>
      <Button
        type="button"
        onClick={onClick}
        disabled={done || phase === "checking" || reward <= 0}
        className={
          done
            ? "h-10 shrink-0 rounded-xl border border-success/30 bg-success/15 px-3.5 text-xs font-bold text-success shadow-none"
            : "h-10 shrink-0 rounded-xl bg-primary px-4 font-display text-xs font-bold text-primary-foreground shadow-none"
        }
        data-ready={phase === "ready" && !done}
      >
        {done ? <><Check className="h-3.5 w-3.5" /> Done</> : phase === "checking" ? <><Clock className="h-3.5 w-3.5 animate-pulse" /> Checking</> : phase === "ready" ? "Claim" : <>Open <ArrowUpRight className="h-3.5 w-3.5" /></>}
      </Button>
    </li>
  );
}
