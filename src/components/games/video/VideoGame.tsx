import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Loader2, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ENGINES, W, H, C, type S } from './engines';
import { VIDEO_TICKS, advanceVideo, tickInput, type VideoProof } from '@/lib/video-replay';
import { videoGame, type VideoGameId } from '@/lib/video-games';
import type { GameSession } from '@/lib/game-replay';

export function VideoGame({ game, onStart, onFinish, rewardAvailable }: {
  game: VideoGameId;
  onStart: () => Promise<GameSession>;
  onFinish: (score: number, proof: VideoProof) => Promise<void>;
  rewardAvailable: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), state = useRef<S | null>(null);
  const [session, setSession] = useState<GameSession | null>(null);
  const [over, setOver] = useState(false), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [points, setPoints] = useState(0), [best, setBest] = useState(0);
  const input = useRef<number[]>([]), pending = useRef<{ px: number | null; tap: { x: number; y: number } | null }>({ px: null, tap: null });
  const engine = ENGINES[game], title = videoGame(game)?.name ?? 'Arcade';
  useEffect(() => { const saved = Number(localStorage.getItem(`utya-video-best-${game}`) ?? 0); setBest(Number.isFinite(saved) ? saved : 0); }, [game]);
  useEffect(() => {
    const element = canvas.current, context = element?.getContext('2d'); if (!element || !context || !engine) return;
    const css = getComputedStyle(document.documentElement);
    C.red = css.getPropertyValue('--poster-red').trim(); C.cream = css.getPropertyValue('--poster-cream').trim(); C.ink = css.getPropertyValue('--poster-ink').trim(); C.gold = css.getPropertyValue('--poster-yellow').trim(); C.blue = css.getPropertyValue('--poster-blue').trim(); C.track = css.getPropertyValue('--game-track').trim(); C.muted = css.getPropertyValue('--muted-foreground').trim(); C.line = css.getPropertyValue('--border').trim(); C.pale = css.getPropertyValue('--secondary').trim();
    if (!session) { engine.draw(context, engine.init(4)); return; }
    const current = engine.init(session.seed); state.current = current;
    let frame = 0, last = performance.now(), acc = 0, tick = 0;
    const cursor = { index: 0, px: null as number | null };
    const loop = (time: number) => {
      if (document.visibilityState !== 'visible') { last = time; frame = requestAnimationFrame(loop); return; }
      acc += Math.min(0.05, (time - last) / 1000); last = time;
      while (acc >= 1 / 60 && !current.over) {
        tick++; acc -= 1 / 60;
        const controls = pending.current;
        if (controls.px !== null && controls.px !== cursor.px) { input.current.push(tick, 0, Math.round(controls.px * W)); }
        if (controls.tap) { input.current.push(tick, 1, controls.tap.y * (W + 1) + controls.tap.x); controls.tap = null; }
        advanceVideo(game, current, tickInput(input.current, cursor, tick), tick);
      }
      engine.draw(context, current);
      if (tick % 6 === 0) setPoints(Math.floor(current.score));
      if (!current.over) { frame = requestAnimationFrame(loop); return; }
      const score = Math.floor(current.score); setPoints(score); setOver(true);
      const savedBest = Number(localStorage.getItem(`utya-video-best-${game}`) ?? 0);
      const next = Math.max(Number.isFinite(savedBest) ? savedBest : 0, score); localStorage.setItem(`utya-video-best-${game}`, String(next)); setBest(next);
      setSaving(true);
      void onFinish(score, { runId: session.id, inputs: [...input.current], ticks: Math.min(tick, VIDEO_TICKS) }).catch(e => toast.error(e instanceof Error ? e.message : 'Could not save result')).finally(() => setSaving(false));
    };
    frame = requestAnimationFrame(loop); return () => cancelAnimationFrame(frame);
  }, [session, game]);
  const start = async () => {
    setBusy(true);
    try { const run = await onStart(); input.current = []; pending.current = { px: null, tap: null }; setPoints(0); setOver(false); setSession(run); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Could not start game'); }
    finally { setBusy(false); }
  };
  const pointer = (e: React.PointerEvent<HTMLCanvasElement>, tap: boolean) => {
    if (!session || over) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(W, Math.round((e.clientX - rect.left) / rect.width * W)));
    const y = Math.max(0, Math.min(H, Math.round((e.clientY - rect.top) / rect.height * H)));
    pending.current.px = x / W;
    if (tap) { e.currentTarget.setPointerCapture(e.pointerId); pending.current.tap = { x, y }; }
  };
  return <div className="video-game-wrap">
    <div className="mb-3 flex items-center justify-between border-y border-border py-3 text-xs"><span className="font-display text-2xl tabular-nums">{points} PTS</span><span className="flex items-center gap-1 text-muted-foreground"><Trophy className="size-3"/>Best {best}</span></div>
    <div className="video-game-stage">
      <canvas ref={canvas} width={W} height={H} className="video-game-canvas" aria-label={`${title} game`} onPointerDown={e => pointer(e, true)} onPointerMove={e => { if (e.buttons) pointer(e, false); }}/>
      {(!session || over) && <div className="video-game-overlay"><p className="editorial-kicker">{over ? 'Final score' : 'UTYA / ARCADE'}</p><h2>{over ? `${points} PTS` : title}</h2><Button onClick={() => void start()} disabled={busy || saving} size="lg">{busy || saving ? <Loader2 className="animate-spin"/> : over ? <RotateCcw/> : <Play/>}{saving ? 'Saving result…' : busy ? 'Preparing…' : rewardAvailable ? 'Watch ad & play' : over ? 'Play again · practice' : 'Play · practice'}</Button><p className="text-xs text-muted-foreground">{rewardAvailable ? 'HPO reward after verified play' : 'Practice · local scores only'}</p></div>}
    </div>
  </div>;
}
