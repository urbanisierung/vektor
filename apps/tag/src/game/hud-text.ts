/** What the HUD says and where it points. Pure, so that it can be tested. */
import type { Camera } from "@vektor/engine";
import { nameOf, type Sim, TICK_HZ } from "@vektor/shell";
import { Mode, Phase } from "@vektor/tag-wasm";
import { CueKind } from "@vektor/tag-wasm";

export const MODES = [
  { title: "Hot Potato", rule: "One is It. Least time as It wins." },
  { title: "Floor is Lava", rule: "The plaza burns. The tagged join the hunters." },
] as const;

/** A round or countdown clock: whole seconds, rounded up. */
export function clock(ticks: number): string {
  return minutes(Math.ceil(ticks / TICK_HZ));
}

/** A score: whole seconds, rounded down. */
export function duration(ticks: number): string {
  return minutes(Math.floor(ticks / TICK_HZ));
}

const minutes = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const urgent = (phase: number, ticks: number): boolean =>
  phase === Phase.playing && ticks <= 10 * TICK_HZ;

/** As It: less is better. Survived: more is better. Positive when `a` is ahead of `b`. */
const ahead = (mode: number, a: number, b: number): number => (mode === Mode.lava ? a - b : b - a);

/** 1 is first; equal scores share a place. */
export function rank(mode: number, scores: ArrayLike<number>, present: number, seat: number) {
  let place = 1;
  for (let i = 0; i < 8; i++) {
    if (present & (1 << i) && ahead(mode, scores[i]!, scores[seat]!) > 0) place++;
  }
  return place;
}

/** Fills `out` with the present seats, best first, and returns how many. Allocates nothing. */
export function standings(mode: number, scores: ArrayLike<number>, present: number, out: number[]) {
  let n = 0;
  for (let seat = 0; seat < 8; seat++) {
    if (!(present & (1 << seat))) continue;
    let i = n++;
    for (; i > 0 && ahead(mode, scores[seat]!, scores[out[i - 1]!]!) > 0; i--) out[i] = out[i - 1]!;
    out[i] = seat;
  }
  return n;
}

export function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 0 : n % 10;
  return `${n}${["th", "st", "nd", "rd"][tail] ?? "th"}`;
}

/** The name of a seat as others see it. */
export function seatName(sim: Pick<Sim, "names">, seat: number): string {
  return nameOf(sim, seat).trim() || `Runner ${seat + 1}`;
}

/** The line under the clock. `name` is for another seat. */
export function phaseLine(
  phase: number,
  mode: number,
  hunters: number,
  me: number,
  name: (seat: number) => string,
): string {
  if (phase === Phase.lobby) return "Waiting for players";
  if (phase === Phase.countdown) return MODES[mode]!.rule;
  if (phase === Phase.results) return "Round over";
  if (hunters & (1 << me)) return mode === Mode.lava ? "You hunt" : "You are It";
  let count = 0;
  let first = -1;
  for (let i = 0; i < 8; i++) {
    if (!(hunters & (1 << i))) continue;
    if (first < 0) first = i;
    count++;
  }
  if (count === 0) return "Run";
  return count === 1 ? `${name(first)} is It` : `${count} hunters`;
}

/** The feed line of a cue, null for cues that have none. `strength` of a tag is the tagger. */
export function feedLine(
  kind: number,
  seat: number,
  strength: number,
  me: number,
  name: (seat: number) => string,
): string | null {
  if (kind === CueKind.caught) return `${seat === me ? "You" : name(seat)} burned`;
  if (kind !== CueKind.tag) return null;
  const by = Math.round(strength);
  return `${by === me ? "You" : name(by)} tagged ${seat === me ? "you" : name(seat)}`;
}

