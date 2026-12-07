import { GAME_DAILY_CAP, dayKey, type MiningState } from './mining';

/**
 * Video-style arcade games — FULL games, not demos.
 * Score is points; reward = points × rate FLNT, shared daily cap.
 * Every game has 3 lives, levels that raise speed / density, a start screen,
 * pause/resume, and a game-over screen (see engines.ts + VideoGame.tsx).
 * `how` is the control line shown on the start screen; `goal` is the win
 * condition shown next to it. Rewards stay server-verified: the engine is a
 * seeded fixed-step simulation, replayed on the server from the recorded
 * inputs — a client score alone never authorises a reward.
 */
export const VIDEO_GAMES = [
  { id: 'runner', name: 'Duck Subway', tag: 'Endless runner', rate: 0.002, maxPerSec: 20, how: 'Swipe or tap left / right to switch lanes', goal: 'Survive, collect coins, reach higher levels. 3 lives.' },
  { id: 'flappy', name: 'Flap Duck', tag: 'Fly the gaps', rate: 0.02, maxPerSec: 1.5, how: 'Tap to flap', goal: 'Fly through 5 pipes to level up. Narrower gaps every level. 3 lives.' },
  { id: 'snake', name: 'Neon Snake', tag: 'Eat and grow', rate: 0.01, maxPerSec: 2, how: 'Tap left / right side to turn', goal: 'Eat food to grow. Every 5th food is gold (+3). Faster every level. 3 lives.' },
  { id: 'breakout', name: 'Brick Smash', tag: 'Break every brick', rate: 0.004, maxPerSec: 8, how: 'Drag to move the paddle', goal: 'Clear all 40 bricks to finish a level and earn a life back. Catch falling power-ups to widen the paddle. 3 lives.' },
  { id: 'stack', name: 'Tower Stack', tag: 'Stack it high', rate: 0.01, maxPerSec: 2.5, how: 'Tap to drop the block', goal: 'Stack 10 blocks to level up. Perfect drops score extra. A missed drop costs a life. 3 lives.' },
  { id: 'shooter', name: 'Sky Blaster', tag: 'Space shooter', rate: 0.003, maxPerSec: 12, how: 'Drag to move · auto fire', goal: 'Shoot normal, fast and armoured foes. Armoured foes take 2 hits. 3 lives.' },
  { id: 'rain', name: 'Red Rain', tag: 'Dodge the drops', rate: 0.003, maxPerSec: 11, how: 'Drag to dodge', goal: 'Dodge the rain and collect gold gems. Faster every 15 seconds. 3 lives.' },
  { id: 'catch', name: 'Coin Catch', tag: 'Catch the FLNT', rate: 0.006, maxPerSec: 8, how: 'Drag the basket · avoid red bombs', goal: 'Catch coins, never bombs. A missed coin costs a life. Gold coins are worth 15. 3 lives.' },
  { id: 'whack', name: 'Whack a Duck', tag: 'Fast hands', rate: 0.006, maxPerSec: 6, how: 'Tap the ducks before they hide', goal: 'Whack 10 ducks to level up. Golden ducks are worth 15. A duck that escapes costs a life. 3 lives.' },
  { id: 'tiles', name: 'Black Tiles', tag: 'Rhythm taps', rate: 0.006, maxPerSec: 8, how: 'Tap the black tiles, never the white', goal: 'Tap every black tile in order. A missed or wrong tile costs a life. Faster every 20 tiles. 3 lives.' },
  { id: 'jumper', name: 'Sky Jump', tag: 'Climb forever', rate: 0.002, maxPerSec: 14, how: 'Drag left / right · bounce up', goal: 'Bounce up the platforms. Moving platforms from level 2, breakable ones from level 3. Falling costs a life. 3 lives.' },
  { id: 'pong', name: 'Solo Pong', tag: 'Keep it alive', rate: 0.015, maxPerSec: 2, how: 'Drag to keep the ball alive', goal: 'Return the ball 5 times to level up. The ball gets faster and the paddle narrower. 3 lives.' },
  { id: 'asteroid', name: 'Orbit Dodge', tag: 'Survive the belt', rate: 0.003, maxPerSec: 11, how: 'Drag to dodge', goal: 'Dodge the asteroid belt and collect gold gems. Faster every 15 seconds. 3 lives.' },
  { id: 'timing', name: 'Perfect Hit', tag: 'Tap on time', rate: 0.01, maxPerSec: 2.5, how: 'Tap when the marker is inside the gold zone', goal: 'Hit 5 times to level up. The zone shrinks every level. Dead-centre hits are perfect (+2). A wrong tap costs a life. 3 lives.' },
  { id: 'lanes', name: 'Night Racer', tag: 'Traffic racing', rate: 0.002, maxPerSec: 20, how: 'Swipe or tap left / right to switch lanes', goal: 'Weave through traffic, collect coins, reach higher levels. 3 lives.' },
] as const;
export type VideoGameId = (typeof VIDEO_GAMES)[number]['id'];
export const VIDEO_GAME_IDS = VIDEO_GAMES.map((g) => g.id) as unknown as [VideoGameId, ...VideoGameId[]];
export const videoGame = (id: string) => VIDEO_GAMES.find((g) => g.id === id);

/**
 * FLINT v2 ships 3 polished games only — quality over quantity. The other
 * 12 engines, their tests and the server replay/verification stay intact;
 * they are hidden from the UI only, so any of them can be re-listed later.
 */
export const FEATURED_GAMES = ['runner', 'flappy', 'snake'] as const;
export type FeaturedVideoGameId = (typeof FEATURED_GAMES)[number];
/** Character art shown on each featured game's start / game-over screen. */
export const FEATURED_GAME_CHARACTER: Record<FeaturedVideoGameId, 'hero' | 'penguin' | 'fox'> = {
  runner: 'hero',
  flappy: 'penguin',
  snake: 'fox',
};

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
