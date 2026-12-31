/** What a toll looks like: a ring that closes on the bell, whole when it can be stilled, broken when it cannot. */
import { addLight, type Engine, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Foe } from "../core/foe";
import type { World } from "../core/world";
import { type Kit, Model, Pool } from "./kit";
import { clamp } from "./moves";
import { bell, TAU } from "./shapes";

const { sin, cos, max, min, hypot, atan2, sqrt } = Math;
const circle = (
  m: Model,
  stuff: ReturnType<Kit["glow"]>,
  r: number,
  thick: number,
  broken: number,
  flat: boolean,
): void => {
  // prettier-ignore
  const parts = broken || 1;
  const n = Math.ceil(72 / parts);
  for (let k = 0; k < parts; k++) {
    const [from, to] = [(k / parts) * TAU, ((k + (broken ? 0.55 : 1)) / parts) * TAU];
    m.round(stuff).pipe(
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const t = from + ((to - from) * i) / n;
        return flat ? [sin(t) * r, 0, cos(t) * r] : [sin(t) * r, cos(t) * r, 0];
      }),
      thick,
      5,
    );
  }
};
/** Seconds that a ring is seen closing. */
const SEEN = 46;

export interface Signs {
  /** `eye`: rings face it. */
  update(w: World, alpha: number, dt: number, time: number, eye: ArrayLike<number>): void;
  /** The ring of one foe, at its bell. */
  toll(f: Foe, at: ArrayLike<number>, size: number): void;
  /** A ring that bursts outwards: something was stilled (0), hushed (1), or a tone sounds (2). */
  burst(kind: 0 | 1 | 2, x: number, y: number, z: number, r: number): void;
}
const make = (run: (m: Model) => void): Model => {
  const m = new Model();
  run(m);
  return m;
};
export function createSigns(engine: Engine, kit: Kit): Signs {
  const gold = kit.glow(0xffb648, 7);
  const cold = kit.glow(0xa48cff, 7);
  const white = kit.glow(0xfff0c8, 11);
  const pool = (count: number, run: (m: Model) => void): Pool =>
    new Pool(kit, make(run), count, false);
  // Rings in three widths, or one as wide as a barrel would be as thick as an arm.
  const whole = [0.05, 0.03, 0.018].map((t) => pool(8, (m) => circle(m, gold, 1, t, 0, false)));
  const cracked = [0.055, 0.034, 0.021].map((t) => pool(8, (m) => circle(m, cold, 1, t, 7, false)));
  const near = pool(8, (m) => circle(m, white, 1, 0.075, 0, false));
  const glow = pool(12, (m) => m.round(gold).lathe([[-0.5, 0], [-0.46, 0.19], [-0.35, 0.35], [-0.19, 0.46], [0, 0.5], [0.19, 0.46], [0.35, 0.35], [0.46, 0.19], [0.5, 0]], 24, [0, 0, 0], "y")); // prettier-ignore
  const chill = pool(12, (m) => m.round(cold).lathe([[-0.5, 0], [-0.46, 0.19], [-0.35, 0.35], [-0.19, 0.46], [0, 0.5], [0.19, 0.46], [0.35, 0.35], [0.46, 0.19], [0.5, 0]], 24, [0, 0, 0], "y")); // prettier-ignore
  const wave = [0.09, 0.04, 0.016].map((t) => pool(8, (m) => circle(m, cold, 1, t, 9, true)));
  const calm = [0.05, 0.022].map((t) => pool(10, (m) => circle(m, gold, 1, t, 0, true)));
  const shot = pool(16, (m) => {
    circle(m, gold, 0.34, 0.035, 0, false);
    circle(m, gold, 0.2, 0.025, 0, false);
    bell(m.round(white), [0, -0.12, 0], 0.22, 10);
  });
  const home = pool(16, (m) => {
    circle(m, white, 0.42, 0.05, 0, false);
    bell(m.round(white), [0, -0.12, 0], 0.26, 10);
  });
  const outline = pool(30, (m) => circle(m, cold, 1, 0.022, 14, true));
  const veil = kit.material({
    baseColor: [0.05, 0.03, 0.12],
    roughness: 1,
    emissive: [0.55, 0.36, 1.5],
    opacity: 0.42,
  });
  const fill = pool(30, (m) => m.flat(veil).face(Array.from({ length: 40 }, (_, i): V3 => [sin((i / 40) * TAU), 0, cos((i / 40) * TAU)]), [0, 1, 0])); // prettier-ignore
  const lane = pool(20, (m) =>
    m.flat(veil).face(
      [
        [-1, 0, -1],
        [-1, 0, 1],
        [1, 0, 1],
        [1, 0, -1],
      ],
      [0, 1, 0],
    ),
  );
  const edge = pool(80, (m) => {
    for (let i = 0; i < 16; i++)
      m.flat(cold).box([0, 0, ((i + 0.5) / 16) * 2 - 1], [1, 1, 0.036], 0.01);
  });
  const all = [
    ...whole,
    ...cracked,
    near,
    glow,
    chill,
    ...wave,
    ...calm,
    shot,
    home,
    outline,
    fill,
    lane,
    edge,
  ];

  interface Burst { kind: number; x: number; y: number; z: number; r: number; t: number } // prettier-ignore
  const bursts: Burst[] = Array.from({ length: 10 }, () => ({
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    r: 0,
    t: 9,
  }));
  let nextBurst = 0;
  // Three real lamps that go where the next tolls are.
  const lamps = [0, 1, 2].map(() => addLight(engine.lights, { kind: LightKind.point, position: [0, -50, 0], direction: [0, 1, 0], color: [0, 0, 0], range: 9 }) * LIGHT_FLOATS); // prettier-ignore
  const wants: { x: number; y: number; z: number; k: number; cold: boolean }[] = lamps.map(() => ({ x: 0, y: 0, z: 0, k: 0, cold: false })); // prettier-ignore
  const seen = { x: 0, y: 0, z: 0 };
  const light = (x: number, y: number, z: number, k: number, isCold: boolean): void => {
    let least = wants[0]!;
    for (const w of wants) if (w.k < least.k) least = w;
    if (k <= least.k) return;
    least.x = x;
    least.y = y;
    least.z = z;
    least.k = k;
    least.cold = isCold;
  };
  /** Upright, towards the eye. */
  const facing = (p: Pool, x: number, y: number, z: number, r: number): void => {
    const slot = p.take();
    if (slot < 0) return;
    const [dx, dy, dz] = [seen.x - x, seen.y - y, seen.z - z];
    kit.put(slot, x, y, z, atan2(dx, dz), -atan2(dy, hypot(dx, dz)), 0, r);
  };
  return {
    toll(f, at, size) {
      const { now, left } = f;
      if (!now || left > SEEN || left < -7 || now.shape === "guard") return;
      const { cracked: isCold = false } = now;
      const k = clamp(1 - left / SEEN);
      const x = at[0]!;
      const y = at[1]!;
      const z = at[2]!;
      // In front of the body, that nothing of it hides the ring.
      const [dx, dy, dz] = [seen.x - x, seen.y - y, seen.z - z];
      const far = sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const out = min(size * 1.1 + 0.25, far * 0.3) / far;
      const inner = left > 0 ? size * (0.35 + 0.65 * k) : size * 1.25 * (1 + left / 7);
      facing(isCold ? chill : glow, x, y, z, inner);
      light(
        x + dx * out * 2.6,
        y + dy * out * 2.6 + 0.45,
        z + dz * out * 2.6,
        0.25 + 0.75 * k * k,
        isCold,
      );
      if (left <= 0) return;
      const r = size * 0.75 + (left / SEEN) * (1.25 + size * 0.7);
      const list = isCold ? cracked : whole;
      facing(list[r < 0.55 ? 0 : r < 1.1 ? 1 : 2]!, x + dx * out, y + dy * out, z + dz * out, r);
      // The moment itself: a second ring, white, where the first one is going.
      if (!isCold && left <= 13)
        facing(near, x + dx * out, y + dy * out, z + dz * out, size * 0.75);
    },
    burst(kind, x, y, z, r) {
      const b = bursts[nextBurst++ % bursts.length]!;
      b.kind = kind;
      b.x = x;
      b.y = y;
      b.z = z;
      b.r = r;
      b.t = 0;
    },
    update(w, alpha, dt, time, eye) {
      // `toll` was called for whoever strikes; these follow.
      for (const s of w.waves) {
        if (!s.on) continue;
        const r = s.r + s.speed * (alpha - 1);
        const slot = wave[r < 3 ? 0 : r < 8 ? 1 : 2]!.take();
        if (slot >= 0)
          kit.put(slot, s.x, s.y + 0.22 + 0.05 * sin(time * 20), s.z, r * 0.35, 0, 0, r);
        const low = wave[r < 3 ? 1 : 2]!.take();
        if (low >= 0) kit.put(low, s.x, s.y + 0.08, s.z, -r * 0.2, 0, 0, max(0.1, r - 0.35));
      }
      for (const s of w.shots) {
        if (!s.on) continue;
        const [x, z] = [s.x + s.vx * (alpha - 1), s.z + s.vz * (alpha - 1)];
        const slot = (s.back ? home : shot).take();
        if (slot >= 0) kit.put(slot, x, s.y, z, atan2(s.vx, s.vz), 0, time * 5);
        light(x, s.y, z, 0.6, false);
      }
      for (const m of w.marks) {
        if (!m.on) continue;
        const k = clamp((m.t + alpha) / m.toll);
        const y = m.y + 0.03;
        if (m.r > 0) {
          const o = outline.take();
          if (o >= 0) kit.put(o, m.x, y, m.z, time * 0.4, 0, 0, m.r);
          const f = fill.take();
          if (f >= 0) kit.put(f, m.x, y - 0.01, m.z, 0, 0, 0, max(0.02, m.r * k), 1);
        } else {
          const across = m.hx < m.hz;
          const slot = lane.take();
          if (slot >= 0)
            kit.put(
              slot,
              m.x,
              y - 0.01,
              m.z,
              0,
              0,
              0,
              across ? m.hx * k : m.hx,
              1,
              across ? m.hz : m.hz * k,
            );
          for (const side of [-1, 1]) {
            const e = edge.take();
            if (e < 0) continue;
            if (across) kit.put(e, m.x + side * m.hx, y, m.z, 0, 0, 0, 0.035, 0.02, m.hz);
            else kit.put(e, m.x, y, m.z + side * m.hz, Math.PI / 2, 0, 0, 0.035, 0.02, m.hx);
          }
        }
      }
      for (const b of bursts) {
        if (b.t > 0.55) continue;
        b.t += dt;
        const k = 1 - (1 - clamp(b.t / 0.5)) ** 3;
        const r = 0.2 + b.r * k;
        if (b.t > 0.5) continue;
        if (b.kind === 0) facing(whole[r < 0.7 ? 1 : 2]!, b.x, b.y, b.z, r);
        else {
          const slot = calm[r < 3 ? 0 : 1]!.take();
          if (slot >= 0) kit.put(slot, b.x, b.y, b.z, 0, 0, 0, r);
          if (b.kind === 1) facing(whole[2]!, b.x, b.y, b.z, r * 0.8);
        }
        light(b.x, b.y, b.z, 1.3 * (1 - k), false);
      }
      // One's own hum.
      if (w.ward > 0) {
        const slot = calm[0]!.take();
        if (slot >= 0)
          kit.put(
            slot,
            w.x,
            w.y + 0.9 + 0.35 * sin(time * 1.7),
            w.z,
            0,
            0.12 * sin(time),
            0.12 * cos(time),
            0.62,
          );
      }
      for (const p of all) p.rest();
      const { data } = engine.lights;
      lamps.forEach((o, i) => {
        const l = wants[i]!;
        data[o] = l.x;
        data[o + 1] = l.y;
        data[o + 2] = l.z;
        const k = l.k * 17;
        data[o + 4] = (l.cold ? 0.42 : 1) * k;
        data[o + 5] = (l.cold ? 0.32 : 0.52) * k;
        data[o + 6] = (l.cold ? 1 : 0.14) * k;
        l.k = 0;
      });
      seen.x = eye[0]!;
      seen.y = eye[1]!;
      seen.z = eye[2]!;
    },
  };
}
