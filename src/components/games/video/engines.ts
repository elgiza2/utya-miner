/* Fifteen compact canvas games. Logical field is W×H; input is a pointer x and taps. */
export const W = 360, H = 540;
export const C = { red: '#e10600', cream: '#f3ecdc', ink: '#0b0b0b', gold: '#f5b700', blue: '#1636d9' };
export type Input = { px: number | null; taps: { x: number; y: number }[]; swipe: -1 | 0 | 1 };
export type S = Record<string, any> & { score: number; over: boolean; t: number };
export type Engine = { init: () => S; step: (s: S, dt: number, i: Input) => void; draw: (g: CanvasRenderingContext2D, s: S) => void; hint: string };
const R = Math.random, hit = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
const bg = (g: CanvasRenderingContext2D, c = C.ink) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const duck = (g: CanvasRenderingContext2D, x: number, y: number, r = 14, c = C.gold) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = C.red; g.fillRect(x + r * 0.6, y - 3, r * 0.7, 6); g.fillStyle = C.ink; g.fillRect(x + 2, y - r * 0.45, 4, 4); };
const box = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const follow = (cur: number, px: number | null, sp: number, dt: number) => px == null ? cur : cur + Math.max(-sp * dt, Math.min(sp * dt, px * W - cur));

const lanesGame = (car: boolean): Engine => ({
  hint: 'Swipe or tap left / right to switch lanes',
  init: () => ({ score: 0, over: false, t: 0, lane: 1, obs: [], spawn: 0, coins: [] }),
  step(s, dt, i) {
    for (const t of i.taps) s.lane = Math.max(0, Math.min(2, s.lane + (t.x < W / 2 ? -1 : 1)));
    if (i.swipe) s.lane = Math.max(0, Math.min(2, s.lane + i.swipe));
    const v = 260 + s.t * 6; s.spawn -= dt;
    if (s.spawn <= 0) { s.spawn = Math.max(0.45, 1.1 - s.t / 60); s.obs.push({ l: Math.floor(R() * 3), y: -60 }); if (R() < 0.6) s.coins.push({ l: Math.floor(R() * 3), y: -140 }); }
    for (const o of s.obs) o.y += v * dt; for (const c of s.coins) c.y += v * dt;
    const px = s.lane;
    if (s.obs.some((o: any) => o.l === px && o.y > H - 130 && o.y < H - 60)) s.over = true;
    s.coins = s.coins.filter((c: any) => { if (c.l === px && c.y > H - 130 && c.y < H - 60) { s.score += 10; return false; } return c.y < H; });
    s.obs = s.obs.filter((o: any) => o.y < H); s.score += dt * 6;
  },
  draw(g, s) {
    bg(g, car ? '#111' : C.red);
    for (let l = 1; l < 3; l++) { g.fillStyle = car ? '#333' : '#b00500'; for (let y = (s.t * 300) % 60 - 60; y < H; y += 60) g.fillRect(l * 120 - 2, y, 4, 30); }
    for (const c of s.coins) { g.fillStyle = C.gold; g.beginPath(); g.arc(c.l * 120 + 60, c.y, 10, 0, 7); g.fill(); }
    for (const o of s.obs) box(g, car ? C.red : C.ink, o.l * 120 + 22, o.y, 76, 54);
    const x = s.lane * 120 + 60; if (car) box(g, C.cream, x - 22, H - 120, 44, 64); else duck(g, x, H - 95, 18);
  },
});

const flappy: Engine = {
  hint: 'Tap to flap',
  init: () => ({ score: 0, over: false, t: 0, y: H / 2, v: 0, pipes: [], spawn: 0 }),
  step(s, dt, i) {
    if (i.taps.length) s.v = -330; s.v += 900 * dt; s.y += s.v * dt; s.spawn -= dt;
    if (s.spawn <= 0) { s.spawn = 1.6; s.pipes.push({ x: W, gap: 120 + R() * (H - 300), passed: false }); }
    for (const p of s.pipes) { p.x -= 150 * dt; if (!p.passed && p.x < 80) { p.passed = true; s.score++; } if (p.x < 100 && p.x > 30 && (s.y < p.gap || s.y > p.gap + 150)) s.over = true; }
    s.pipes = s.pipes.filter((p: any) => p.x > -60); if (s.y > H || s.y < 0) s.over = true;
  },
  draw(g, s) { bg(g, C.blue); for (const p of s.pipes) { box(g, C.cream, p.x, 0, 56, p.gap); box(g, C.cream, p.x, p.gap + 150, 56, H); } duck(g, 80, s.y, 15); },
};

