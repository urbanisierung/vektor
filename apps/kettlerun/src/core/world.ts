/**
 * The rules, 60 steps a second. Everything that changes lies in `state`, one array of numbers: copied, it is another
 * way on from here, which is how `solve.ts` finds out that a level can be finished.
 */
import type { Box, FoeKind, Level } from "./level";

export const DT = 1 / 60;
export const Button = { jump: 1, steam: 2 } as const;
/** Half the kettle's width, and its height. */
export const HALF = 0.42;
export const TALL = 1;

export const MOVE = {
  speed: 9,
  fullSpeed: 11.5,
  run: 52,
  stop: 70,
  iceRun: 20,
  iceStop: 11,
  air: 34,
  jump: 16.2,
  rise: 38,
  fall: 58,
  /** Going up with the button let go. */
  cut: 95,
  fastest: 25,
  coyote: 7,
  buffer: 8,
  puff: 14.2,
  dash: 21,
  dashTicks: 12,
  dashRest: 20,
  slam: 30,
  slide: 3.6,
  wallJump: 15.2,
  wallPush: 9.5,
  bounce: 14,
  highBounce: 23,
} as const;
/** Water: portions that fit in, those one starts with, and up to which dew fills it by itself. */
export const TANK = { most: 8, start: 3, dew: 2, perDrop: 0.25, hit: 2 } as const;
/** Ticks of boiling, once the tank is full. */
export const BOIL = 60 * 7;
const DEW = 0.45 / 60;
/** What the kettle steps over or slips up onto. */
const STEP = 0.35;

/** Places in `state`. */
export const S = {
  tick: 0,
  x: 1,
  y: 2,
  vx: 3,
  vy: 4,
  face: 5,
  /** What it stands on: 0 nothing, 1 what stays, 2 + i a mover, 100 + i a pad, 200 ice, 201 ice that falls to the right, 202 to the left. */
  on: 6,
  coyote: 7,
  buffer: 8,
  water: 9,
  /** Ticks left. */
  boil: 10,
  safe: 11,
  dash: 12,
  rest: 13,
  /** Has puffed, has burst since it stood. */
  puffed: 14,
  dashed: 15,
  slam: 16,
  /** -1, 1: slides down a wall on that side. */
  wall: 17,
  lock: 18,
  held: 19,
  /** Ticks until it is back at the candle. */
  gone: 20,
  candle: 21,
  taken: 22,
  /** Bits. */
  sugar: 23,
  falls: 24,
  /** Ticks since the goal, 0 before. */
  done: 25,
  rising: 26,
} as const;
const HEAD = 27;
/** Per foe. */
export const F = { x: 0, y: 1, way: 2, mood: 3, time: 4, from: 5, low: 6 } as const;
export const FOE = 7;
/** `mood` of every foe that is defeated. */
export const GONE = 9;
/** Half width, height, whether one can land on it. */
export const FOES: Readonly<Record<FoeKind, readonly [number, number, boolean]>> = {
  louse: [0.65, 0.75, true],
  bristle: [0.8, 0.8, false],
  wasp: [0.55, 0.7, true],
  spider: [0.6, 0.9, false],
  jackdaw: [0.75, 0.9, true],
  chameleon: [0.9, 1, true],
  mouse: [0.6, 0.65, true],
  pendulum: [0.8, 1.6, false],
  gull: [0.8, 0.9, true],
  /** Not while its claws are up. */
  crab: [0.8, 0.75, true],
  icicle: [0.35, 1.3, false],
  snowball: [0.65, 1.3, false],
  ember: [0.4, 0.7, false],
  signal: [0.4, 1.4, false],
};
/** Steam does nothing to these. */
const FIRM: ReadonlySet<FoeKind> = new Set(["pendulum", "signal"]);
/** `mood` of a foe that is not there for a while: an icicle that grows again, a snowball or signal before it comes. */
export const AWAY = 8;
/** Ticks: rests, warns, tongue out. */
export const TONGUE = [105, 32, 26] as const;
/** Ticks: shakes, is broken. */
export const ICICLE = [24, 170] as const;
const SIGNAL = { every: 300, speed: 11 } as const;
const CURL = 60 * 6;
const WALK: Readonly<Partial<Record<FoeKind, number>>> = {
  louse: 1.7,
  bristle: 1.1,
  mouse: 4.4,
  crab: 1.9,
};
/** Per pad: ticks stood on, how far it has gone down. */
const PAD = 2;
const PAD_HOLD = 50;
const PAD_BACK = 190;

export type EventKind =
  | "jump"
  | "puff"
  | "dash"
  | "slam"
  | "thud"
  | "land"
  | "walljump"
  | "drop"
  | "sugar"
  | "candle"
  | "boil"
  | "cool"
  | "hurt"
  | "gone"
  | "back"
  | "stomp"
  | "bounce"
  | "blown"
  | "crash"
  | "wheel"
  | "swoop"
  | "spring"
  | "tongue"
  | "shatter"
  | "goal";
