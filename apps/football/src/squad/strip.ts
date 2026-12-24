/**
 * Pictures of moves in a second, without a graphics card: a small painter of its own draws bodies as they are skinned.
 * `node strip.mjs out.png "run&v=7"`: somebody made up does one thing; `"match&seed=3&who=9&ticks=700"`: somebody in a
 * real match. See `SCENES` for the first and `strip` for the numbers that all take.
 */
import { deflateSync } from "node:zlib";
import {
  About,
  Act,
  Body,
  Flag,
  LAYOUT,
  Match,
  Now,
  openBoard,
  options,
  Part,
  PLAYER_FLOATS,
  PLAYER_WORDS,
} from "@vektor/football-wasm";
import { bone, createRig, restPose, AVERAGE, toMatrices } from "@vektor/people";
import type { Sim } from "@vektor/shell";
import { CLUBS } from "../clubs/list";
import { sheetOf } from "../clubs/squads";
import { type Seen, StageAct } from "../part";
import { mouldDummy } from "./dummy";
import { Mover } from "./moves/mover";

const F = Match.players;
const W = Now.players;
export const REST = restPose({ ...AVERAGE, height: 1.8, shoulders: 1.08 });
export const blank = (): Seen => ({
  floats: new Float32Array(LAYOUT.floats),
  words: new Uint32Array(LAYOUT.words),
  replay: false,
  scene: false,
  dt: 1 / 60,
  cut: false,
});