const snake: Engine = {
  hint: 'Tap left / right side to turn',
  init: () => ({ score: 0, over: false, t: 0, body: [[9, 13]], dir: 0, acc: 0, food: [5, 5] }),
  step(s, dt, i) {
    for (const t of i.taps) s.dir = (s.dir + (t.x < W / 2 ? 3 : 1)) % 4;
    s.acc += dt; if (s.acc < 0.14) return; s.acc = 0;
    const [x, y] = s.body[0], d = [[0, -1], [1, 0], [0, 1], [-1, 0]][s.dir]!, n = [x + d[0]!, y + d[1]!];
    if (n[0]! < 0 || n[1]! < 0 || n[0]! >= 18 || n[1]! >= 27 || s.body.some((b: number[]) => b[0] === n[0] && b[1] === n[1])) { s.over = true; return; }
    s.body.unshift(n);
    if (n[0] === s.food[0] && n[1] === s.food[1]) { s.score++; s.food = [Math.floor(R() * 18), Math.floor(R() * 27)]; } else s.body.pop();
  },
  draw(g, s) { bg(g); box(g, C.gold, s.food[0] * 20 + 3, s.food[1] * 20 + 3, 14, 14); s.body.forEach((b: number[], k: number) => box(g, k ? C.red : C.cream, b[0]! * 20 + 1, b[1]! * 20 + 1, 18, 18)); },
};

const breakout: Engine = {
  hint: 'Drag to move the paddle',
  init: () => ({ score: 0, over: false, t: 0, px: W / 2, bx: W / 2, by: H - 80, vx: 160, vy: -260, bricks: Array.from({ length: 40 }, (_, k) => ({ x: (k % 8) * 44 + 4, y: Math.floor(k / 8) * 22 + 60, on: true })) }),
  step(s, dt, i) {
    s.px = follow(s.px, i.px, 900, dt); s.bx += s.vx * dt; s.by += s.vy * dt;
    if (s.bx < 6 || s.bx > W - 6) s.vx *= -1; if (s.by < 6) s.vy = Math.abs(s.vy);
    if (s.vy > 0 && s.by > H - 46 && s.by < H - 30 && Math.abs(s.bx - s.px) < 44) { s.vy = -Math.abs(s.vy) * 1.02; s.vx = (s.bx - s.px) * 6; }
    for (const b of s.bricks) if (b.on && hit(s.bx - 6, s.by - 6, 12, 12, b.x, b.y, 40, 18)) { b.on = false; s.vy *= -1; s.score += 5; break; }
    if (s.bricks.every((b: any) => !b.on)) s.bricks.forEach((b: any) => (b.on = true));
    if (s.by > H) s.over = true;
  },
  draw(g, s) { bg(g); for (const b of s.bricks) if (b.on) box(g, b.y < 100 ? C.red : C.cream, b.x, b.y, 40, 18); box(g, C.gold, s.px - 44, H - 40, 88, 10); g.fillStyle = C.cream; g.beginPath(); g.arc(s.bx, s.by, 7, 0, 7); g.fill(); },
};

const stack: Engine = {
  hint: 'Tap to drop the block',
  init: () => ({ score: 0, over: false, t: 0, blocks: [{ x: 80, w: 200 }], cur: { x: 0, w: 200, d: 1 } }),
  step(s, dt, i) {
    const c = s.cur; c.x += c.d * (160 + s.score * 12) * dt; if (c.x < 0 || c.x + c.w > W) c.d *= -1;
    if (i.taps.length) { const top = s.blocks[s.blocks.length - 1], l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w);
      if (r <= l) { s.over = true; return; } s.blocks.push({ x: l, w: r - l }); s.score++; s.cur = { x: 0, w: r - l, d: 1 }; }
  },
  draw(g, s) { bg(g, C.red); const off = Math.max(0, s.blocks.length - 14) * 30; s.blocks.forEach((b: any, k: number) => box(g, k % 2 ? C.cream : C.ink, b.x, H - 40 - k * 30 + off, b.w, 28)); box(g, C.gold, s.cur.x, H - 40 - s.blocks.length * 30 + off, s.cur.w, 28); },
};