export interface Event {
  kind: EventKind;
  x: number;
  y: number;
  /** Which one, or how strong. */
  n: number;
}
export interface Input {
  x: number;
  y: number;
  buttons: number;
}

const near = (a: number, b: number, most: number): number =>
  a < b ? Math.min(b, a + most) : Math.max(b, a - most);

export class World {
  state: Float64Array;
  readonly input: Input = { x: 0, y: 0, buttons: 0 };
  /** Null: nobody watches. */
  events: Event[] | null = [];
  readonly at: {
    readonly drops: number;
    readonly pots: number;
    readonly gates: number;
    readonly pads: number;
    readonly foes: number;
  };
  /** Drops by the unit of x in which they hang, for speed. */
  private readonly near: number[][] = [];

  constructor(readonly level: Level) {
    const drops = HEAD;
    const pots = drops + level.drops.length;
    const gates = pots + level.pots.length;
    const pads = gates + level.gates.length;
    const foes = pads + level.pads.length * PAD;
    this.at = { drops, pots, gates, pads, foes };
    this.state = new Float64Array(foes + level.foes.length * FOE);
    level.drops.forEach(([x], i) => {
      for (let c = Math.floor(x - 1); c <= Math.floor(x + 1); c++)
        (this.near[c - level.left + 8] ??= []).push(i);
    });
    const { state } = this;
    [state[S.x], state[S.y]] = [level.start[0], level.start[1]];
    state[S.face] = 1;
    state[S.water] = TANK.start;
    state[S.candle] = -1;
    this.wake();
  }

  /** Where a mover is, its left end. */
  moverX(i: number, tick: number): number {
    const m = this.level.movers[i]!;
    const a = ((tick * DT) / m.period + (m.turn ?? 0)) * Math.PI * 2;
    return m.x + m.dx * (m.turn === undefined ? 0.5 - 0.5 * Math.cos(a) : Math.cos(a));
  }
  /** Its height. */
  moverY(i: number, tick: number): number {
    const m = this.level.movers[i]!;
    const a = ((tick * DT) / m.period + (m.turn ?? 0)) * Math.PI * 2;
    return m.y + m.dy * (m.turn === undefined ? 0.5 - 0.5 * Math.cos(a) : Math.sin(a));
  }
  /** Whether a thorn hurts now. */
  bites(i: number, tick = this.state[S.tick]!): boolean {
    const { beat, lead = 0 } = this.level.thorns[i]!;
    return !beat || (tick * DT + lead) % (beat * 2) < beat;
  }
  /** How far a pad is down. */
  sunk(i: number): number {
    return this.state[this.at.pads + i * PAD + 1]!;
  }
  /** Where the kettle comes back. */
  get home(): readonly [number, number] {
    const c = this.state[S.candle]!;
    return c < 0 ? this.level.start : this.level.candles[c]!;
  }
  /** Whether the draft blows now. */
  blows(i: number, tick = this.state[S.tick]!): boolean {
    const { beat } = this.level.drafts[i]!;
    return beat === 0 || (tick * DT) % (beat * 2) < beat;
  }

  private tell(kind: EventKind, x: number, y: number, n = 0): void {
    this.events?.push({ kind, x, y, n });
  }

  /** Puts all foes in their places. */
  private wake(): void {
    const { state, at, level } = this;
    level.foes.forEach((foe, i) => {
      const o = at.foes + i * FOE;
      state.fill(0, o, o + FOE);
      state[o + F.x] = state[o + F.from] = foe.x;
      state[o + F.y] = foe.y;
      state[o + F.way] = 1;
    });
  }

