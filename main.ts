/**
 * Splash Curling — TypeScript entry point for the make.fun submission.
 *
 * The playable game ships as a single self-contained `index.html`
 * (inline CSS/JS, canvas rendering, WebAudio-synthesised sound, no
 * network, no build step). This module is the typed, compilable
 * extraction of the game's core logic from that file: rink geometry,
 * stone physics (friction, spin curl, equal-mass elastic collisions),
 * AI shot selection, and end scoring. Constants and formulas match
 * `index.html` exactly, so behaviour is identical.
 *
 * Compile check: `tsc --noEmit --strict main.ts`
 */

export type Team = "red" | "blue";

export interface Vec {
  x: number;
  y: number;
}

export interface Stone extends Vec {
  vx: number;
  vy: number;
  team: Team;
  spin: number;
  moving: boolean;
  angle: number;
}

export interface Shot {
  angle: number; // radians, 0 = straight down-rink
  power: number; // 0..100
  spin: number; // -1..1, sign picks curl direction
}

export interface EndResult {
  winner: Team | null;
  points: number;
}

/** Rink geometry (canvas pixels), shared with index.html. */
export const RINK = {
  width: 1000,
  height: 560,
  house: { x: 815, y: 280 } as Vec, // the life ring
  stoneRadius: 17,
  start: { x: 120, y: 280 } as Vec,
  houseRadius: 128,
} as const;

/** Ice/water friction deceleration, px/s^2. */
export const FRICTION = 185;

/** Stones per team per end, and ends per match. */
export const STONES_PER_END = 4;
export const ENDS_PER_MATCH = 3;

export const clamp = (v: number, a: number, b: number): number =>
  Math.max(a, Math.min(b, v));

export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Launch speed for a power value: 0..100 -> 190..650 px/s. */
export const launchSpeed = (power: number): number => 190 + power * 4.6;

export function newStone(team: Team): Stone {
  return {
    x: RINK.start.x,
    y: RINK.start.y,
    vx: 0,
    vy: 0,
    team,
    spin: 0,
    moving: false,
    angle: Math.random() * Math.PI * 2,
  };
}

/** Put a stone in motion according to a shot. */
export function throwStone(team: Team, shot: Shot): Stone {
  const stone = newStone(team);
  const speed = launchSpeed(shot.power);
  stone.vx = Math.cos(shot.angle) * speed;
  stone.vy = Math.sin(shot.angle) * speed;
  stone.spin = shot.spin;
  stone.moving = true;
  return stone;
}

/**
 * Advance all stones by dt seconds. Returns true while any stone is
 * still moving. Spin curl bends the path perpendicular to travel,
 * stronger as the stone slows — like a real curling stone.
 * `onCollision` fires with impact strength for sound/particles.
 */
export function stepPhysics(
  stones: Stone[],
  dt: number,
  onCollision?: (a: Stone, b: Stone, impact: number) => void,
): boolean {
  let anyMoving = false;

  for (const s of stones) {
    if (!s.moving) continue;
    anyMoving = true;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 4) {
      s.moving = false;
      s.vx = 0;
      s.vy = 0;
      continue;
    }
    const bend = s.spin * 26 * (1 - speed / 700);
    const px = -s.vy / speed;
    const py = s.vx / speed;
    s.vx += px * bend * dt;
    s.vy += py * bend * dt;

    const nextSpeed = Math.max(0, speed - FRICTION * dt);
    s.vx *= nextSpeed / speed;
    s.vy *= nextSpeed / speed;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 2;
  }

  // Equal-mass elastic collisions between stones.
  const diameter = RINK.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= diameter) continue;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = (diameter - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const impact = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (impact > 0) {
        a.vx -= impact * nx;
        a.vy -= impact * ny;
        b.vx += impact * nx;
        b.vy += impact * ny;
        a.moving = true;
        b.moving = true;
        const spinA = a.spin;
        a.spin = b.spin * 0.4;
        b.spin = spinA * 0.4;
        onCollision?.(a, b, impact);
      }
    }
  }

  return anyMoving;
}

/**
 * Score a finished end: the team with the stone closest to the button
 * scores one point for every stone nearer the centre than the
 * opponent's best stone inside the house.
 */
