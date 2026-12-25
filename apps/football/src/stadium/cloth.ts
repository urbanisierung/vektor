/**
 * Verlet cloth in fixed steps. Constraints hold the threads' lengths, a weak pull to where each point hangs at
 * rest stands for the tension of the whole, and the ball pushes points out of its way. Nothing allocates after
 * `createCloth`.
 */
export const STEP = 1 / 120;
const MOST_STEPS = 4;
export const BALL = 0.11;
const GRAVITY = 9.81;
/** Share of the speed kept per step. */
const KEPT = 0.975;
const ROUNDS = 4;
/** What the threads give beyond their length at rest. */
const EASE = 1.025;
/** Of a diagonal, against 1 of a thread. */
const SHEAR = 0.15;
/** Fastest a shot sends a point, m/s, and how far around the ball it takes points with it. */
const FASTEST = 9;
const SPREAD = 0.5;
/** Farther from the sheet than this the ball is not of its business. */
const REACH = 0.9;
/** A step that moves no point more than this is still. */
const STILL = 3e-4;
const STILL_STEPS = 40;

/** Pairs of points, the length between them and how hard it is held. */
export interface Links {
  ends: number[];
  rest: number[];
  stiff: number[];
}

/** Threads along columns and rows and weak diagonals of a sheet whose point (i, j) is particle `index[j * columns + i]`. */
export function gridLinks(
  columns: number,
  rows: number,
  index: Int32Array,
  home: Float32Array,
  into: Links = { ends: [], rest: [], stiff: [] },
): Links {
  const link = (a: number, b: number, stiff: number): void => {
    const [p, q] = [index[a]!, index[b]!];
    into.ends.push(p, q);
    const d = [0, 1, 2].map((c) => home[p * 3 + c]! - home[q * 3 + c]!);
    into.rest.push(Math.hypot(...d));
    into.stiff.push(stiff);
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const at = j * columns + i;
      if (i + 1 < columns) link(at, at + 1, 1);
      if (j + 1 < rows) link(at, at + columns, 1);
      if (i + 1 < columns && j + 1 < rows) {
        link(at, at + columns + 1, SHEAR);
        link(at + 1, at + columns, SHEAR);
      }
    }
  return into;
}

export interface ClothDesc {
  /** x, y, z per particle, as it was hung up. */
  home: Float32Array;
  /** Per particle, towards the outside of the goal. */
  normals: Float32Array;
  /** 1: it does not move. */
  pins: Uint8Array;
  links: Links;
  /** Pull towards rest, per second squared. */
  tether: number;
  /** The ground, if there is any. */
  floor?: number;
  /** Of the ball as the sheet feels it: more than `BALL` where the points stand wide apart. */
  contact?: number;
}

export interface Cloth {
  /** x, y, z per particle. */
  readonly points: Float32Array;
  readonly asleep: boolean;
  /** True if the points have moved. */
  step(dt: number): boolean;
  /** Where the ball is this frame and how fast it goes, or came: call it every frame it is near. */
  hit(x: number, y: number, z: number, vx: number, vy: number, vz: number): void;
  reset(): void;
}