  step(): void {
    const { state: s, level, input } = this;
    const tick = ++s[S.tick]!;
    this.pads();
    this.foes(tick);
    if (s[S.gone]! > 0) {
      s[S.gone]!--;
      if (s[S.gone] === 0) this.back();
      return;
    }
    if (s[S.done]! > 0) s[S.done]!++;
    const over = s[S.done]! > 0;
    const ax = over ? 0 : Math.abs(input.x) < 0.2 ? 0 : Math.max(-1, Math.min(1, input.x * 1.15));
    const buttons = over ? 0 : input.buttons;
    const pressed = buttons & ~s[S.held]!;
    const jumps = (buttons & Button.jump) !== 0;
    const down = !over && input.y < -0.6;
    // The kettle has to let go of "down" in between: `held` keeps it as a bit of its own.
    const dives = down && !(s[S.held]! & 4);
    s[S.held] = buttons | (down ? 4 : 0);

    const boiling = s[S.boil]! > 0;
    if (boiling) s[S.boil]!--;
    if (boiling && s[S.boil] === 0) {
      s[S.water] = TANK.most / 2;
      this.tell("cool", s[S.x]!, s[S.y]!);
    }
    if (s[S.safe]! > 0) s[S.safe]!--;
    if (s[S.rest]! > 0) s[S.rest]!--;
    if (s[S.lock]! > 0) s[S.lock]!--;
    if (s[S.coyote]! > 0) s[S.coyote]!--;
    s[S.buffer] = pressed & Button.jump ? MOVE.buffer : Math.max(0, s[S.buffer]! - 1);
    const dew = level.dew ?? TANK.dew;
    if (!boiling && s[S.water]! < dew) s[S.water] = Math.min(dew, s[S.water]! + DEW);

    // What it stands on takes it along.
    let on = s[S.on]!;
    if (on >= 2 && on < 100) {
      this.across(this.moverX(on - 2, tick) - this.moverX(on - 2, tick - 1));
      s[S.y]! += this.moverY(on - 2, tick) - this.moverY(on - 2, tick - 1);
    } else if (on >= 100 && on < 200) {
      const i = on - 100;
      s[S.y] = level.pads[i]!.y - this.sunk(i);
    }

    // Running.
    const top = boiling ? MOVE.fullSpeed : MOVE.speed;
    const grounded = on > 0;
    if (s[S.dash]! > 0) {
      s[S.dash]!--;
      s[S.vx] = s[S.face]! * MOVE.dash;
      s[S.vy] = 0;
      if (s[S.dash] === 0) s[S.vx] = s[S.face]! * top;
    } else if (s[S.lock] === 0 && !(s[S.slam]! > 0)) {
      const ice = on >= 200;
      const wanted = ax * top + (on === 201 ? 5 : on === 202 ? -5 : 0);
      const slows = ax === 0 || Math.sign(ax) !== Math.sign(s[S.vx]!);
      const rate = ice
        ? slows
          ? MOVE.iceStop
          : MOVE.iceRun
        : grounded
          ? slows
            ? MOVE.stop
            : MOVE.run
          : MOVE.air * (slows ? 1.25 : 1);
      s[S.vx] = near(s[S.vx]!, wanted, rate * DT);
      if (ax !== 0) s[S.face] = Math.sign(ax);
    }

    // Air that moves.
    let lifted = false;
    for (let i = 0; i < level.drafts.length; i++) {
      const d = level.drafts[i]!;
      if (!this.within(d) || !this.blows(i)) continue;
      if (d.up && s[S.dash] === 0 && s[S.slam] === 0) {
        lifted = true;
        s[S.vy] = Math.min(Math.max(s[S.vy]!, d.up), s[S.vy]! + 120 * DT);
        s[S.puffed] = s[S.dashed] = 0;
      }
      if (d.push && !grounded) s[S.vx]! += d.push * DT;
    }

    // Jumping.
    const wall = grounded ? 0 : this.walled(ax);
    s[S.wall] = wall && s[S.vy]! < 0 && ax !== 0 && s[S.slam] === 0 ? wall : 0;
    const steam = boiling || s[S.water]! >= 1;
    if (s[S.buffer]! > 0 && (grounded || s[S.coyote]! > 0)) {
      this.leave(MOVE.jump);
      this.tell("jump", s[S.x]!, s[S.y]!);
      on = 0;
    } else if (pressed & Button.jump && !grounded) {
      const side = this.beside();
      if (side !== 0) {
        this.leave(MOVE.wallJump);
        s[S.vx] = -side * MOVE.wallPush;
        s[S.face] = -side;
        s[S.lock] = 9;
        s[S.puffed] = s[S.dashed] = 0;
        this.tell("walljump", s[S.x]! + side * HALF, s[S.y]!, side);
      } else if (steam && s[S.puffed] === 0) {
        this.leave(MOVE.puff);
        s[S.puffed] = 1;
        if (!boiling) s[S.water]!--;
        this.tell("puff", s[S.x]!, s[S.y]!);
      }
    }
    if (pressed & Button.steam && s[S.rest] === 0 && s[S.dashed] === 0) {
      if (steam) {
        s[S.dash] = MOVE.dashTicks;
        s[S.rest] = MOVE.dashRest + MOVE.dashTicks;
        s[S.dashed] = grounded ? 0 : 1;
        s[S.slam] = 0;
        s[S.vy] = 0;
        if (!boiling) s[S.water]!--;
        this.tell("dash", s[S.x]!, s[S.y]!, s[S.face]!);
      } else this.tell("cool", s[S.x]!, s[S.y]!, 1);
    }
    if (dives && !grounded && s[S.slam] === 0 && s[S.dash] === 0) {
      s[S.slam] = 1;
      s[S.vx] = 0;
      s[S.vy] = 6;
      this.tell("slam", s[S.x]!, s[S.y]!);
    }

    // Falling.
    if (s[S.dash] === 0 && !lifted) {
      if (s[S.vy]! <= 0) s[S.rising] = 0;
      const soft = s[S.rising]! > 0 && jumps && s[S.vy]! > 0;
      s[S.vy]! -=
        (soft || s[S.rising] === 2 ? MOVE.rise : s[S.rising]! > 0 ? MOVE.cut : MOVE.fall) * DT;
      if (s[S.slam]! > 0 && ++s[S.slam]! > 9) s[S.vy] = -MOVE.slam;
      else if (s[S.wall] !== 0) s[S.vy] = Math.max(s[S.vy]!, -MOVE.slide);
      else s[S.vy] = Math.max(s[S.vy]!, -MOVE.fastest);
    }

    this.across(s[S.vx]! * DT);
    this.upright(s[S.vy]! * DT, tick);
    this.touch();
  }

