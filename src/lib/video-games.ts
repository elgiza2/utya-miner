import { GAME_DAILY_CAP, dayKey, type MiningState } from './mining';

/** Video-style arcade games. Score is points; reward = points × rate HPO, shared daily cap. */
export const VIDEO_GAMES = [
  { id: 'runner', name: 'Duck Subway', tag: 'Endless runner', rate: 0.002, maxPerSec: 12 },
  { id: 'flappy', name: 'Flap Duck', tag: 'Fly the gaps', rate: 0.02, maxPerSec: 1.5 },
  { id: 'snake', name: 'Neon Snake', tag: 'Eat and grow', rate: 0.01, maxPerSec: 2 },
  { id: 'breakout', name: 'Brick Smash', tag: 'Break every brick', rate: 0.004, maxPerSec: 8 },
  { id: 'stack', name: 'Tower Stack', tag: 'Stack it high', rate: 0.01, maxPerSec: 2.5 },
  { id: 'shooter', name: 'Sky Blaster', tag: 'Space shooter', rate: 0.003, maxPerSec: 10 },
  { id: 'rain', name: 'Red Rain', tag: 'Dodge the drops', rate: 0.003, maxPerSec: 11 },
  { id: 'catch', name: 'Coin Catch', tag: 'Catch the HPO', rate: 0.006, maxPerSec: 5 },
  { id: 'whack', name: 'Whack a Duck', tag: 'Fast hands', rate: 0.006, maxPerSec: 4 },
  { id: 'tiles', name: 'Black Tiles', tag: 'Rhythm taps', rate: 0.006, maxPerSec: 6 },
  { id: 'jumper', name: 'Sky Jump', tag: 'Climb forever', rate: 0.002, maxPerSec: 14 },
  { id: 'pong', name: 'Solo Pong', tag: 'Keep it alive', rate: 0.015, maxPerSec: 2 },
  { id: 'asteroid', name: 'Orbit Dodge', tag: 'Survive the belt', rate: 0.003, maxPerSec: 11 },
  { id: 'timing', name: 'Perfect Hit', tag: 'Tap on time', rate: 0.01, maxPerSec: 2.5 },
  { id: 'lanes', name: 'Night Racer', tag: 'Traffic racing', rate: 0.002, maxPerSec: 12 },
] as const;
export type VideoGameId = (typeof VIDEO_GAMES)[number]['id'];
export const VIDEO_GAME_IDS = VIDEO_GAMES.map((g) => g.id) as unknown as [VideoGameId, ...VideoGameId[]];
export const videoGame = (id: string) => VIDEO_GAMES.find((g) => g.id === id);

/** A score is plausible only if it could be reached in the real time the run lasted. */
export const plausibleScore = (id: VideoGameId, score: number, elapsedMs: number) => {
  const game = videoGame(id);
  return !!game && Number.isInteger(score) && score >= 0 && score <= Math.ceil((elapsedMs / 1000) * game.maxPerSec) + 5;
};

export const videoReward = (id: VideoGameId, score: number) =>
  score > 0 ? Math.floor(score * (videoGame(id)?.rate ?? 0) * 1e4) / 1e4 : 0;

export const creditVideoScore = (state: MiningState, id: VideoGameId, score: number, now = Date.now()): MiningState => {
  const today = dayKey(now);
  const earned = state.gamesDay === today ? state.gamesEarnedToday : 0;
  const reward = Math.min(videoReward(id, score), Math.max(0, GAME_DAILY_CAP - earned));
  return {
    ...state,
    coins: Math.round((state.coins + reward) * 1e4) / 1e4,
    gamesEarnedToday: Math.round((earned + reward) * 1e4) / 1e4,
    gamesDay: today,
  };
};