const shooter: Engine = {
  hint: 'Drag to move · auto fire',
  init: () => ({ score: 0, over: false, t: 0, x: W / 2, shots: [], foes: [], cd: 0, spawn: 0 }),
  step(s, dt, i) {
    s.x = follow(s.x, i.px, 700, dt); s.cd -= dt; s.spawn -= dt;
    if (s.cd <= 0) { s.cd = 0.22; s.shots.push({ x: s.x, y: H - 70 }); }
    if (s.spawn <= 0) { s.spawn = Math.max(0.3, 0.9 - s.t / 80); s.foes.push({ x: 20 + R() * (W - 40), y: -20, v: 90 + R() * 80 + s.t * 2 }); }
    for (const b of s.shots) b.y -= 520 * dt; for (const f of s.foes) f.y += f.v * dt;
    for (const f of s.foes) for (const b of s.shots) if (!f.dead && Math.abs(f.x - b.x) < 18 && Math.abs(f.y - b.y) < 18) { f.dead = b.dead = true; s.score += 5; }
    if (s.foes.some((f: any) => !f.dead && (f.y > H - 40 || (Math.abs(f.x - s.x) < 24 && f.y > H - 90)))) s.over = true;
    s.shots = s.shots.filter((b: any) => !b.dead && b.y > 0); s.foes = s.foes.filter((f: any) => !f.dead);
  },
  draw(g, s) { bg(g); for (const b of s.shots) box(g, C.gold, b.x - 2, b.y, 4, 12); for (const f of s.foes) box(g, C.red, f.x - 14, f.y - 14, 28, 28); g.fillStyle = C.cream; g.beginPath(); g.moveTo(s.x, H - 90); g.lineTo(s.x - 20, H - 50); g.lineTo(s.x + 20, H - 50); g.fill(); },
};

const dodge = (space: boolean): Engine => ({
  hint: 'Drag to dodge',
  init: () => ({ score: 0, over: false, t: 0, x: W / 2, drops: [], spawn: 0 }),
  step(s, dt, i) {
    s.x = follow(s.x, i.px, 650, dt); s.spawn -= dt;
    if (s.spawn <= 0) { s.spawn = Math.max(0.12, 0.5 - s.t / 90); s.drops.push({ x: R() * W, y: -20, r: space ? 10 + R() * 18 : 8, v: 200 + R() * 120 + s.t * 4 }); }
    for (const d of s.drops) d.y += d.v * dt;
    if (s.drops.some((d: any) => Math.hypot(d.x - s.x, d.y - (H - 70)) < d.r + 14)) s.over = true;
    s.drops = s.drops.filter((d: any) => d.y < H + 30); s.score += dt * 8;
  },
  draw(g, s) { bg(g, space ? C.ink : C.cream); for (const d of s.drops) { g.fillStyle = space ? '#777' : C.red; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); } duck(g, s.x, H - 70, 14); },
});

const catcher: Engine = {
  hint: 'Drag the basket · avoid red bombs',
  init: () => ({ score: 0, over: false, t: 0, x: W / 2, items: [], spawn: 0, lives: 3 }),
  step(s, dt, i) {
    s.x = follow(s.x, i.px, 800, dt); s.spawn -= dt;
    if (s.spawn <= 0) { s.spawn = Math.max(0.3, 0.8 - s.t / 100); s.items.push({ x: 20 + R() * (W - 40), y: -10, bad: R() < 0.25, v: 180 + s.t * 3 }); }
    for (const it of s.items) it.y += it.v * dt;
    s.items = s.items.filter((it: any) => {
      if (it.y > H - 70 && it.y < H - 40 && Math.abs(it.x - s.x) < 44) { if (it.bad) s.over = true; else s.score += 5; return false; }
      if (it.y > H) { if (!it.bad && --s.lives <= 0) s.over = true; return false; } return true; });
  },
  draw(g, s) { bg(g, C.red); for (const it of s.items) { g.fillStyle = it.bad ? C.ink : C.gold; g.beginPath(); g.arc(it.x, it.y, 11, 0, 7); g.fill(); } box(g, C.cream, s.x - 44, H - 50, 88, 16); g.fillStyle = C.cream; g.font = '700 14px Inter'; g.fillText('♥'.repeat(Math.max(0, s.lives)), 12, 24); },
};

const whack: Engine = {
  hint: 'Tap the ducks before they hide',
  init: () => ({ score: 0, over: false, t: 0, up: -1, timer: 0, miss: 0 }),
  step(s, dt, i) {
    s.timer -= dt;
    for (const t of i.taps) { const k = Math.floor((t.y - 90) / 140) * 3 + Math.floor(t.x / 120); if (k === s.up) { s.score += 5; s.up = -1; s.timer = 0.15; } }
    if (s.timer <= 0) { if (s.up >= 0 && ++s.miss >= 3) s.over = true; s.up = s.up >= 0 || R() < 0.9 ? Math.floor(R() * 9) : -1; s.timer = Math.max(0.45, 1.1 - s.t / 60); }
  },
  draw(g, s) { bg(g, C.cream); for (let k = 0; k < 9; k++) { const x = (k % 3) * 120 + 60, y = Math.floor(k / 3) * 140 + 160; g.fillStyle = C.ink; g.beginPath(); g.ellipse(x, y + 30, 46, 16, 0, 0, 7); g.fill(); if (k === s.up) duck(g, x, y, 30); } g.fillStyle = C.red; g.font = '700 14px Inter'; g.fillText('MISSES ' + s.miss + '/3', 12, 24); },
};