  /** Off the ground, upwards. */
  private leave(speed: number): void {
    const { state: s } = this;
    s[S.vy] = speed;
    s[S.on] = s[S.coyote] = s[S.buffer] = s[S.slam] = s[S.dash] = s[S.wall] = 0;
    s[S.rising] = 1;
  }

  within(b: Box): boolean {
    const { state: s } = this;
    return (
      s[S.x]! + HALF > b.x &&
      s[S.x]! - HALF < b.x + b.w &&
      s[S.y]! + TALL > b.y &&
      s[S.y]! < b.y + b.h
    );
  }

  /** What stands in the way sideways, between two heights, at x. Calls `hit` for each until it says true. */
  private block(x: number, low: number, high: number): Box | null {
    const { level, state: s, at } = this;
    const [l, r] = [x - HALF, x + HALF];
    const is = (b: Box): boolean => r > b.x && l < b.x + b.w && high > b.y && low < b.y + b.h;
    for (const b of level.solids) if (is(b)) return b;
    for (let i = 0; i < level.gates.length; i++)
      if (s[at.gates + i] === 0 && is(level.gates[i]!)) return level.gates[i]!;
    for (let i = 0; i < level.pots.length; i++)
      if (s[at.pots + i] === 0 && is(level.pots[i]!)) return level.pots[i]!;
    for (const b of level.ramps) {
      // Only its high end and what lies under it stop anybody.
      if (r <= b.x || l >= b.x + b.w || high <= b.base) continue;
      const t = Math.max(0, Math.min(1, (x - b.x) / b.w));
      if (low + STEP < b.y0 + (b.y1 - b.y0) * t && low < Math.max(b.y0, b.y1))
        return { x: b.x, y: b.base, w: b.w, h: Math.max(b.y0, b.y1) - b.base };
    }
    return null;
  }

  private beside(): number {
    const { state: s } = this;
    const [x, y] = [s[S.x]!, s[S.y]!];
    if (this.block(x + 0.14, y + 0.4, y + 0.8)) return 1;
    return this.block(x - 0.14, y + 0.4, y + 0.8) ? -1 : 0;
  }
  private walled(ax: number): number {
    if (ax === 0) return 0;
    const side = Math.sign(ax);
    const { state: s } = this;
    return this.block(s[S.x]! + side * 0.06, s[S.y]! + 0.4, s[S.y]! + 0.8) ? side : 0;
  }

  private across(d: number): void {
    if (d === 0) return;
    const { state: s, level } = this;
    let x = s[S.x]! + d;
    const y = s[S.y]!;
    for (let i = 0; i < 3; i++) {
      const b = this.block(x, y + STEP, y + TALL);
      if (!b) break;
      if (s[S.dash]! > 0 || s[S.boil]! > 0) {
        const pot = level.pots.indexOf(b as never);
        if (pot >= 0) {
          this.smash(pot);
          continue;
        }
      }
      x = d > 0 ? Math.min(x, b.x - HALF) : Math.max(x, b.x + b.w + HALF);
      // A ramp met from under its slope has no side to stand at.
      if (Math.abs(x - s[S.x]!) > 0.8 || this.block(x, y + STEP, y + TALL)) x = s[S.x]!;
      if (s[S.dash]! > 0) s[S.dash] = 0;
      s[S.vx] = 0;
      break;
    }
    s[S.x] = Math.max(level.left + 1, Math.min(level.right - 1, x));
  }

  private smash(i: number): void {
    const { state: s, level, at } = this;
    const pot = level.pots[i]!;
    s[at.pots + i] = 1;
    if (pot.drops) this.fill(pot.drops);
    this.tell("crash", pot.x + pot.w / 2, pot.y + pot.h / 2, i);
  }

