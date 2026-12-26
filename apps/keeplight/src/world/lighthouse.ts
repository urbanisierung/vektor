/** The tower in the middle of the sea, its turning light and the jetty. */
import { addLight, type Engine, LightKind, type MeshData, type Rgb } from "@vektor/engine";
import { GROUND } from "@vektor/plants";
import { Mesher, type V3 } from "@vektor/shell";
import { HOME, type Land } from "./sites";
import { createSlots } from "./slots";
import { layer } from "./surfaces";

const TOP = 27;
/** Metres over the tower's foot where the lamp burns. */
export const LANTERN = TOP + 3.1;
/** Radius of the wall at a height. */
const wide = (y: number): number => 3.9 - 1.55 * (y / TOP) ** 0.75;
/** Red bands, from and to. */
const BANDS = [
  [6.5, 12],
  [17.5, 23],
] as const;

const wall = (from: number, to: number): (readonly [number, number])[] => {
  const n = Math.max(2, Math.ceil((to - from) / 2));
  return Array.from({ length: n + 1 }, (_, i) => {
    const y = from + ((to - from) * i) / n;
    return [y, wide(y)] as const;
  });
};
const made = (make: (m: Mesher) => void, crease = 35): MeshData => {
  const m = new Mesher();
  make(m);
  return m.build(crease);
};
const spin = (m: Mesher, profile: (readonly [number, number])[], n = 40): void =>
  m.lathe(profile, n, [0, 0, 0], "y");

const white = (): MeshData =>
  made((m) => {
    spin(m, [
      [-3, 4.4],
      [0.25, 4.4],
      [0.5, 4.15],
      [0.8, 4.1],
      [0.8, wide(0.8)],
    ]);
    spin(m, wall(0.8, BANDS[0][0]));
    spin(m, wall(BANDS[0][1], BANDS[1][0]));
    spin(m, wall(BANDS[1][1], TOP));
    // The gallery on its brackets.
    spin(m, [
      [TOP - 1.3, wide(TOP)],
      [TOP - 0.35, 3.3],
      [TOP, 3.45],
      [TOP + 0.12, 3.45],
      [TOP + 0.12, 0.01],
    ]);
    spin(m, [
      [TOP + 0.1, 1.95],
      [TOP + 1.35, 1.95],
      [TOP + 1.45, 2.05],
      [TOP + 1.5, 1.8],
    ]);
  });

const red = (): MeshData =>
  made((m) => {
    for (const [a, b] of BANDS) spin(m, wall(a, b));
    // The dome over the lamp.
    spin(m, [
      [TOP + 4.5, 1.7],
      [TOP + 4.55, 2.25],
      [TOP + 4.75, 2.25],
      [TOP + 5.3, 1.85],
      [TOP + 5.95, 1.1],
      [TOP + 6.25, 0.45],
      [TOP + 6.5, 0.34],
      [TOP + 6.9, 0.34],
      [TOP + 7.2, 0.01],
    ]);
  });

