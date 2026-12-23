import { ParticleKind } from "@vektor/engine";
import {
  Bolt,
  BOLT_STRIDE,
  BOLTS,
  BOLTS_AT,
  CueKind,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  NODES,
  Role,
  Seat,
  SEAT_STRIDE,
  SEATS,
} from "@vektor/heist-wasm";
import { Cue, CUE_STRIDE, type GameFrame, Mesher, type Sim } from "@vektor/shell";
import { noise } from "./drones";
import type { Kit, Part } from "./kit";
import { muzzle } from "./turrets";

/** Line segments of one colour that can show at once. */
const LINES = 192;
const Tint = { blue: 0, warm: 1, green: 2 } as const;
/** Effects from cues that can run at once. */
const EVENTS = 8;
/** Seconds each kind of cue shows for, 0 for none. */
const LASTS: readonly number[] = Array.from({ length: 19 }, (_, kind) => {
  if (kind === CueKind.empBurst) return 0.35;
  if (kind === CueKind.crash) return 0.45;
  if (kind === CueKind.hit || kind === CueKind.emp) return 0.14;
  if (kind === CueKind.ping) return 0.8;
  if (kind === CueKind.hackStart || kind === CueKind.hacked) return 0.9;
  if (kind === CueKind.escape || kind === CueKind.hatch) return 0.9;
  return 0;
});
/** Directions spread evenly over a ball, for the burst's shell. */
const SPOKES = 24;
const BALL = Float32Array.from({ length: SPOKES * 3 }, (_, i) => {
  const n = Math.floor(i / 3);
  const y = 1 - ((n + 0.5) / SPOKES) * 2;
  const r = Math.sqrt(1 - y * y);
  return i % 3 === 0 ? Math.cos(n * 2.39996) * r : i % 3 === 1 ? y : Math.sin(n * 2.39996) * r;
});

function ball(): Mesher {
  const m = new Mesher();
  m.lathe(
    Array.from({ length: 9 }, (_, i): [number, number] => {
      const a = (i / 8) * Math.PI - Math.PI / 2;
      return [Math.sin(a), Math.max(0.001, Math.cos(a))];
    }),
    16,
    [0, 0, 0],
    "y",
  );
  return m;
}

/** A thin six-sided rod from y 0 to 1, radius 1, with pointed ends. */
function rod(): Mesher {
  const m = new Mesher();
  m.lathe(
    [
      [-0.02, 0.001],
      [0.03, 1],
      [0.97, 1],
      [1.02, 0.001],
    ],
    6,
    [0, 0, 0],
    "y",
  );
  return m;
}