  private fill(drops: number): void {
    const { state: s } = this;
    s[S.taken]! += drops;
    if (s[S.boil]! > 0) return;
    s[S.water] = Math.min(TANK.most, s[S.water]! + drops * TANK.perDrop);
    if (s[S.water]! >= TANK.most) {
      s[S.boil] = BOIL;
      this.tell("boil", s[S.x]!, s[S.y]!);
    }
  }

  private upright(d: number, tick: number): void {
    const { state: s, level, at } = this;
    const [x, from] = [s[S.x]!, s[S.y]!];
    const before = s[S.on]!;
    let y = from + d;
    if (d > 0) {
      const b = this.block(x, y + TALL - 0.2, y + TALL);
      if (b && b.y >= from + TALL - 0.3) {
        // A corner is no ceiling: slip past it.
        const [l, r] = [b.x - HALF - x, b.x + b.w + HALF - x];
        const slip = Math.abs(l) < Math.abs(r) ? l : r;
        if (Math.abs(slip) < 0.3 && !this.block(x + slip * 1.01, y, y + TALL))
          s[S.x] = x + slip * 1.01;
        else {
          y = Math.min(y, b.y - TALL);
          s[S.vy] = 0;
        }
      }
      s[S.y] = y;
      s[S.on] = 0;
      return;
    }
    // The highest floor between where the feet were and where they are.
    const [l, r] = [x - HALF, x + HALF];
    let floor = -Infinity;
    let on = 0;
    const high = from + STEP;
    // Whoever stood on the ground stays on it down a slope.
    const low = before > 0 && s[S.vy]! <= 0 ? Math.min(y, from - 0.3) : y;
    const stand = (top: number, what: number): void => {
      if (top >= low && top > floor) {
        floor = top;
        on = what;
      }
    };
    const wide = (b: { x: number; w: number }): boolean => r > b.x && l < b.x + b.w;
    for (const b of level.solids)
      if (wide(b) && b.y + b.h <= high) stand(b.y + b.h, b.stuff === "ice" ? 200 : 1);
    for (let i = 0; i < level.pots.length; i++) {
      const b = level.pots[i]!;
      if (s[at.pots + i] !== 0 || !wide(b) || b.y + b.h > high || b.y + b.h < low) continue;
      if (s[S.slam]! > 1) {
        this.smash(i);
        s[S.vy] = MOVE.bounce * 0.6;
        s[S.slam] = 0;
        s[S.y] = from;
        return;
      }
      stand(b.y + b.h, 1);
    }
    for (const b of level.ramps)
      if (x >= b.x && x <= b.x + b.w) {
        const top = b.y0 + ((b.y1 - b.y0) * (x - b.x)) / b.w;
        if (top <= high + 0.05) stand(top, b.stuff !== "ice" ? 1 : b.y1 < b.y0 ? 201 : 202);
      }
    for (const b of level.ledges) if (wide(b) && b.y <= from + 0.06) stand(b.y, 1);
    for (let i = 0; i < level.movers.length; i++) {
      const b = level.movers[i]!;
      const mx = this.moverX(i, tick);
      if (r <= mx || l >= mx + b.w) continue;
      const top = this.moverY(i, tick);
      const was = this.moverY(i, tick - 1);
      if (Math.min(top, was) <= from + 0.12) stand(top, 2 + i);
    }
    for (let i = 0; i < level.pads.length; i++) {
      const b = level.pads[i]!;
      const top = b.y - this.sunk(i);
      if (s[at.pads + i * PAD]! < PAD_HOLD && wide(b) && top <= from + 0.12) stand(top, 100 + i);
    }
    for (const b of level.springs ?? [])
      if (wide(b) && b.y <= from + 0.06 && b.y >= low && b.y > floor) {
        s[S.y] = b.y;
        this.leave(b.up);
        s[S.rising] = 2;
        s[S.puffed] = s[S.dashed] = 0;
        this.tell("spring", x, b.y, level.springs!.indexOf(b));
        return;
      }
    if (on === 0) {
      s[S.y] = y;
      if (before > 0) s[S.coyote] = MOVE.coyote;
      s[S.on] = 0;
      return;
    }
    s[S.y] = floor;
    if (before === 0) {
      if (s[S.slam]! > 0) this.tell("thud", x, floor);
      else this.tell("land", x, floor, -s[S.vy]!);
    }
    s[S.on] = on;
    s[S.vy] = s[S.puffed] = s[S.dashed] = s[S.slam] = s[S.wall] = s[S.rising] = 0;
  }