const around = (r: number, y: number, n = 32): V3[] =>
  Array.from({ length: n + 1 }, (_, k): V3 => {
    const a = (k / n) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

const iron = (): MeshData =>
  made((m) => {
    for (const h of [0.45, 0.8, 1.15]) m.pipe(around(3.32, TOP + h), 0.03, 5);
    for (const [x = 0, , z = 0] of around(3.32, 0, 20).slice(1))
      m.pipe(
        [
          [x, TOP + 0.1, z],
          [x, TOP + 1.16, z],
        ],
        0.035,
        5,
      );
    for (const [x = 0, , z = 0] of around(1.9, 0, 10).slice(1))
      m.pipe(
        [
          [x, TOP + 1.45, z],
          [x, TOP + 4.6, z],
        ],
        0.05,
        5,
      );
    m.pipe(around(1.9, TOP + 3, 20), 0.035, 5);
    m.pipe(
      [
        [0, TOP + 7, 0],
        [0, TOP + 9, 0],
      ],
      0.04,
      5,
    );
    // The door, two steps before it, and the frames of the windows.
    m.box([0, 1.95, wide(2) + 0.02], [0.62, 1.15, 0.2], 0.05);
  });

/** Small windows that climb the tower with the stairs. */
const windows = (): MeshData =>
  made((m) => {
    for (let k = 0; k < 6; k++) {
      const y = 5 + k * 3.7;
      const a = 0.5 + k * 1.05;
      const r = wide(y) + 0.02;
      m.box([Math.sin(a) * r, y, Math.cos(a) * r], [0.3, 0.55, 0.12], 0.04, a);
    }
  });

/** The lens: a barrel of glass that catches the flame. */
const lens = (): MeshData =>
  made((m) => {
    const rows: (readonly [number, number])[] = [];
    for (let k = 0; k <= 16; k++) {
      const t = (k / 16) * 2 - 1;
      rows.push([TOP + 3.05 + t * 1.1, 0.95 * Math.sqrt(1 - t * t * 0.72) + (k % 2) * 0.06]);
    }
    spin(m, [[TOP + 1.95, 0.01], ...rows, [TOP + 4.15, 0.01]], 24);
  }, 10);

const jetty = (): MeshData =>
  made((m) => {
    const boards = 34;
    for (let k = 0; k < boards; k++)
      m.box(
        [0, 1.25 + 0.012 * Math.sin(k * 7.1), k * 0.62],
        [1.25, 0.05, 0.28],
        0.012,
        0.012 * Math.sin(k * 3.3),
      );
    for (const x of [-1.1, 1.1]) {
      m.box([x, 1.1, (boards * 0.62) / 2 - 0.3], [0.07, 0.11, (boards * 0.62) / 2], 0.01);
      for (let k = 0; k < 7; k++) {
        const z = 0.4 + k * 3.35;
        m.pipe(
          [
            [x, -8, z],
            [x, k % 3 ? 1.3 : 2.1, z],
          ],
          0.13,
          8,
        );
      }
    }
  }, 30);

export interface Lighthouse {
  /** 0..1: how much of everything is remembered; the light reaches farther with it. */
  strength: number;
  update(time: number): void;
}

/** `beams` of the engine that it writes, from index 0 on. */
export const HOUSE_BEAMS = 2;

export function createLighthouse(engine: Engine, home: Land): Lighthouse {
  const y = home.height(0, 0) - 0.3;
  const slots = createSlots(engine, 1);
  slots.put(0, 0, y, 0, 0.4, 1);
  slots.flush();
  const pier = createSlots(engine, 1);
  pier.put(0, HOME.jetty.x, 0.25, 52, 0, 1);
  pier.flush();
  const add = (
    mesh: MeshData,
    material: Parameters<Engine["addMaterial"]>[0],
    at = slots,
    far = 5000,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial(material),
      transforms: at.transforms,
      instances: at.all,
      far,
    });
  };
  const chalk = { roughness: 1, layer: layer("chalk"), tiling: 1 / GROUND.layers["chalk"]! };
  add(white(), { ...chalk, baseColor: [1.5, 1.48, 1.44] });
  add(red(), { ...chalk, baseColor: [0.85, 0.09, 0.055] });
  add(iron(), { baseColor: [0.045, 0.05, 0.055], roughness: 0.5, metallic: 0.8 }, slots, 700);
  add(windows(), { baseColor: [0.3, 0.2, 0.1], emissive: [5, 2.6, 0.9] });
  add(lens(), { baseColor: [0.7, 0.6, 0.4], roughness: 0.15, emissive: [26, 19, 10] });
  add(
    jetty(),
    { baseColor: [0.62, 0.55, 0.46], roughness: 1, layer: layer("pinebark"), tiling: 1.2 },
    pier,
    900,
  );

  const height = y + LANTERN;
  const { data } = engine.beams;
  const glow: Rgb = [30, 21, 11];
  const lamp = {
    kind: LightKind.point,
    position: [0, height, 0],
    direction: [0, -1, 0],
    color: glow,
    range: 34,
  } as const;
  const door = {
    kind: LightKind.point,
    position: [1.9, y + 3.4, 4.6],
    direction: [0, -1, 0],
    color: [16, 8.4, 3],
    range: 15,
  } as const;
  return {
    strength: 0.4,
    update(time) {
      const angle = time * 0.42;
      const reach = 230 + 330 * this.strength;
      for (let k = 0; k < HOUSE_BEAMS; k++) {
        const a = angle + k * Math.PI;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        const o = k * 12;
        data[o] = x * 1.6;
        data[o + 1] = height;
        data[o + 2] = z * 1.6;
        data[o + 3] = 1.7;
        data[o + 4] = x * reach;
        data[o + 5] = height - reach * 0.03;
        data[o + 6] = z * reach;
        data[o + 7] = 1;
        data[o + 8] = 0.3;
        data[o + 9] = 0.235;
        data[o + 10] = 0.13;
        data[o + 11] = 0;
      }
      addLight(engine.lights, lamp);
      addLight(engine.lights, door);
    },
  };
}
