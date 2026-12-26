/** Traffic lights of New York: yellow heads on arms over the road, two at every junction, and their glow on the wet asphalt. */
import { Light, lightAt, Word } from "@vektor/greenwave-wasm";
import { Mesher, type V3 } from "@vektor/shell";
import { placeAt } from "../course/course";
import { type Part, shine, type Stage } from "../part";
import { wide } from "./along";

/** The masts stand behind the junction, as they do there. */
const BEHIND = 7;
const ARM = 4.2;
const HIGH = 5.4;
/** Larger than life: it is read at 250 km/h. */
const LAMP = 0.21;
/** Heights of red, amber and green over the middle of the head. */
const ROWS = [0.5, 0, -0.5] as const;
const GLOW = [
  [30, 1, 0.6],
  [26, 11, 0.6],
  [1.5, 34, 11],
] as const;

/** The left one, as a driver sees it: facing +z, the road to its right. */
function mast(): { steel: Mesher; yellow: Mesher; dark: Mesher } {
  const [steel, yellow, dark] = [new Mesher(), new Mesher(), new Mesher()];
  steel.pipe(
    [
      [0, 0, 0],
      [0, HIGH + 0.75, 0],
    ],
    0.1,
    10,
  );
  steel.pipe(
    [
      [0, HIGH + 0.2, 0],
      [ARM * 0.5, HIGH + 0.75, 0],
      [ARM, HIGH + 0.8, 0],
    ],
    0.05,
    8,
  );
  steel.box([0, 0.25, 0], [0.2, 0.25, 0.2], 0.04);
  for (const [x, y] of [
    [ARM, HIGH],
    [0, HIGH - 1.9],
  ] as const) {
    yellow.box([x, y, 0.05], [0.28, 0.82, 0.16], 0.05);
    dark.box([x, y, 0.06], [0.42, 0.98, 0.02], 0.02);
    for (const row of ROWS) {
      // The hood over each lamp.
      const hood = Array.from({ length: 9 }, (_, i) => Math.PI * (i / 8));
      const rows = [0.2, 0.42].map((z) =>
        hood.map((a): V3 => [
          x + Math.cos(a) * LAMP * 1.12,
          y + row + Math.sin(a) * LAMP * 1.12,
          z,
        ]),
      );
      // Seen from outside and from below.
      yellow.grid(rows);
      dark.grid(rows.toReversed());
    }
  }
  return { steel, yellow, dark };
}

function lamps(): Mesher {
  const m = new Mesher();
  for (const [x, y] of [
    [ARM, HIGH],
    [0, HIGH - 1.9],
  ] as const) {
    const ring = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
    m.face(
      ring.map((a) => [x + Math.cos(a) * LAMP, y + Math.sin(a) * LAMP, 0.23]),
      [0, 0, 1],
    );
  }
  return m;
}

export function createSignals({ engine, course, late, sim }: Stage): Part {
  const count = course.signals.length;
  const heads = engine.createTransforms(count * 2);
  const still = new Float32Array(count * 32);
  /** Where the light comes from, two a junction. */
  const from = new Float32Array(count * 6);
  course.signals.forEach((signal, i) => {
    const s = Math.min(course.length - 1, signal.s + BEHIND);
    const [x, y, z, way] = placeAt(course, s, [0, 0, 0, 0]);
    const half = wide(course, s) + 0.45;
    for (const side of [0, 1]) {
      const out = side ? half : -half;
      const [px, pz] = [x - Math.cos(way) * out, z + Math.sin(way) * out];
      // Facing back along the course; the right one is made in a mirror.
      const [c, n] = [-Math.cos(way), -Math.sin(way)];
      const flip = side ? -1 : 1;
      still.set([c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, px, y, pz, 1], (i * 2 + side) * 16);
      from.set(
        [px + c * flip * ARM + n * 0.6, y + HIGH, pz - n * flip * ARM + c * 0.6],
        (i * 2 + side) * 3,
      );
    }
  });
  heads.write(still);
  const instances = [0, 1].map((side) =>
    Uint32Array.from({ length: count }, (_, i) => i * 2 + side),
  );
  const mirror = (m: Mesher): Mesher => {
    const out = new Mesher();
    out.append(m, undefined, true);
    return out;
  };
  const { steel, yellow, dark } = mast();
  const materials = [
    [steel, engine.addMaterial({ baseColor: [0.16, 0.17, 0.17], roughness: 0.5, metallic: 0.6 })],
    [yellow, engine.addMaterial({ baseColor: [0.62, 0.36, 0.02], roughness: 0.45 })],
    [dark, engine.addMaterial({ baseColor: [0.01, 0.01, 0.01], roughness: 0.6 })],
  ] as const;
  for (const [mesh, material] of materials)
    for (const side of [0, 1] as const)
      engine.addBatch({
        mesh: engine.addMesh((side ? mirror(mesh) : mesh).build(35)),
        material,
        transforms: heads,
        instances: instances[side]!,
        castsShadow: false,
      });

  // Per junction and side three lamps; those that are off have no size.
  const burning = engine.createTransforms(count * 6);
  const matrices = new Float32Array(count * 6 * 16);
  const lamp = engine.addMesh(lamps().build());
  const lampRight = engine.addMesh(mirror(lamps()).build());
  const colours = [
    [22, 0.5, 0.25],
    [24, 9, 0.4],
    [0.9, 26, 8],
  ] as const;
  colours.forEach((emissive, colour) => {
    const material = engine.addMaterial({ baseColor: [0.05, 0.05, 0.05], emissive: [...emissive] });
    for (const side of [0, 1] as const)
      engine.addBatch({
        mesh: side ? lampRight : lamp,
        material,
        transforms: burning,
        instances: Uint32Array.from({ length: count }, (_, i) => (i * 2 + side) * 3 + colour),
        castsShadow: false,
      });
  });
  const shown = new Int8Array(count).fill(-1);
  return {
    update() {
      const tick = sim.words[Word.race]!;
      let changed = false;
      for (let i = 0; i < count; i++) {
        const light = lightAt(late[i]!, tick);
        if (light === shown[i]) continue;
        shown[i] = light;
        changed = true;
        for (let side = 0; side < 2; side++)
          for (let colour = 0; colour < 3; colour++) {
            const to = ((i * 2 + side) * 3 + colour) * 16;
            const on = colour === light ? 1 : 0;
            for (let k = 0; k < 16; k++) matrices[to + k] = still[(i * 2 + side) * 16 + k]! * on;
            matrices[to + 13] = matrices[to + 13]! + on * ROWS[colour]!;
          }
      }
      if (changed) burning.write(matrices);
      const next = sim.words[Word.next]!;
      for (let i = Math.max(0, next - 1); i < Math.min(count, next + 4); i++) {
        const light = shown[i]!;
        const [r, g, b] = GLOW[light as 0 | 1 | 2];
        const dim = light === Light.green ? 1 : 0.7;
        for (let side = 0; side < 2; side++) {
          const o = (i * 2 + side) * 3;
          shine(engine.lights, from[o]!, from[o + 1]!, from[o + 2]!, 24, r * dim, g * dim, b * dim);
        }
      }
    },
  };
}