  private pads(): void {
    const { state: s, level, at } = this;
    for (let i = 0; i < level.pads.length; i++) {
      const o = at.pads + i * PAD;
      const stood = s[S.on] === 100 + i;
      if (s[o]! < PAD_HOLD) {
        if (stood) {
          s[o]!++;
          s[o + 1] = 0.35 * (s[o]! / PAD_HOLD);
          if (s[o]! >= PAD_HOLD) s[S.on] = 0;
        } else {
          s[o] = Math.max(0, s[o]! - 0.5);
          s[o + 1] = 0.35 * (s[o]! / PAD_HOLD);
        }
      } else {
        const t = ++s[o]! - PAD_HOLD;
        s[o + 1] = t < PAD_BACK - 30 ? Math.min(4, 0.35 + t * 0.12) : (4 * (PAD_BACK - t)) / 30;
        if (t >= PAD_BACK) s[o] = s[o + 1] = 0;
      }
    }
  }

  private foes(tick: number): void {
    const { state: s, level, at } = this;
    for (let i = 0; i < level.foes.length; i++) {
      const foe = level.foes[i]!;
      const o = at.foes + i * FOE;
      const mood = s[o + F.mood]!;
      if (mood === GONE) continue;
      switch (foe.kind) {
        case "louse":
        case "bristle":
        case "mouse":
          if (mood === 1) {
            if (--s[o + F.time]! <= 0) s[o + F.mood] = 0;
            break;
          }
          s[o + F.x]! += WALK[foe.kind]! * s[o + F.way]! * DT;
          if (s[o + F.x]! > foe.x + foe.reach) s[o + F.way] = -1;
          if (s[o + F.x]! < foe.x) s[o + F.way] = 1;
          break;
        case "crab":
          s[o + F.mood] = (tick * DT + i * 0.7) % 3.4 < 1.5 ? 2 : 0;
          s[o + F.x]! += WALK.crab! * s[o + F.way]! * DT;
          if (s[o + F.x]! > foe.x + foe.reach) s[o + F.way] = -1;
          if (s[o + F.x]! < foe.x) s[o + F.way] = 1;
          break;
        case "ember":
        case "wasp": {
          const t = tick * DT * 1.5 + i;
          s[o + F.way] = Math.cos(t) >= 0 ? 1 : -1;
          s[o + F.x] = foe.x + foe.reach * Math.sin(t);
          s[o + F.y] = foe.y + 0.6 * Math.sin(t * 2);
          break;
        }
        case "spider":
          s[o + F.y] = foe.y - foe.reach * (0.5 - 0.5 * Math.cos(tick * DT * 1.7 + i * 1.3));
          break;
        case "jackdaw":
        case "gull":
          this.jackdaw(o, foe.y, foe.reach, i);
          break;
        case "chameleon":
          this.chameleon(o, foe.reach, i);
          break;
        case "pendulum": {
          const a = 1.05 * Math.sin(tick * DT * 1.9 + i * 0.9);
          s[o + F.x] = foe.x + foe.reach * Math.sin(a);
          s[o + F.y] = foe.y - foe.reach * Math.cos(a) - 0.8;
          s[o + F.way] = a;
          break;
        }
        case "icicle":
          this.icicle(o, foe.y, foe.reach);
          break;
        case "snowball":
          this.snowball(o, foe.x, foe.y, foe.reach);
          break;
        case "signal": {
          const t = (tick + i * 97) % SIGNAL.every;
          const x = foe.x + foe.reach - SIGNAL.speed * t * DT;
          s[o + F.x] = x;
          s[o + F.mood] = x < foe.x ? AWAY : 0;
          if (t === 0 && Math.abs(s[S.x]! - x) < 30) this.tell("swoop", x, foe.y, i);
        }
      }
    }
  }

  /** Sits, aims, and its tongue is out for a moment. `low`: how long the tongue is. */
  private chameleon(o: number, reach: number, i: number): void {
    const { state: s } = this;
    const t = ++s[o + F.time]!;
    const mood = s[o + F.mood]!;
    s[o + F.low] = mood === 2 ? reach * Math.sin((Math.PI * t) / TONGUE[2]) : 0;
    if (mood === 0) s[o + F.way] = s[S.x]! < s[o + F.x]! ? -1 : 1;
    if (t < TONGUE[mood]!) return;
    s[o + F.time] = s[o + F.low] = 0;
    s[o + F.mood] = (mood + 1) % 3;
    if (mood === 1) this.tell("tongue", s[o + F.x]!, s[o + F.y]!, i);
  }

  /** Hangs, trembles when one is below, falls, breaks, grows again. */
  private icicle(o: number, tip: number, reach: number): void {
    const { state: s } = this;
    const mood = s[o + F.mood]!;
    if (mood === 0) {
      const under = s[S.y]! < tip && s[S.y]! > tip - reach - 1;
      // Somebody who runs is met by it.
      if (under && Math.abs(s[S.x]! + s[S.vx]! * 0.45 - s[o + F.x]!) < 1.4) s[o + F.mood] = 1;
      s[o + F.time] = 0;
      return;
    }
    const t = ++s[o + F.time]!;
    if (mood === 1) {
      if (t < ICICLE[0]) return;
      s[o + F.mood] = 2;
      s[o + F.time] = 0;
    } else if (mood === 2) {
      s[o + F.y] = Math.max(tip - reach, tip - 0.5 * 46 * (t * DT) ** 2);
      if (s[o + F.y]! > tip - reach) return;
      this.tell("shatter", s[o + F.x]!, s[o + F.y]!);
      s[o + F.mood] = AWAY;
      s[o + F.time] = 0;
    } else if (t >= ICICLE[1]) {
      s[o + F.mood] = s[o + F.time] = 0;
      s[o + F.y] = tip;
    }
  }