const tiles: Engine = {
  hint: 'Tap the black tiles, never the white',
  init: () => ({ score: 0, over: false, t: 0, rows: Array.from({ length: 5 }, (_, k) => ({ y: -k * 135, c: Math.floor(R() * 4), done: false })) }),
  step(s, dt, i) {
    const v = 180 + s.t * 5;
    for (const r of s.rows) r.y += v * dt;
    for (const t of i.taps) { const r = s.rows.find((r: any) => t.y > r.y && t.y < r.y + 135); if (!r) continue; if (Math.floor(t.x / 90) === r.c && !r.done) { r.done = true; s.score++; } else if (!r.done) s.over = true; }
    for (const r of s.rows) if (r.y > H) { if (!r.done) s.over = true; r.y -= 5 * 135; r.c = Math.floor(R() * 4); r.done = false; }
  },
  draw(g, s) { bg(g, C.cream); for (const r of s.rows) box(g, r.done ? '#ccc' : C.ink, r.c * 90 + 1, r.y + 1, 88, 133); },
};

const jumper: Engine = {
  hint: 'Drag left / right · bounce up',
  init: () => ({ score: 0, over: false, t: 0, x: W / 2, y: H - 100, v: -500, plats: Array.from({ length: 8 }, (_, k) => ({ x: R() * (W - 70), y: H - 40 - k * 70 })) }),
  step(s, dt, i) {
    s.x = follow(s.x, i.px, 600, dt); s.v += 900 * dt; s.y += s.v * dt;
    if (s.v > 0) for (const p of s.plats) if (s.x > p.x - 10 && s.x < p.x + 80 && s.y > p.y - 14 && s.y < p.y + 4) s.v = -520;
    if (s.y < H / 2) { const d = H / 2 - s.y; s.y = H / 2; s.score += d / 10; for (const p of s.plats) { p.y += d; if (p.y > H) { p.y -= 8 * 70; p.x = R() * (W - 70); } } }
    if (s.y > H) s.over = true;
  },
  draw(g, s) { bg(g, C.blue); for (const p of s.plats) box(g, C.cream, p.x, p.y, 70, 10); duck(g, s.x, s.y - 14, 14); },
};

const pong: Engine = {
  hint: 'Drag to keep the ball alive',
  init: () => ({ score: 0, over: false, t: 0, px: W / 2, bx: W / 2, by: 100, vx: 150, vy: 220 }),
  step(s, dt, i) {
    s.px = follow(s.px, i.px, 900, dt); s.bx += s.vx * dt; s.by += s.vy * dt;
    if (s.bx < 8 || s.bx > W - 8) s.vx *= -1; if (s.by < 8) s.vy = Math.abs(s.vy);
    if (s.vy > 0 && s.by > H - 50 && s.by < H - 34 && Math.abs(s.bx - s.px) < 50) { s.vy = -Math.abs(s.vy) * 1.05; s.vx += (s.bx - s.px) * 3; s.score++; }
    if (s.by > H) s.over = true;
  },
  draw(g, s) { bg(g, C.red); box(g, C.cream, s.px - 50, H - 44, 100, 12); g.fillStyle = C.ink; g.beginPath(); g.arc(s.bx, s.by, 9, 0, 7); g.fill(); },
};

const timing: Engine = {
  hint: 'Tap when the marker is inside the gold zone',
  init: () => ({ score: 0, over: false, t: 0, a: 0, zone: 2, sp: 2.2 }),
  step(s, dt, i) {
    s.a = (s.a + s.sp * dt) % (Math.PI * 2);
    if (i.taps.length) { const d = Math.abs(((s.a - s.zone + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < 0.32) { s.score++; s.zone = R() * Math.PI * 2; s.sp *= 1.07; } else s.over = true; }
  },
  draw(g, s) { bg(g); const cx = W / 2, cy = H / 2; g.lineWidth = 18; g.strokeStyle = '#333'; g.beginPath(); g.arc(cx, cy, 120, 0, 7); g.stroke(); g.strokeStyle = C.gold; g.beginPath(); g.arc(cx, cy, 120, s.zone - 0.32, s.zone + 0.32); g.stroke(); g.fillStyle = C.red; g.beginPath(); g.arc(cx + Math.cos(s.a) * 120, cy + Math.sin(s.a) * 120, 14, 0, 7); g.fill(); g.fillStyle = C.cream; g.font = '400 64px Anton'; g.textAlign = 'center'; g.fillText(String(s.score), cx, cy + 22); g.textAlign = 'left'; },
};

export const ENGINES: Record<string, Engine> = {
  runner: lanesGame(false), flappy, snake, breakout, stack, shooter, rain: dodge(false), catch: catcher, whack, tiles, jumper, pong, asteroid: dodge(true), timing, lanes: lanesGame(true),
};
