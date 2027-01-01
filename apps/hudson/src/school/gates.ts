/** The frames in the air that mark a way: the next one bright, some more behind it, those passed gone. */
import type { Engine } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import type { Part } from "../game";
import { type Field, placeOn } from "./fields";
import type { Follow } from "./ways";

/** Frames seen at once. */
const AHEAD = 9;

/** Half width and half height of a frame, metres, for wings and for a rotor. */
const WINGS = [24, 17] as const;
const ROTOR = [10, 7] as const;
/** In a hover taxi, whose frames stand close together just over the grass. */
const TAXI = [4.5, 2.6] as const;
const CLOSE = 20;

export interface Ways {
  /** What is flown now, or null. */
  way(): Follow | null;
  field(): Field;
  /** Of the field, metres above the sea. */
  ground(): number;
  rotor(): boolean;
}

/** A frame of four bars about the middle; it faces along z. */
function frame(): Mesher {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    m.box([s, 0, 0], [0.018, 1.026, 0.012]);
    m.box([0, s, 0], [1, 0.026, 0.012]);
  }
  return m;
}

export function createGates(engine: Engine, ways: Ways): Part {
  const mesh = engine.addMesh(frame().build());
  const set = (count: number, emissive: [number, number, number]) => {
    const transforms = engine.createTransforms(count);
    engine.addBatch({
      mesh,
      material: engine.addMaterial({ baseColor: [0.02, 0.02, 0.02], emissive, roughness: 0.6 }),
      transforms,
      instances: new Uint32Array(Array.from({ length: count }, (_, i) => i)),
      castsShadow: false,
    });
    return { transforms, matrices: new Float32Array(count * 16) };
  };
  const next = set(1, [16, 8.4, 1.6]);
  const rest = set(AHEAD - 1, [4.5, 4.2, 3.6]);
  let shown: Follow | null = null;
  let at = -1;
  /** Places in the city: x, y, z and the direction per frame. Made anew only with a new way. */
  let places = new Float32Array(0);
  let close = false;

  const lay = (follow: Follow): void => {
    const field = ways.field();
    const { points } = follow;
    places = new Float32Array(points.length * 4);
    const [first, second] = points;
    close = !!second && Math.hypot(second[0] - first![0], second[1] - first![1]) < CLOSE;
    points.forEach(([along, off, up], i) => {
      const [x, z] = placeOn(field, along, off);
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      places.set([x, ways.ground() + up, z, field.heading + turn], i * 4);
    });
  };
  const write = (out: Float32Array, slot: number, i: number, half: readonly [number, number]) => {
    const o = slot * 16;
    if (i * 4 >= places.length) return void out.fill(0, o, o + 16);
    const heading = places[i * 4 + 3]!;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    out[o] = c * half[0];
    out[o + 2] = s * half[0];
    out[o + 5] = half[1];
    out[o + 8] = -s * half[0];
    out[o + 10] = c * half[0];
    out[o + 12] = places[i * 4]!;
    out[o + 13] = places[i * 4 + 1]!;
    out[o + 14] = places[i * 4 + 2]!;
    out[o + 15] = 1;
  };
  return {
    update(): void {
      const follow = ways.way();
      if (follow === shown && (follow === null || follow.next === at)) return;
      if (follow && follow !== shown) lay(follow);
      shown = follow;
      at = follow ? follow.next : -1;
      const half = close ? TAXI : ways.rotor() ? ROTOR : WINGS;
      const from = follow ? at : places.length;
      write(next.matrices, 0, from, half);
      for (let k = 1; k < AHEAD; k++) write(rest.matrices, k - 1, from + k, half);
      next.transforms.write(next.matrices);
      rest.transforms.write(rest.matrices);
    },
  };
}
