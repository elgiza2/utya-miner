import { describe, expect, it } from 'vitest';
import { initialMiningState, GAME_DAILY_CAP } from './mining';
import { VIDEO_GAMES, creditVideoScore, plausibleScore } from './video-games';

describe('video games', () => {
  it('has 15 games', () => expect(VIDEO_GAMES).toHaveLength(15));
  it('rejects scores faster than humanly possible', () => {
    expect(plausibleScore('flappy', 10, 10_000)).toBe(true);
    expect(plausibleScore('flappy', 500, 10_000)).toBe(false);
  });
  it('caps rewards by the shared daily cap', () => {
    const now = Date.UTC(2026, 0, 1);
    const s = creditVideoScore(initialMiningState(now), 'runner', 100000, now);
    expect(s.coins).toBe(GAME_DAILY_CAP);
    expect(creditVideoScore(s, 'runner', 1000, now).coins).toBe(GAME_DAILY_CAP);
  });
});
