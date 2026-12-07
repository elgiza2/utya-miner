import { describe, expect, it } from 'vitest';
import { ENGINES } from '@/components/games/video/engines';
import { VIDEO_GAMES } from './video-games';
import { VIDEO_TICKS, advanceVideo, replayVideo } from './video-replay';

describe('seeded video arcade replay', () => {
  for (const game of VIDEO_GAMES) {
    it(`recomputes ${game.id} results from seed and controls`, () => {
      const engine = ENGINES[game.id]; if (!engine) throw new Error('Missing engine');
      const state = engine.init(317);
      let ticks = 0;
      while (!state.over && ticks < VIDEO_TICKS) {
        ticks++;
        advanceVideo(game.id, state, { px: null, taps: [], swipe: 0 }, ticks);
      }
      expect(replayVideo(game.id, 317, [], ticks).score).toBe(Math.floor(state.score));
    });
  }
  it('rejects an unfinished score instead of crediting it', () => {
    expect(() => replayVideo('stack', 1, [], 30)).toThrow('Incomplete game');
  });
  it('rejects controls after the replay ended', () => {
    // Timing is a full game now: one wrong tap costs a life, not the run.
    // Three wrong taps, spaced past the 1.8s invulnerability window, end
    // it on the third — a control after that must still be rejected.
    expect(() => replayVideo('timing', 1, [1, 1, 0, 120, 1, 0, 240, 1, 0, 241, 1, 0], 241)).toThrow('Controls after game ended');
  });
  it('rejects out-of-field pointer values', () => {
    expect(() => replayVideo('runner', 1, [1, 0, 361], 30)).toThrow('Invalid replay controls');
  });
});