export function scoreEnd(stones: Stone[]): EndResult {
  const inHouse = stones
    .filter((s) => dist(s, RINK.house) < RINK.houseRadius)
    .sort((a, b) => dist(a, RINK.house) - dist(b, RINK.house));

  if (inHouse.length === 0) return { winner: null, points: 0 };

  const winner = inHouse[0].team;
  let points = 0;
  for (const s of inHouse) {
    if (s.team !== winner) break;
    points++;
  }
  return { winner, points };
}

/**
 * CPU (whale) shot selection. Draws toward the house, but if the
 * player has a stone close to the button it attempts a takeout.
 * Power is derived from friction so the stone stops near the target,
 * with aim compensated for expected curl drift.
 */
export function aiShot(stones: Stone[], rng: () => number = Math.random): Shot {
  const threats = stones.filter(
    (s) => s.team === "red" && dist(s, RINK.house) < 150,
  );

  let tx = RINK.house.x + (rng() * 46 - 23);
  let ty = RINK.house.y + (rng() * 46 - 23);
  if (threats.length > 0) {
    const target = threats.sort(
      (a, b) => dist(a, RINK.house) - dist(b, RINK.house),
    )[0];
    tx = target.x;
    ty = target.y;
  }

  const dx = tx - RINK.start.x;
  const dy = ty - RINK.start.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.sqrt(2 * FRICTION * d) * 1.03;
  const power = clamp((speed - 190) / 4.6, 5, 100);
  const spin = (rng() < 0.5 ? -1 : 1) * (0.2 + rng() * 0.5);
  const drift = spin * 38;
  const angle = Math.atan2(dy, dx) - Math.atan2(drift, d) + (rng() * 0.012 - 0.006);

  return { angle, power, spin };
}

/** Simulate a shot's path for the dotted aim preview. */
export function previewPath(shot: Shot, steps = 220): Vec[] {
  const points: Vec[] = [];
  let x = RINK.start.x;
  let y = RINK.start.y;
  const speed0 = launchSpeed(shot.power);
  let vx = Math.cos(shot.angle) * speed0;
  let vy = Math.sin(shot.angle) * speed0;

  for (let i = 0; i < steps; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 8) break;
    const bend = shot.spin * 26 * (1 - speed / 700);
    vx += (-vy / speed) * (bend / 60);
    vy += (vx / speed) * (bend / 60);
    const nextSpeed = Math.max(0, speed - FRICTION / 60);
    vx *= nextSpeed / speed;
    vy *= nextSpeed / speed;
    x += vx / 60;
    y += vy / 60;
    points.push({ x, y });
  }
  return points;
}

/**
 * Match state machine skeleton mirroring index.html phases:
 * aim -> sliding -> (next turn | score end) -> match over.
 */
export type Phase = "aim" | "sliding" | "scoring" | "matchOver";

export interface MatchState {
  stones: Stone[];
  thrown: Record<Team, number>;
  score: Record<Team, number>;
  end: number;
  turn: Team;
  phase: Phase;
}

export function newMatch(): MatchState {
  return {
    stones: [],
    thrown: { red: 0, blue: 0 },
    score: { red: 0, blue: 0 },
    end: 1,
    turn: "red",
    phase: "aim",
  };
}

/** After stones stop: hand over the turn, or score the end. */
export function advanceTurn(state: MatchState): MatchState {
  const endDone =
    state.thrown.red >= STONES_PER_END && state.thrown.blue >= STONES_PER_END;

  if (!endDone) {
    state.turn = state.turn === "red" ? "blue" : "red";
    state.phase = "aim";
    return state;
  }

  const result = scoreEnd(state.stones);
  if (result.winner) state.score[result.winner] += result.points;

  if (state.end >= ENDS_PER_MATCH) {
    state.phase = "matchOver";
  } else {
    state.end++;
    state.stones = [];
    state.thrown = { red: 0, blue: 0 };
    state.turn = "red";
    state.phase = "aim";
  }
  return state;
}

export const GAME_INFO = {
  name: "Splash Curling",
  theme: "Cute water/pool curling: player duck vs CPU whale, life-ring house",
  controls: {
    aim: "Arrow keys (angle/power), A/D spin, Space throw",
    mouse: "Drag back from the stone and release",
    mute: "M key or on-screen button",
  },
  entry: "index.html",
} as const;