  /** Rolls over the ground and starts again. */
  private snowball(o: number, from: number, y: number, reach: number): void {
    const { state: s } = this;
    if (s[o + F.mood] === AWAY) {
      if (--s[o + F.time]! > 0) return;
      s[o + F.mood] = 0;
      s[o + F.x] = from;
      s[o + F.y] = y;
      return;
    }
    const way = Math.sign(reach);
    s[o + F.way] = way;
    s[o + F.x]! += way * 5.4 * DT;
    const at = s[o + F.x]!;
    let floor = -Infinity;
    for (const b of this.level.solids)
      if (at > b.x && at < b.x + b.w && b.y + b.h < s[o + F.y]! + 0.6)
        floor = Math.max(floor, b.y + b.h);
    for (const b of this.level.ramps)
      if (at > b.x && at < b.x + b.w) {
        const top = b.y0 + ((b.y1 - b.y0) * (at - b.x)) / b.w;
        if (top < s[o + F.y]! + 0.6) floor = Math.max(floor, top);
      }
    s[o + F.y] = Math.max(floor, s[o + F.y]! - 14 * DT);
    if ((at - from - reach) * way < 0) return;
    this.tell("shatter", at, s[o + F.y]!);
    s[o + F.mood] = AWAY;
    s[o + F.time] = 70;
  }

  /** Sits, sees the kettle, takes heart, swoops across in a bow, sits down on the other side. */
  private jackdaw(o: number, perch: number, reach: number, i: number): void {
    const { state: s } = this;
    const mood = s[o + F.mood]!;
    const t = ++s[o + F.time]!;
    if (mood === 0) {
      s[o + F.way] = s[S.x]! < s[o + F.x]! ? -1 : 1;
      const goes = (s[o + F.from]! >= s[o + F.x]! - 0.1 ? -1 : 1) as number;
      const ahead = (s[S.x]! - s[o + F.x]!) * goes;
      if (t > 80 && ahead > -1 && ahead < 11 && s[S.gone] === 0) {
        s[o + F.mood] = 1;
        s[o + F.time] = 0;
        s[o + F.way] = goes;
        s[o + F.low] = Math.max(1.5, Math.min(9, perch - s[S.y]! - 0.2));
        this.tell("swoop", s[o + F.x]!, s[o + F.y]!, i);
      }
    } else if (mood === 1) {
      if (t >= 30) {
        s[o + F.mood] = 2;
        s[o + F.time] = 0;
      }
    } else {
      const k = t / 105;
      const start = s[o + F.way]! < 0 ? s[o + F.from]! : s[o + F.from]! - reach;
      s[o + F.x] = start + s[o + F.way]! * reach * k;
      s[o + F.y] = perch - s[o + F.low]! * 4 * k * (1 - k);
      if (k >= 1) {
        s[o + F.mood] = s[o + F.time] = 0;
        s[o + F.y] = perch;
      }
    }
  }