export function createCloth({
  home,
  normals,
  pins,
  links,
  tether,
  floor = -Infinity,
  contact = BALL,
}: ClothDesc): Cloth {
  const count = pins.length;
  const points = new Float32Array(home);
  const before = new Float32Array(home);
  const rest = new Float32Array(home);
  const ends = Uint16Array.from(links.ends);
  const lengths = Float32Array.from(links.rest);
  const stiff = Float32Array.from(links.stiff);
  const ball = new Float32Array(3).fill(Infinity);
  // Near the ground the cloth lies on it instead of hanging: full weight from a metre up.
  const weight = Float32Array.from(pins, (_, i) => Math.min(1, home[i * 3 + 1]! - floor) ** 2);
  let ballSteps = 0;
  let owed = 0;
  let still = 0;
  let asleep = false;

  const collide = (): void => {
    const [bx, by, bz] = [ball[0]!, ball[1]!, ball[2]!];
    for (let i = 0; i < count; i++) {
      if (pins[i]) continue;
      const at = i * 3;
      const nx = normals[at]!;
      const ny = normals[at + 1]!;
      const nz = normals[at + 2]!;
      const dx = points[at]! - bx;
      const dy = points[at + 1]! - by;
      const dz = points[at + 2]! - bz;
      // Where the ball is against the sheet at rest: inside the goal it pushes outwards, else inwards.
      const out = (bx - rest[at]!) * nx + (by - rest[at + 1]!) * ny + (bz - rest[at + 2]!) * nz;
      if (Math.abs(out) > REACH) continue;
      const side = out > 0 ? -1 : 1;
      const along = (dx * nx + dy * ny + dz * nz) * side;
      const across = dx * dx + dy * dy + dz * dz - along * along;
      if (across >= contact * contact) continue;
      const need = Math.sqrt(contact * contact - across);
      if (along >= need || along < -REACH) continue;
      const push = (need - along) * side;
      points[at]! += nx * push;
      points[at + 1]! += ny * push;
      points[at + 2]! += nz * push;
    }
  };

  /** One step; returns the farthest a point went. */
  const advance = (damped: number, weigh: boolean): number => {
    let farthest = 0;
    const h2 = STEP * STEP;
    for (let i = 0; i < count; i++) {
      if (pins[i]) continue;
      for (let c = 0; c < 3; c++) {
        const at = i * 3 + c;
        const p = points[at]!;
        const pull = tether * (rest[at]! - p) - (weigh && c === 1 ? GRAVITY * weight[i]! : 0);
        points[at] = p + (p - before[at]!) * damped + pull * h2;
        before[at] = p;
      }
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (let k = 0; k < lengths.length; k++) {
        const a = ends[k * 2]! * 3;
        const b = ends[k * 2 + 1]! * 3;
        const dx = points[b]! - points[a]!;
        const dy = points[b + 1]! - points[a + 1]!;
        const dz = points[b + 2]! - points[a + 2]!;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        // Cord gives no push: slack threads are free.
        if (d <= lengths[k]! && stiff[k] === 1) continue;
        const wa = pins[a / 3] ? 0 : 1;
        const wb = pins[b / 3] ? 0 : 1;
        if (wa + wb === 0) continue;
        const f = ((d - lengths[k]!) / (d || 1)) * (stiff[k]! / (wa + wb));
        points[a]! += dx * f * wa;
        points[a + 1]! += dy * f * wa;
        points[a + 2]! += dz * f * wa;
        points[b]! -= dx * f * wb;
        points[b + 1]! -= dy * f * wb;
        points[b + 2]! -= dz * f * wb;
      }
      if (ballSteps > 0) collide();
    }
    for (let i = 0; i < count; i++) {
      const at = i * 3;
      if (points[at + 1]! < floor) {
        points[at + 1] = floor;
        before[at] = points[at]!;
        before[at + 2] = points[at + 2]!;
      }
      for (let c = 0; c < 3; c++) {
        farthest = Math.max(farthest, Math.abs(points[at + c]! - before[at + c]!));
      }
    }
    return farthest;
  };

  // Let it hang first: where it comes to lie is rest.
  for (let i = 0; i < 360; i++) advance(0.94, true);
  rest.set(points);
  before.set(points);
  // Weight and threads are in balance there: from now on only what is moved is pulled.
  for (let k = 0; k < lengths.length; k++) {
    const a = ends[k * 2]! * 3;
    const b = ends[k * 2 + 1]! * 3;
    lengths[k] =
      (stiff[k] === 1 ? EASE : 1) *
      Math.hypot(
        points[b]! - points[a]!,
        points[b + 1]! - points[a + 1]!,
        points[b + 2]! - points[a + 2]!,
      );
  }
  const hung = new Float32Array(points);

  const reset = (): void => {
    points.set(hung);
    before.set(hung);
    ball.fill(Infinity);
    ballSteps = 0;
    owed = 0;
    asleep = true;
  };
  return {
    points,
    get asleep() {
      return asleep;
    },
    step(dt) {
      if (asleep) return false;
      owed = Math.min(owed + dt, MOST_STEPS * STEP + 1e-9);
      let moved = false;
      for (; owed >= STEP - 1e-9; owed -= STEP) {
        const far = advance(KEPT, false);
        moved = true;
        if (ballSteps > 0) ballSteps--;
        still = far < STILL ? still + 1 : 0;
        if (still >= STILL_STEPS) {
          asleep = true;
          owed = 0;
          break;
        }
      }
      return moved;
    },
    hit(x, y, z, vx, vy, vz) {
      // A ball that lies still in a net that has come to rest changes nothing.
      const rests = Math.abs(x - ball[0]!) + Math.abs(y - ball[1]!) + Math.abs(z - ball[2]!) < 2e-3;
      if (asleep && rests) return;
      ball[0] = x;
      ball[1] = y;
      ball[2] = z;
      let touched = false;
      for (let i = 0; i < count; i++) {
        if (pins[i]) continue;
        const at = i * 3;
        const d = Math.hypot(points[at]! - x, points[at + 1]! - y, points[at + 2]! - z);
        if (d >= contact + SPREAD) continue;
        const nx = normals[at]!;
        const ny = normals[at + 1]!;
        const nz = normals[at + 2]!;
        const out = (x - rest[at]!) * nx + (y - rest[at + 1]!) * ny + (z - rest[at + 2]!) * nz;
        if (Math.abs(out) > REACH) continue;
        touched ||= d < contact + 0.05;
        const side = out > 0 ? -1 : 1;
        const towards = (vx * nx + vy * ny + vz * nz) * side;
        if (towards <= 1) continue;
        const near = 1 - Math.max(0, d - contact) / SPREAD;
        const wanted = Math.min(FASTEST, towards * 0.45) * near * near * side;
        const has =
          ((points[at]! - before[at]!) * nx +
            (points[at + 1]! - before[at + 1]!) * ny +
            (points[at + 2]! - before[at + 2]!) * nz) /
          STEP;
        if (has * side >= wanted * side) continue;
        const add = (wanted - has) * STEP;
        before[at]! -= nx * add;
        before[at + 1]! -= ny * add;
        before[at + 2]! -= nz * add;
        touched = true;
      }
      if (!touched) {
        // Still within reach of it: a ball that rests against the sheet must keep it out.
        for (let i = 0; i < count && !touched; i++) {
          const at = i * 3;
          touched =
            !pins[i] &&
            Math.hypot(points[at]! - x, points[at + 1]! - y, points[at + 2]! - z) < contact;
        }
      }
      if (!touched) return;
      ballSteps = MOST_STEPS;
      asleep = false;
      still = 0;
    },
    reset,
  };
}