type V3 = readonly [number, number, number];
interface Deed {
  act: number;
  variant?: number;
  part?: number;
  /** Seconds until the ball is met, where (from the body then: right, up, ahead), what it gets. */
  meet?: number;
  at?: V3;
  go?: V3;
  /** Seconds the act lasts. */
  long: number;
}
/** One person, all in seconds: speed ahead and to the right, turning, and what they do from second 1 on. */
export interface Scene {
  v?: (t: number) => readonly [ahead: number, right: number];
  turn?: (t: number) => number;
  act?: Deed;
  keeper?: boolean;
}
type Numbers = (key: string, or: number) => number;
const flat = (act: number, long: number, variant = 0): Scene => ({ act: { act, variant, long } });
const kick = (act: number, meet: number, at: V3, go: V3, v: number, part: number): Scene => ({
  v: (t) => [t < 1 ? v : v * 0.55, 0],
  act: { act, part, meet, at, go, long: 0.55 },
});
const RIGHT = Part.rightFoot;
export const SCENES: Record<string, (n: Numbers) => Scene> = {
  idle: () => ({}),
  run: (n) => ({ v: () => [n("v", 6), n("side", 0)], turn: () => n("turn", 0) }),
  start: (n) => ({ v: (t) => [Math.min(n("v", 8), Math.max(0, t - 1) * 6), 0] }),
  stop: (n) => ({ v: (t) => [Math.max(0, n("v", 7.5) - Math.max(0, t - 1) * 9), 0] }),
  pass: (n) =>
    kick(
      Act.pass,
      n("meet", 0.15),
      [n("x", 0.15), 0.11, n("z", 0.45)],
      [n("gx", 0), 0, n("gz", -14)],
      n("v", 3),
      n("part", RIGHT),
    ),
  shoot: (n) =>
    kick(
      Act.shoot,
      n("meet", 0.217),
      [n("x", 0.2), 0.11, n("z", 0.5)],
      [n("gx", 0), 4, -27],
      n("v", 4),
      n("part", RIGHT),
    ),
  loft: (n) =>
    kick(
      Act.loft,
      n("meet", 0.2),
      [n("x", 0.2), 0.11, n("z", 0.5)],
      [n("gx", 0), 11, -17],
      n("v", 3),
      n("part", RIGHT),
    ),
  volley: (n) =>
    kick(
      Act.volley,
      0.167,
      [n("x", 0.3), n("y", 0.75), n("z", 0.5)],
      [n("gx", 0), 2, -22],
      n("v", 1),
      RIGHT,
    ),
  tackle: (n) =>
    kick(Act.tackle, 0.117, [n("x", 0.1), 0.11, n("z", 0.9)], [0, 0, -3], n("v", 4), RIGHT),
  dribble: (n) => ({
    v: () => [n("v", 5), 0],
    act: {
      act: Act.move,
      part: RIGHT,
      meet: n("meet", 0.3),
      at: [0.1, 0.11, n("z", 0.6)],
      go: [0, 0, -7],
      long: 0.5,
    },
  }),
  head: (n) => ({
    v: () => [n("v", 2), 0],
    act: {
      act: Act.head,
      variant: n("variant", 0),
      part: Part.head,
      meet: n("meet", 0.167),
      at: [n("x", 0), n("y", 2.2), n("z", 0.3)],
      go: [0, 0, -13],
      long: n("long", 0.47),
    },
  }),
  trap: (n) => ({
    v: () => [n("v", 2), 0],
    act: {
      act: Act.trap,
      part: n("part", RIGHT),
      meet: 0.2,
      at: [n("x", 0.15), n("y", 0.11), n("z", 0.45)],
      go: [0, 0, -2],
      long: 0.4,
    },
  }),
  slide: (n) => ({
    v: (t) => [t < 1 ? 6 : Math.max(0, 7.5 - (t - 1) * 7), 0],
    act: {
      act: Act.slide,
      part: n("part", RIGHT),
      meet: 0.167,
      at: [n("x", 0.1), 0.11, n("z", 1)],
      go: [0, 0, -7],
      long: 1.03,
    },
  }),
  fall: (n) => ({
    v: (t) => [t < 1 ? n("v", 6) : Math.max(0, n("v", 6) - (t - 1) * 5), 0],
    act: { act: Act.fall, variant: n("variant", 0), long: 1.83 },
  }),
  stumble: (n) => ({
    v: () => [n("v", 5), 0],
    act: { act: Act.stumble, variant: n("variant", 0), long: 0.5 },
  }),
  dive: (n) => {
    const s = n("variant", 1) ? 1 : -1;
    const meet = n("meet", 0.4);
    const x = n("x", 2.2);
    return {
      keeper: true,
      v: (t) => [
        0,
        t < 1
          ? 0
          : t < 1 + meet
            ? (s * Math.max(0, x - 1.1)) / meet
            : Math.max(0, 1 - (t - 1 - meet) * 3) * s,
      ],
      act: {
        act: Act.dive,
        variant: n("variant", 1),
        part: Part.bothHands,
        meet,
        at: [s * Math.min(x, 1.1), n("y", 1), 0.3],
        go: [0, 0, 0],
        long: 1.33,
      },
    };
  },
  catch: (n) => ({
    keeper: true,
    act: {
      act: Act.catch,
      part: Part.bothHands,
      meet: 0.25,
      at: [n("x", 0.2), n("y", 1.3), 0.4],
      go: [0, 0, 0],
      long: 0.33,
    },
  }),
  punch: (n) => ({
    keeper: true,
    act: {
      act: Act.punch,
      part: Part.bothHands,
      meet: 0.25,
      at: [n("x", 0.2), n("y", 2.3), 0.4],
      go: [0, 3, -12],
      long: 0.7,
    },
  }),
  hold: (n) => ({ keeper: true, v: () => [n("v", 0), 0], ...flat(Act.hold, 3, n("variant", 0)) }),
  throw: () => ({
    keeper: true,
    act: {
      act: Act.throw,
      part: Part.rightHand,
      meet: 0.367,
      at: [0, 1.3, 0.2],
      go: [0, 6, -14],
      long: 0.67,
    },
  }),
  throwin: () => ({
    act: {
      act: Act.throwIn,
      part: Part.bothHands,
      meet: 0.367,
      at: [0, 2.1, 0.2],
      go: [0, 2, -10],
      long: 0.67,
    },
  }),
  trick: (n) => ({
    v: () => [n("v", 3), 0],
    act: {
      act: Act.trick,
      variant: n("variant", 0),
      part: n("part", RIGHT),
      meet: 0.25,
      at: [0.1, 0.11, 0.5],
      go: [0, 0, -3],
      long: n("long", 0.7),
    },
  }),
  celebrate: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.celebrate, 7, n("variant", 0)) }),
  react: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.react, n("long", 3), n("variant", 0)) }),
  signal: (n) => ({ v: () => [n("v", 0), 0], ...flat(Act.signal, n("long", 3), n("variant", 0)) }),
  stage: (n) => ({
    v: () => [n("v", 0), 0],
    act: {
      act: n("act", StageAct.lineUp),
      variant: n("variant", 0),
      meet: 1,
      at: [0.1, n("y", 1.1), 0.5],
      go: [0, 0, 0],
      long: 4,
    },
  }),
};
/** Acts whose ball comes in from ahead. */
const COMES: ReadonlySet<number> = new Set([
  Act.head,
  Act.trap,
  Act.dive,
  Act.catch,
  Act.punch,
  Act.volley,
]);

