import { describe, expect, it } from 'vitest';
import { ENGINES } from '@/components/games/video/engines';
import { VIDEO_GAMES } from './video-games';
import { advanceVideo, VIDEO_TICKS } from './video-replay';
import { COIN_NAME, COIN_SYMBOL } from './mining';

/**
 * Full-game guarantees for the ANIME redesign: every arcade game starts
 * with 3 lives and level 1, survives its first hit, progresses in level,
 * and ends only when lives run out (or the 90-second session cap hits).
 * Replay verification is covered separately in video-replay.test.ts.
 */
describe('full arcade games', () => {
  it('gives every game 3 lives, level 1 and a clean start', () => {
    for (const game of VIDEO_GAMES) {
      const engine = ENGINES[game.id];
      expect(engine, game.id).toBeDefined();
      if (!engine) throw new Error(`Missing engine ${game.id}`);
      const state = engine.init(42);
      expect(state.lives, game.id).toBe(3);
      expect(state.level, game.id).toBe(1);
      expect(state.score, game.id).toBe(0);
      expect(state.over, game.id).toBe(false);
      expect(typeof engine.hint, game.id).toBe('string');
    }
  });

  it('does not end the run on the first hit — flappy loses a life and keeps flying', () => {
    const flappy = ENGINES['flappy'];
    if (!flappy) throw new Error('Missing engine flappy');
    const state = flappy.init(7);
    // No taps: the duck falls out of the field on the first life.
    let ticks = 0;
    while (state.lives === 3 && ticks < 600) { ticks++; advanceVideo('flappy', state, { px: null, taps: [], swipe: 0 }, ticks); }
    expect(state.lives).toBe(2);
    expect(state.over).toBe(false);
    expect(state['y']).toBeGreaterThan(0);
  });

  it('does not end the run on the first hit — snake loses a life and restarts in the middle', () => {
    const snake = ENGINES['snake'];
    if (!snake) throw new Error('Missing engine snake');
    const state = snake.init(7);
    let ticks = 0;
    while (state.lives === 3 && ticks < 600) { ticks++; advanceVideo('snake', state, { px: null, taps: [], swipe: 0 }, ticks); }
    expect(state.lives).toBe(2);
    expect(state.over).toBe(false);
  });

  it('ends the run after the third life is lost', () => {
    const flappy = ENGINES['flappy'];
    if (!flappy) throw new Error('Missing engine flappy');
    const state = flappy.init(7);
    let ticks = 0;
    while (!state.over && ticks < VIDEO_TICKS) { ticks++; advanceVideo('flappy', state, { px: null, taps: [], swipe: 0 }, ticks); }
    expect(state.over).toBe(true);
    expect(state.lives).toBe(0);
  });

  it('raises the level from play — flappy levels up at 5 pipes, runner at 15 seconds', () => {
    const flappyEngine = ENGINES['flappy'];
    const runnerEngine = ENGINES['runner'];
    if (!flappyEngine || !runnerEngine) throw new Error('Missing engine');
    const flappy = flappyEngine.init(99);
    flappy.score = 5;
    flappyEngine.step(flappy, 1 / 60, { px: null, taps: [], swipe: 0 });
    expect(flappy.level).toBe(2);
    const runner = runnerEngine.init(99);
    runner.t = 16;
    runnerEngine.step(runner, 1 / 60, { px: null, taps: [], swipe: 0 });
    expect(runner.level).toBe(2);
    expect(runner.score).toBeGreaterThanOrEqual(10); // level-up bonus is paid once
  });

  it('clears a breakout level, pays the bonus and earns a life back', () => {
    const breakout = ENGINES['breakout'];
    if (!breakout) throw new Error('Missing engine breakout');
    const state = breakout.init(5);
    state.lives = 2;
    for (const brick of state['bricks']) brick.on = false;
    // One step with the ball touching a brick is not needed: the level
    // clear is checked every step once all bricks are off.
    advanceVideo('breakout', state, { px: null, taps: [], swipe: 0 }, 1);
    expect(state.level).toBe(2);
    expect(state.score).toBeGreaterThanOrEqual(25);
    expect(state.lives).toBe(3);
    expect(state['bricks'].every((b: { on: boolean }) => b.on)).toBe(true);
  });

  it('keeps the coin as FLINT / FLNT, not the old currency', () => {
    expect(COIN_SYMBOL).toBe('FLNT');
    expect(COIN_NAME).toBe('FLINT');
  });
});