export function createWeapons(kit: Kit, sim: Sim): Part {
  const { engine } = kit;
  const mesh = engine.addMesh(ball().build(60));
  const orbs = (material: ReturnType<typeof engine.addMaterial>, n: number) => {
    const data = new Float32Array(n * 16);
    const transforms = engine.createTransforms(n);
    const batch = engine.addBatch({
      mesh,
      material,
      transforms,
      instances: Uint32Array.from({ length: n }, (_, i) => i),
      castsShadow: false,
    });
    batch.visible = false;
    return { data, transforms, batch };
  };
  // A white-blue core, and a thin glassy corona around it.
  const cores = orbs(kit.glow([14, 24, 40]), BOLTS + NODES);
  const halos = orbs(
    engine.addMaterial({
      baseColor: [0.1, 0.3, 0.8],
      roughness: 1,
      opacity: 0.12,
      emissive: [0.08, 0.45, 1.6],
    }),
    BOLTS + NODES,
  );

  const orb = (i: number, x: number, y: number, z: number, core: number, halo: number): void => {
    for (let k = 0; k < 2; k++) {
      const d = k ? halos.data : cores.data;
      const s = k ? halo : core;
      const o = i * 16;
      d[o] = d[o + 5] = d[o + 10] = s;
      d[o + 12] = x;
      d[o + 13] = y;
      d[o + 14] = z;
      d[o + 15] = 1;
    }
  };

  const kinds = new Uint8Array(EVENTS);
  const born = new Float64Array(EVENTS).fill(-100);
  const where = new Float32Array(EVENTS * 3);
  const tip = new Float32Array(6);
  const { floats, cues } = sim;

  // Arcs, rings and streaks: rods of light, one batch per colour.
  const rodMesh = engine.addMesh(rod().build(70));
  const inks = (
    [
      [4, 11, 28],
      [30, 12, 2],
      [0.4, 9, 4],
    ] as const
  ).map((color) => {
    const data = new Float32Array(LINES * 16);
    const transforms = engine.createTransforms(LINES);
    const batch = engine.addBatch({
      mesh: rodMesh,
      material: kit.glow(color),
      transforms,
      instances: Uint32Array.from({ length: LINES }, (_, i) => i),
      castsShadow: false,
    });
    batch.visible = false;
    return { data, transforms, batch, used: 0 };
  });

  const line = (
    tint: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    radius: number,
  ): void => {
    const ink = inks[tint]!;
    if (ink.used >= LINES) return;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const long = Math.hypot(dx, dy, dz);
    if (long < 1e-4) return;
    // Across: the line's direction with whichever axis is far from it.
    const steep = Math.abs(dy) > long * 0.9;
    let ux = steep ? 0 : -dz;
    let uy = steep ? dz : 0;
    let uz = steep ? -dy : dx;
    const u = radius / Math.hypot(ux, uy, uz);
    [ux, uy, uz] = [ux * u, uy * u, uz * u];
    const vx = (uy * dz - uz * dy) / long;
    const vy = (uz * dx - ux * dz) / long;
    const vz = (ux * dy - uy * dx) / long;
    const d = ink.data;
    const o = ink.used++ * 16;
    d[o] = ux;
    d[o + 1] = uy;
    d[o + 2] = uz;
    d[o + 4] = dx;
    d[o + 5] = dy;
    d[o + 6] = dz;
    d[o + 8] = vx;
    d[o + 9] = vy;
    d[o + 10] = vz;
    d[o + 12] = ax;
    d[o + 13] = ay;
    d[o + 14] = az;
    d[o + 15] = 1;
  };

  /** A jagged line in `parts` pieces from a to b, thinner towards b. */
  const arc = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    parts: number,
    wild: number,
    seed: number,
    radius: number,
  ): void => {
    let px = ax;
    let py = ay;
    let pz = az;
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      const w = i === parts ? 0 : wild;
      const x = ax + (bx - ax) * t + (noise(seed + i * 1.7) - 0.5) * w;
      const y = ay + (by - ay) * t + (noise(seed + i * 3.1) - 0.5) * w;
      const z = az + (bz - az) * t + (noise(seed + i * 5.3) - 0.5) * w;
      line(Tint.blue, px, py, pz, x, y, z, radius * (1.2 - t * 0.5));
      px = x;
      py = y;
      pz = z;
    }
  };

  /** A level ring of light. */
  const ring = (tint: number, x: number, y: number, z: number, size: number, thick: number) => {
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = ((i + 0.86) / n) * Math.PI * 2;
      line(
        tint,
        x + Math.cos(a) * size,
        y,
        z + Math.sin(a) * size,
        x + Math.cos(c) * size,
        y,
        z + Math.sin(c) * size,
        thick,
      );
    }
  };

  const start = (o: number, time: number): void => {
    const kind = cues[o + Cue.kind]!;
    if (!LASTS[kind]) return;
    let slot = 0;
    for (let i = 1; i < EVENTS; i++) if (born[i]! < born[slot]!) slot = i;
    kinds[slot] = kind;
    born[slot] = time;
    let x = cues[o + Cue.pos]!;
    let y = cues[o + Cue.pos + 1]!;
    let z = cues[o + Cue.pos + 2]!;
    where[slot * 3] = x;
    where[slot * 3 + 1] = y;
    where[slot * 3 + 2] = z;
    const { effects } = engine;
    if (kind === CueKind.hit) effects.emit(ParticleKind.spark, x, y, z, 0, 0.6, 0, 36);
    if (kind === CueKind.crash) {
      effects.emit(ParticleKind.spark, x, y, z, 0, 1.6, 0, 110);
      effects.emit(ParticleKind.spark, x, y, z, 1.4, 0.3, -0.9, 30);
      effects.emit(ParticleKind.smoke, x, y, z, 0, 0.35, 0, 3);
    }
    if (kind === CueKind.empBurst) effects.emit(ParticleKind.spark, x, y, z, 0, 0.3, 0, 24);
    if (kind === CueKind.escape || kind === CueKind.hatch) {
      effects.emit(ParticleKind.spark, x, y, z, 0, 1, 0, 14);
    }
    if (kind === CueKind.emp) {
      // The flash sits at the weapon's tip, not at the node's pivot.
      const node = cues[o + Cue.seat]!;
      if (node < NODES && muzzle(floats, node, tip)) {
        x = tip[0]!;
        y = tip[1]!;
        z = tip[2]!;
        where[slot * 3] = x;
        where[slot * 3 + 1] = y;
        where[slot * 3 + 2] = z;
      }
    }
  };

  const event = (slot: number, t: number, age: number): void => {
    const kind = kinds[slot]!;
    const x = where[slot * 3]!;
    const y = where[slot * 3 + 1]!;
    const z = where[slot * 3 + 2]!;
    const k = 1 - t;
    const out = 1 - k * k * k;
    const flick = Math.floor(age * 40);
    if (kind === CueKind.empBurst) {
      const size = 0.15 + out * 1.35;
      for (let i = 0; i < SPOKES; i++) {
        const j = (i + 8) % SPOKES;
        const ax = x + BALL[i * 3]! * size;
        const ay = y + BALL[i * 3 + 1]! * size;
        const az = z + BALL[i * 3 + 2]! * size;
        // Part of the way to a neighbour, over the shell.
        const bx = ax + (BALL[j * 3]! - BALL[i * 3]!) * size * 0.22;
        const by = ay + (BALL[j * 3 + 1]! - BALL[i * 3 + 1]!) * size * 0.22;
        const bz = az + (BALL[j * 3 + 2]! - BALL[i * 3 + 2]!) * size * 0.22;
        arc(ax, ay, az, bx, by, bz, 3, size * 0.14, flick + i, 0.003 * k + 0.0005);
      }
      kit.point(x, y, z, 5, 3 * k * k, 8 * k * k, 20 * k * k);
    } else if (kind === CueKind.crash) {
      for (let i = 0; i < 10; i++) {
        const [dx, dy, dz] = [BALL[i * 6]!, BALL[i * 6 + 1]!, BALL[i * 6 + 2]!];
        const far = out * (0.35 + noise(i) * 0.5);
        const near = far * (0.35 + t * 0.6);
        line(
          Tint.warm,
          x + dx * near,
          y + dy * near,
          z + dz * near,
          x + dx * far,
          y + dy * far - t * t * 0.3,
          z + dz * far,
          0.006 * k + 0.0005,
        );
      }
      kit.point(x, y + 0.1, z, 4, 10 * k * k, 4 * k * k, 1.2 * k * k);
    } else if (kind === CueKind.hit) {
      kit.point(x, y, z, 2.5, 12 * k, 5 * k, 2 * k);
    } else if (kind === CueKind.emp) {
      kit.point(x, y, z, 3, 4 * k, 12 * k, 30 * k);
    } else if (kind === CueKind.escape || kind === CueKind.hatch) {
      const wide = kind === CueKind.hatch ? 1 : 0.35;
      for (let i = 0; i < 3; i++) {
        const u = Math.max(0, t - i * 0.14);
        ring(Tint.green, x, y + u * 1.1 - 0.15, z, wide * (0.4 + u), 0.006 * k * k);
      }
      kit.point(x, y, z, 3, 0.2 * k, 2.4 * k, 1.2 * k);
    } else {
      const done = kind === CueKind.hacked;
      const size = 0.34 + out * (done ? 1.2 : 0.7);
      const tint = done ? Tint.green : Tint.blue;
      const thick = 0.0042 * k * k + 0.0003;
      ring(tint, x, y - 0.02, z, size, thick);
      if (kind !== CueKind.ping) ring(tint, x, y - 0.02, z, size * 0.7, thick * 0.7);
      kit.point(x, y + 0.35, z, 2.5, 0.05 * k, (done ? 2.4 : 1.4) * k, (done ? 0.4 : 2.4) * k);
    }
  };

  return {
    update({ time, cues: heard }: GameFrame): void {
      for (const ink of inks) {
        ink.data.fill(0);
        ink.used = 0;
      }
      for (let i = 0; i < heard; i++) start(i * CUE_STRIDE, time);
      for (let slot = 0; slot < EVENTS; slot++) {
        const lasts = LASTS[kinds[slot]!]!;
        const age = time - born[slot]!;
        if (lasts > 0 && age >= 0 && age < lasts) event(slot, age / lasts, age);
      }

      cores.data.fill(0);
      halos.data.fill(0);
      let any = false;
      const flick = Math.floor(time * 30);

      // EMPs in flight: a core, a trail of three jittering strands and their light.
      for (let b = 0; b < BOLTS; b++) {
        const at = BOLTS_AT + b * BOLT_STRIDE;
        if (!floats[at + Bolt.from]) continue;
        any = true;
        const x = floats[at + Bolt.pos]!;
        const y = floats[at + Bolt.pos + 1]!;
        const z = floats[at + Bolt.pos + 2]!;
        const dx = floats[at + Bolt.dir]!;
        const dy = floats[at + Bolt.dir + 1]!;
        const dz = floats[at + Bolt.dir + 2]!;
        const swell = 1 + noise(flick + b) * 0.3;
        orb(b, x, y, z, 0.034 * swell, 0.085 * swell);
        for (let s = 0; s < 3; s++) {
          const long = 0.45 + s * 0.2;
          arc(
            x,
            y,
            z,
            x - dx * long,
            y - dy * long,
            z - dz * long,
            4,
            0.11,
            flick * 7 + s * 19 + b,
            s ? 0.0028 : 0.006,
          );
        }
        kit.point(x, y, z, 4, 3, 10, 28);
      }

      // Charge building at a muzzle.
      for (let node = 0; node < NODES; node++) {
        const charge = floats[GUNS_AT + node * GUN_STRIDE + Gun.charge]!;
        if (charge <= 0 || !muzzle(floats, node, tip)) continue;
        any = true;
        const x = tip[0]! + tip[3]! * 0.02;
        const y = tip[1]! + tip[4]! * 0.02;
        const z = tip[2]! + tip[5]! * 0.02;
        orb(BOLTS + node, x, y, z, 0.006 + charge * 0.012, 0.012 + charge * 0.035);
        for (let i = 0; i < 3; i++) {
          const n = (flick + i * 8 + node) % SPOKES;
          const far = 0.11 - charge * 0.05;
          arc(
            x + BALL[n * 3]! * far,
            y + BALL[n * 3 + 1]! * far,
            z + BALL[n * 3 + 2]! * far,
            x,
            y,
            z,
            2,
            0.03,
            flick + i,
            0.0008 + charge * 0.0008,
          );
        }
        kit.point(x, y, z, 1.4, 2 * charge, 0.5 * charge, 0.3 * charge);
      }

      // Arcs crawling over a stunned drone.
      for (let seat = 0; seat < SEATS; seat++) {
        const at = seat * SEAT_STRIDE;
        if (floats[at + Seat.role] !== Role.drone || !floats[at + Seat.alive]) continue;
        if (!floats[at + Seat.stunned]) continue;
        const x = floats[at + Seat.pos]!;
        const y = floats[at + Seat.pos + 1]!;
        const z = floats[at + Seat.pos + 2]!;
        const beat = Math.floor(time * 18) * 3 + seat * 11;
        for (let i = 0; i < 4; i++) {
          const a = Math.floor(noise(beat + i) * SPOKES);
          const b = (a + 5 + i) % SPOKES;
          arc(
            x + BALL[a * 3]! * 0.24,
            y + BALL[a * 3 + 1]! * 0.09,
            z + BALL[a * 3 + 2]! * 0.24,
            x + BALL[b * 3]! * 0.2,
            y + BALL[b * 3 + 1]! * 0.08,
            z + BALL[b * 3 + 2]! * 0.2,
            4,
            0.09,
            beat + i * 13,
            0.0026,
          );
        }
        kit.point(x, y + 0.12, z, 1.4, 0.3, 1.2 * noise(beat), 3 * noise(beat));
      }

      for (const ink of inks) {
        ink.batch.visible = ink.used > 0;
        // Also when empty, so that nothing old is left in the buffer.
        ink.transforms.write(ink.data);
      }
      cores.batch.visible = halos.batch.visible = any;
      if (any) {
        cores.transforms.write(cores.data);
        halos.transforms.write(halos.data);
      }
    },
  };
}