/** Lets a scene play; `each` sees every frame, with the seconds since the act began. */
export function play(scene: Scene, seconds: number, seen: Seen, each: (t: number) => void): void {
  const { floats: o, words } = seen;
  const { act } = scene;
  const h = seen.dt;
  let [x, z, yaw] = [0, 0, 0];
  let before: V3 | undefined;
  const contact = [0, 0.11, -6];
  let met = false;
  words[Now.phase] = 1;
  words[Now.owner] = 255;
  o.set(contact, Match.pos);
  o[F + Body.breath] = 1;
  words[W + About.flags] = scene.keeper ? Flag.keeper : 0;
  const speed = (t: number): V3 => {
    const [a, r] = scene.v?.(t) ?? [0, 0];
    return [-Math.sin(yaw) * a + Math.cos(yaw) * r, 0, -Math.cos(yaw) * a - Math.sin(yaw) * r];
  };
  const total = Math.round((1 + seconds) / h);
  for (let n = 0; n < total; n++) {
    const t = n * h;
    if (n > 0) yaw += (scene.turn?.(t) ?? 0) * h;
    const v = speed(t);
    before ??= v;
    if (n > 0) {
      x += v[0] * h;
      z += v[2] * h;
    }
    o.set([x, 0, z, ...v, (v[0] - before[0]) / h, 0, (v[2] - before[2]) / h, yaw], F);
    before = v;
    const since = t - 1;
    const on = act !== undefined && since >= -1e-6 && since < act.long;
    words[W + About.act] = on ? act.act : Act.move;
    words[W + About.variant] = on ? (act.variant ?? 0) : 0;
    words[W + About.part] = on ? (act.part ?? 0) : 0;
    o[F + Body.since] = on ? since : t;
    o[F + Body.meetIn] = 99;
    if (act?.meet !== undefined && since >= -1e-6) {
      if (!met) {
        met = true;
        let [px, pz] = [x, z];
        for (let q = 1; q * h <= act.meet + 1e-6; q++) {
          const w = speed(t + q * h);
          px += w[0] * h;
          pz += w[2] * h;
        }
        const [r, up, a] = act.at!;
        contact[0] = px + Math.cos(yaw) * r - Math.sin(yaw) * a;
        contact[1] = up;
        contact[2] = pz - Math.sin(yaw) * r - Math.cos(yaw) * a;
        o.set(contact, F + Body.meetAt);
        o.set(act.go!, F + Body.aim);
      }
      const later = Math.max(0, since - act.meet);
      const early = Math.max(0, act.meet - since);
      for (let c = 0; c < 3; c++) o[Match.pos + c] = contact[c]! + act.go![c]! * later;
      if (COMES.has(act.act)) o[Match.pos + 2]! -= early * 14;
      if (on) o[F + Body.meetIn] = act.meet - since;
    }
    each(since);
  }
}

const dummy = mouldDummy(REST);
const HEAD = bone("head");

/** A picture that triangles are painted into, with depth. */
class Canvas {
  readonly rgb: Uint8Array;
  private readonly depth: Float32Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.rgb = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) this.rgb.set([62, 98, 52], i * 3);
    this.depth = new Float32Array(w * h).fill(Infinity);
  }
  /** Three corners of x, y and depth. */
  triangle(p: readonly number[], shade: readonly number[], left: number, right: number): void {
    const { w, h } = this;
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) return;
    const x0 = Math.max(left, Math.floor(Math.min(ax, bx, cx)));
    const x1 = Math.min(right - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
        const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
        const t = 1 - u - v;
        if (u < 0 || v < 0 || t < 0) continue;
        const d = u * az + v * bz + t * cz;
        const o = y * w + x;
        if (d >= this.depth[o]!) continue;
        this.depth[o] = d;
        for (let c = 0; c < 3; c++) this.rgb[o * 3 + c] = Math.min(255, shade[c]!);
      }
  }
}