export function winnersLine(winners: number, me: number, name: (seat: number) => string): string {
  const all: string[] = [];
  if (winners & (1 << me)) all.push("You");
  for (let i = 0; i < 8; i++) if (i !== me && winners & (1 << i)) all.push(name(i));
  if (all.length === 0) return "Round over";
  if (all.length === 1) return `${all[0]} ${all[0] === "You" ? "win" : "wins"}`;
  return `${all.slice(0, -1).join(", ")} and ${all.at(-1)} win`;
}

/** Height the stick and the buttons take from the bottom corners of a touch screen. */
const THUMBS = 194;

/** Where an arrow at (x, y) may stand without a thumb over it: its `y`. */
export const clearOfThumbs = (x: number, y: number, width: number, height: number): number =>
  x > width * 0.3 && x < width * 0.7 ? y : Math.min(y, height - THUMBS);

/** World points to screen pixels, clamped to the edges. Allocates nothing after creation. */
export function createProjector() {
  /** Eye, then the right, up and forward axes. */
  const b = new Float64Array(12);
  let width = 1;
  let height = 1;
  let focal = 1;
  const out = {
    x: 0,
    y: 0,
    off: false,
    /** Of an off-screen point: degrees clockwise from up, towards it. */
    angle: 0,
    view(camera: Pick<Camera, "position" | "target" | "roll" | "fov">, w: number, h: number): void {
      const { position: p, target: t } = camera;
      width = w;
      height = h;
      focal = h / 2 / Math.tan(camera.fov / 2);
      const fx = t[0]! - p[0]!;
      const fy = t[1]! - p[1]!;
      const fz = t[2]! - p[2]!;
      const f = Math.hypot(fx, fy, fz) || 1;
      const r = Math.hypot(fx, fz) || 1;
      b[0] = p[0]!;
      b[1] = p[1]!;
      b[2] = p[2]!;
      // right = forward x world up, up = right x forward
      b[3] = -fz / r;
      b[4] = 0;
      b[5] = fx / r;
      b[9] = fx / f;
      b[10] = fy / f;
      b[11] = fz / f;
      b[6] = b[4]! * b[11]! - b[5]! * b[10]!;
      b[7] = b[5]! * b[9]! - b[3]! * b[11]!;
      b[8] = b[3]! * b[10]! - b[4]! * b[9]!;
      const c = Math.cos(camera.roll);
      const s = Math.sin(camera.roll);
      for (let k = 0; k < 3; k++) {
        const across = b[3 + k]!;
        b[3 + k] = c * across + s * b[6 + k]!;
        b[6 + k] = c * b[6 + k]! - s * across;
      }
    },
    /** Sets `x`, `y`, `off` and `angle`; `margin` keeps clear of the edges. */
    point(x: number, y: number, z: number, margin: number): void {
      const dx = x - b[0]!;
      const dy = y - b[1]!;
      const dz = z - b[2]!;
      const right = dx * b[3]! + dy * b[4]! + dz * b[5]!;
      const up = dx * b[6]! + dy * b[7]! + dz * b[8]!;
      const depth = dx * b[9]! + dy * b[10]! + dz * b[11]!;
      const halfW = width / 2 - margin;
      const halfH = height / 2 - margin;
      let sx = (right / Math.max(depth, 0.1)) * focal;
      let sy = (-up / Math.max(depth, 0.1)) * focal;
      out.off = depth <= 0.1 || Math.abs(sx) > halfW || Math.abs(sy) > halfH;
      if (out.off) {
        // Behind: keep the side, and point down when dead astern.
        if (depth <= 0.1) {
          sx = right;
          sy = Math.abs(right) < 0.5 && Math.abs(up) < 0.5 ? 1 : -up;
        }
        const k = Math.min(halfW / Math.abs(sx || 1e-9), halfH / Math.abs(sy || 1e-9));
        sx *= k;
        sy *= k;
      }
      out.angle = Math.round((Math.atan2(sx, -sy) * 180) / Math.PI);
      out.x = Math.round(width / 2 + sx);
      out.y = Math.round(height / 2 + sy);
    },
  };
  return out;
}
