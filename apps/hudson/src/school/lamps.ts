/** What stands beside a field in a lesson: the four lamps of the way down, a windsock, a ring on the lawn. */
import type { Engine } from "@vektor/engine";
import { Plane } from "@vektor/hudson-wasm";
import { Mesher, type Sim } from "@vektor/shell";
import type { Part } from "../game";
import { type Field, placeOn } from "./fields";
import type { Aid } from "./lesson";
import { AIM } from "./ways";

/** Angles of the way down at which the lamps turn from red to white, the one furthest from the runway first. Degrees. */
const TURNS = [2.85, 3.22, 3.64, 4.0] as const;
/** Metres left of the middle line, the outermost first. */
const LAMPS = [-59, -50, -41, -32] as const;
/** Seen from afar a lamp is at least so large, metres per metre. */
const LEAST = 0.0021;
const SOCK = { along: 330, off: -52, high: 7 } as const;

/** How many of the four are white, from an eye so many metres up and away. */
export function whites(up: number, away: number): number {
  const angle = (Math.atan2(up, Math.max(1, away)) * 180) / Math.PI;
  return TURNS.filter((t) => angle > t).length;
}

export interface Beside {
  aids(): readonly Aid[];
  field(): Field;
  ground(): number;
  height(x: number, z: number): number;
  /** The spot of a helicopter is marked. */
  spot(): boolean;
}

function ball(): Mesher {
  const m = new Mesher();
  const rows = 6;
  const sides = 10;
  m.grid(
    Array.from({ length: rows + 1 }, (_, i) => {
      const a = (i / rows) * Math.PI;
      return Array.from({ length: sides + 1 }, (__, k) => {
        const b = (k / sides) * Math.PI * 2;
        return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)] as [
          number,
          number,
          number,
        ];
      });
    }),
  );
  return m;
}
const hoop = (z: number, radius: number, sag: number) =>
  Array.from({ length: 13 }, (__, k) => {
    const a = (k / 12) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius - sag, z] as [number, number, number];
  });

/** Along +z, its mouth at the pole. */
function sock(): Mesher {
  const m = new Mesher();
  // Both sides are seen: it is open at its ends.
  m.grid([hoop(0, 0.62, 0), hoop(1.6, 0.5, 0.03), hoop(3.4, 0.38, 0.12), hoop(5, 0.26, 0.3)]);
  m.grid([hoop(5, 0.25, 0.3), hoop(3.4, 0.37, 0.12), hoop(1.6, 0.49, 0.03), hoop(0, 0.61, 0)]);
  return m;
}
const round = (radius: number) =>
  Array.from({ length: 49 }, (__, k) => {
    const a = (k / 48) * Math.PI * 2;
    return [Math.cos(a) * radius, 0, Math.sin(a) * radius] as [number, number, number];
  });

/** A flat ring of radius 1. */
function circle(): Mesher {
  const m = new Mesher();
  m.grid([round(1), round(0.88)]);
  return m;
}