  private touch(): void {
    const { state: s, level, at } = this;
    const [x, y] = [s[S.x]!, s[S.y]!];
    const middle = y + 0.55;
    if (y < level.bottom) {
      s[S.falls]!++;
      s[S.gone] = 40;
      this.tell("gone", x, y);
      return;
    }
    const close = this.near[Math.floor(x) - level.left + 8];
    if (close)
      for (const i of close) {
        if (s[at.drops + i] !== 0) continue;
        const [dx, dy] = level.drops[i]!;
        if (Math.abs(dx - x) > 0.85 || Math.abs(dy - middle) > 0.95) continue;
        s[at.drops + i] = 1;
        this.fill(1);
        this.tell("drop", dx, dy, i);
      }
    for (let i = 0; i < 3; i++) {
      if (s[S.sugar]! & (1 << i)) continue;
      const [dx, dy] = level.sugar[i]!;
      if (Math.abs(dx - x) > 0.95 || Math.abs(dy - middle) > 1.05) continue;
      s[S.sugar]! |= 1 << i;
      this.tell("sugar", dx, dy, i);
    }
    for (let i = s[S.candle]! + 1; i < level.candles.length; i++) {
      const [dx, dy] = level.candles[i]!;
      if (Math.abs(dx - x) > 1 || y < dy - 0.5 || y > dy + 4) continue;
      s[S.candle] = i;
      s[S.water] = Math.max(s[S.water]!, TANK.start);
      this.tell("candle", dx, dy, i);
    }
    const sharp = s[S.dash]! > 0 || s[S.boil]! > 0;
    for (let i = 0; i < level.gates.length; i++) {
      if (s[at.gates + i] !== 0 || !sharp) continue;
      const g = level.gates[i]!;
      if (Math.abs(g.wx - x) > 1.6 || Math.abs(g.wy - middle) > 1.4) continue;
      s[at.gates + i] = tickOf(s);
      this.tell("wheel", g.wx, g.wy, i);
    }
    for (let i = 0; i < level.thorns.length; i++) {
      const t = level.thorns[i]!;
      if (!this.bites(i)) continue;
      if (this.within({ x: t.x + 0.25, y: t.y, w: t.w - 0.5, h: t.h - 0.15 }))
        this.hurt(s[S.vx]! > 0 ? -1 : 1);
    }
    for (let i = 0; i < level.foes.length; i++) {
      const o = at.foes + i * FOE;
      if (Math.abs(s[o + F.x]! - x) < 2 + s[o + F.low]! && s[o + F.mood]! < AWAY) this.meet(i, o);
    }
    const [gx, gy] = level.goal;
    if (s[S.done] === 0 && Math.abs(gx - x) < 1.1 && s[S.on]! > 0 && Math.abs(gy - y) < 0.4) {
      s[S.done] = 1;
      this.tell("goal", gx, gy);
    }
  }

  private meet(i: number, o: number): void {
    const { state: s, level } = this;
    const { kind } = level.foes[i]!;
    const [half, tall, soft] = FOES[kind];
    const [x, y, fx, fy] = [s[S.x]!, s[S.y]!, s[o + F.x]!, s[o + F.y]!];
    if (Math.abs(fx - x) > half + HALF || y > fy + tall || y + TALL < fy) {
      const out = kind === "chameleon" ? (x - fx) * s[o + F.way]! : 0;
      if (out > 0 && out < half + s[o + F.low]! && y < fy + 0.85 && y + TALL > fy + 0.5)
        this.hurt(x < fx ? -1 : 1);
      return;
    }
    if (!FIRM.has(kind) && (s[S.dash]! > 0 || s[S.boil]! > 0)) {
      s[o + F.mood] = GONE;
      s[o + F.time] = tickOf(s);
      this.tell("blown", fx, fy, i);
      return;
    }
    const above = s[S.vy]! < 0 && y > fy + tall * 0.3;
    if (above && soft && !(kind === "crab" && s[o + F.mood] === 2)) {
      const curled = kind === "louse" && s[o + F.mood] === 1;
      const slams = s[S.slam]! > 0;
      this.leave(curled ? MOVE.highBounce : MOVE.bounce);
      // Holding makes it high; the ball throws whoever does nothing, too.
      if (curled) s[S.rising] = 2;
      s[S.y] = fy + tall;
      s[S.puffed] = s[S.dashed] = 0;
      if (kind === "louse" && !slams) {
        s[o + F.mood] = 1;
        s[o + F.time] = CURL;
      } else {
        s[o + F.mood] = GONE;
        s[o + F.time] = tickOf(s);
      }
      this.tell(curled ? "bounce" : "stomp", fx, fy, i);
      return;
    }
    if (kind === "louse" && s[o + F.mood] === 1) return;
    // A gull sits behind the way.
    if (kind === "gull" && s[o + F.mood] === 0) return;
    this.hurt(x < fx ? -1 : 1);
  }

  private hurt(way: number): void {
    const { state: s } = this;
    if (s[S.safe]! > 0 || s[S.boil]! > 0 || s[S.done]! > 0) return;
    if (s[S.water]! < 1) {
      s[S.falls]!++;
      s[S.gone] = 55;
      this.tell("gone", s[S.x]!, s[S.y]!, 1);
      return;
    }
    const lost = Math.min(TANK.hit, s[S.water]!);
    s[S.water]! -= lost;
    this.leave(9);
    s[S.vx] = way * 7;
    s[S.lock] = 14;
    s[S.safe] = 80;
    this.tell("hurt", s[S.x]!, s[S.y]!, lost);
  }

  private back(): void {
    const { state: s } = this;
    const [x, y] = this.home;
    s.fill(0, S.vx, S.water);
    s.fill(0, S.boil, S.candle);
    [s[S.x], s[S.y], s[S.face]] = [x, y, 1];
    s[S.rising] = 0;
    s[S.safe] = 60;
    s[S.water] = Math.max(s[S.water]!, TANK.start);
    this.wake();
    this.tell("back", x, y);
  }
}
/** Never 0: that means "not yet". */
const tickOf = (s: Float64Array): number => s[S.tick]! || 1;