const chunk = (name: string, data: Uint8Array): Buffer => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(name, 4);
  out.set(data, 8);
  let crc = ~0;
  for (let i = 4; i < 8 + data.length; i++) {
    crc ^= out[i]!;
    for (let b = 0; b < 8; b++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  out.writeUInt32BE(~crc >>> 0, 8 + data.length);
  return out;
};

function png(w: number, h: number, rgb: Uint8Array): Uint8Array {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++)
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Left limbs blue, right limbs red. */
const tint = (i: number): readonly number[] => {
  const x = dummy.mesh.vertices[i * 8]!;
  return x < -0.075 ? [110, 150, 235] : x > 0.075 ? [235, 120, 100] : [225, 220, 210];
};

/**
 * `frames` pictures, `gap` seconds apart, from second `t` of the act (or of the match) on. `from`: compass of the camera in
 * degrees, 0 behind the body, 90 from its right; several make rows. `up`: how high it stands, degrees. `far`: metres that a
 * picture is high. `w`, `h`: pixels of one picture. `fixed`: the camera does not turn with the body. `who`: habits.
 */
export function strip(params: URLSearchParams, sim: Sim | null): Uint8Array {
  const n: Numbers = (key, or) => Number(params.get(key) ?? or);
  const frames = n("frames", 12);
  const gap = n("gap", 0.05);
  const from = n("t", 0);
  const views = (params.get("from") ?? "90").split(",").map(Number);
  const [w, h] = [n("w", 130), n("h", 210)];
  const canvas = new Canvas(w * frames, h * views.length);
  const seen = blank();
  const rig = createRig(REST);
  const mover = new Mover(rig, n("who", 9));
  const matrices = new Float32Array((REST.length / 3) * 16);
  const name = [...params.keys()][0] ?? "run";
  const scale = h / n("far", 2.6);
  const e = (n("up", 8) * Math.PI) / 180;
  let shown = 0;
  const place = (b: number, x: number, y: number, z: number): number[] =>
    [0, 1, 2].map(
      (c) =>
        matrices[b * 16 + c]! * x +
        matrices[b * 16 + 4 + c]! * y +
        matrices[b * 16 + 8 + c]! * z +
        matrices[b * 16 + 12 + c]!,
    );
  const draw = (): void => {
    toMatrices(rig, matrices);
    const { vertices, indices } = dummy.mesh;
    const body: number[][] = [];
    for (let i = 0; i < vertices.length / 8; i++)
      body.push(
        place(dummy.joints[i * 4]!, vertices[i * 8]!, vertices[i * 8 + 1]!, vertices[i * 8 + 2]!),
      );
    const [hx, hy, hz] = [0, 1, 2].map((c) => REST[HEAD * 3 + c]!) as [number, number, number];
    const nose = [
      [-0.03, 0.06, -0.1],
      [0.03, 0.06, -0.1],
      [0, 0.06, -0.19],
      [0, 0.13, -0.1],
    ].map(([x, y, z]) => place(HEAD, hx + x!, hy + y!, hz + z!));
    const at = [0, 1, 2].map((c) => {
      const p = seen.floats[Match.pos + c]!;
      return p + (mover.carry[c]! - p) * mover.carry[3]!;
    });
    const ball: number[][] = [];
    const round: number[] = [];
    for (let i = 0; i <= 8; i++)
      for (let j = 0; j < 12; j++) {
        const [t, q] = [(i / 8) * Math.PI, (j / 6) * Math.PI];
        ball.push([
          at[0]! + 0.11 * Math.sin(t) * Math.cos(q),
          at[1]! + 0.11 * Math.cos(t),
          at[2]! + 0.11 * Math.sin(t) * Math.sin(q),
        ]);
        const [a, b] = [i * 12 + j, i * 12 + ((j + 1) % 12)];
        if (i < 8) round.push(a, a + 12, b, b, a + 12, b + 12);
      }
    for (const [row, deg] of views.entries()) {
      const a = (params.has("fixed") ? 0 : mover.yaw) + (deg * Math.PI) / 180;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const [se, ce] = [Math.sin(e), Math.cos(e)];
      const middle = [mover.x, 0.95, mover.z];
      const [top, end] = [row * h, (row + 1) * h];
      const put = (p: readonly number[]): readonly number[] => {
        const [dx, dy, dz] = [p[0]! - middle[0]!, p[1]! - middle[1]!, p[2]! - middle[2]!];
        const right = c * dx - s * dz;
        const back = s * dx + c * dz;
        return [
          (shown + 0.5) * w + right * scale,
          (row + 0.5) * h - (dy * ce - back * se) * scale,
          -(back * ce + dy * se),
        ];
      };
      const paint = (
        points: readonly number[][],
        idx: ArrayLike<number>,
        colour: (i: number) => readonly number[],
        lit = true,
      ): void => {
        for (let i = 0; i < idx.length; i += 3) {
          const [p, q, r] = [points[idx[i]!]!, points[idx[i + 1]!]!, points[idx[i + 2]!]!];
          const [ux, uy, uz] = [q[0]! - p[0]!, q[1]! - p[1]!, q[2]! - p[2]!];
          const [vx, vy, vz] = [r[0]! - p[0]!, r[1]! - p[1]!, r[2]! - p[2]!];
          const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
          const l = Math.hypot(nx, ny, nz) || 1;
          const light = lit
            ? 0.4 + (0.35 * (ny / l + 1)) / 1.4 + 0.35 * Math.abs((nx * c - nz * s) / l)
            : 1;
          const t = [...put(p), ...put(q), ...put(r)];
          if ([1, 4, 7].every((o) => t[o]! >= top && t[o]! < end))
            canvas.triangle(
              t,
              colour(idx[i]!).map((x) => x * light),
              shown * w,
              (shown + 1) * w,
            );
        }
      };
      // Half-metre squares of grass, so that sliding shows.
      const [gx, gz] = [Math.floor(middle[0]! * 2), Math.floor(middle[2]! * 2)];
      for (let i = -5; i <= 5; i++)
        for (let j = -5; j <= 5; j++) {
          if ((gx + i + gz + j) & 1) continue;
          const [x, z] = [(gx + i) / 2, (gz + j) / 2];
          paint(
            [
              [x, -0.005, z],
              [x + 0.5, -0.005, z],
              [x + 0.5, -0.005, z + 0.5],
              [x, -0.005, z + 0.5],
            ],
            [0, 1, 2, 0, 2, 3],
            () => [76, 118, 62],
            false,
          );
        }
      paint(body, indices, tint);
      paint(nose, [0, 2, 3, 1, 3, 2, 0, 1, 2], () => [255, 200, 40]);
      paint(ball, round, () => [255, 255, 255]);
    }
    shown++;
  };
  const step = (t: number, i: number): void => {
    mover.update(seen, i, F + i * PLAYER_FLOATS, W + i * PLAYER_WORDS);
    if (shown < frames && t >= from + shown * gap - 1e-6) draw();
  };
  if (name === "match" && sim) {
    const who = n("who", 9);
    kickOff(sim, n("seed", 3));
    const ticks = n("ticks", 700);
    const until = ticks + Math.ceil((from + frames * gap) * 60) + 2;
    for (let k = 0; k < until; k++) {
      tick(sim, seen);
      step((k - ticks) / 60, who);
    }
  } else {
    const make = SCENES[name];
    if (!make) throw new RangeError(`scenes: ${Object.keys(SCENES).join(" ")} match`);
    play(make(n), from + frames * gap + 0.1, seen, (t) => step(t, 0));
  }
  return png(canvas.w, canvas.h, canvas.rgb);
}

/** Two teams of the computer. */
export function kickOff(sim: Sim, seed: number, minutes = 4): void {
  openBoard(sim).teams(sheetOf(CLUBS[0]!), sheetOf(CLUBS[1]!));
  sim.solo(0, 1, options(minutes, 1, "none"), seed);
}
export function tick(sim: Sim, seen: Seen): void {
  sim.step();
  sim.view(1);
  seen.floats.set(sim.floats);
  seen.words.set(sim.words);
}