/** Moved, scaled and turned about the height. */
const write = (
  out: Float32Array,
  slot: number,
  x: number,
  y: number,
  z: number,
  size: number,
  turn = 0,
  droop = 0,
): void => {
  const o = slot * 16;
  const [c, s, cd, sd] = [Math.cos(turn), Math.sin(turn), Math.cos(droop), Math.sin(droop)];
  out[o] = c * size;
  out[o + 1] = 0;
  out[o + 2] = -s * size;
  out[o + 4] = s * sd * size;
  out[o + 5] = cd * size;
  out[o + 6] = c * sd * size;
  out[o + 8] = s * cd * size;
  out[o + 9] = -sd * size;
  out[o + 10] = c * cd * size;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
};
export function createLamps(engine: Engine, sim: Sim, beside: Beside): Part {
  const set = (
    mesher: Mesher,
    count: number,
    material: { baseColor: [number, number, number]; emissive?: [number, number, number] },
  ) => {
    const transforms = engine.createTransforms(count);
    engine.addBatch({
      mesh: engine.addMesh(mesher.build()),
      material: engine.addMaterial({ roughness: 0.7, ...material }),
      transforms,
      instances: new Uint32Array(Array.from({ length: count }, (_, i) => i)),
      castsShadow: false,
    });
    return { transforms, matrices: new Float32Array(count * 16) };
  };
  const white = set(ball(), 4, { baseColor: [0.1, 0.1, 0.1], emissive: [26, 25, 22] });
  const red = set(ball(), 4, { baseColor: [0.1, 0.02, 0.02], emissive: [22, 0.9, 0.5] });
  const pole = new Mesher();
  pole.box([0, SOCK.high / 2, 0], [0.07, SOCK.high / 2, 0.07]);
  const mast = set(pole, 1, { baseColor: [0.75, 0.75, 0.72] });
  const cloth = set(sock(), 1, { baseColor: [0.86, 0.22, 0.05], emissive: [0.5, 0.12, 0.02] });
  const ring = set(circle(), 1, { baseColor: [0.9, 0.88, 0.8], emissive: [1.4, 1.2, 0.7] });
  const all = [white, red, mast, cloth, ring];
  let there = false;
  const places = new Float32Array(LAMPS.length * 3);
  let of: Field | null = null;
  const pin = new Float32Array(3);

  const clear = (): void => {
    for (const s of all) {
      s.matrices.fill(0);
      s.transforms.write(s.matrices);
    }
    there = false;
  };
  clear();

  return {
    update(_, time): void {
      const aids = beside.aids();
      const lamps = aids.includes("lamps");
      const wind = aids.includes("wind") || lamps;
      const spot = beside.spot();
      if (!lamps && !wind && !spot) {
        if (there) clear();
        return;
      }
      there = true;
      const field = beside.field();
      if (field !== of) {
        of = field;
        LAMPS.forEach((off, i) => {
          const [x, z] = placeOn(field, AIM, off);
          places.set([x, beside.height(x, z) + 0.9, z], i * 3);
        });
        const [x, z] = placeOn(field, SOCK.along, SOCK.off);
        pin.set([x, beside.height(x, z), z]);
      }
      for (const s of all) s.matrices.fill(0);
      const f = sim.floats;
      const [px, py, pz] = [f[Plane.pos]!, f[Plane.pos + 1]!, f[Plane.pos + 2]!];
      if (lamps) {
        const [sin, cos] = [Math.sin(field.heading), Math.cos(field.heading)];
        const away = AIM - ((px - field.x) * sin - (pz - field.z) * cos);
        const n = whites(py - beside.ground(), away);
        for (let i = 0; i < 4; i++) {
          const o = i * 3;
          const far = Math.hypot(places[o]! - px, places[o + 1]! - py, places[o + 2]! - pz);
          // From behind they are dark.
          if (away < 0) continue;
          write(
            i < n ? white.matrices : red.matrices,
            i,
            places[o]!,
            places[o + 1]!,
            places[o + 2]!,
            Math.min(4.2, Math.max(0.45, far * LEAST)),
          );
        }
      }
      if (wind) {
        const [wx, wz] = [f[Plane.wind]!, f[Plane.wind + 2]!];
        const blows = Math.hypot(wx, wz);
        // Larger than life, or nobody sees it from the threshold.
        write(mast.matrices, 0, pin[0]!, pin[1]!, pin[2]!, 1.5);
        const full = Math.min(1, blows / 7);
        write(
          cloth.matrices,
          0,
          pin[0]!,
          pin[1]! + SOCK.high * 1.5 - 0.6,
          pin[2]!,
          1.5,
          Math.atan2(wx, wz) + Math.sin(time * 3.1) * 0.08 * full,
          (1 - full) * 1.35 + Math.sin(time * 5) * 0.04,
        );
      }
      if (spot) write(ring.matrices, 0, field.x, beside.ground() + 0.12, field.z, 9);
      for (const s of all) s.transforms.write(s.matrices);
    },
  };
}
