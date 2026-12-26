/** Who moves in as the islands get brighter: boats, sheep, and fireflies wherever one flies. */
import type { Engine, MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { hills } from "./noise";
import type { Land } from "./sites";
import { createSlots } from "./slots";

const SHEEP = 9;
const BOATS = 2;
const FLIES = 70;
/** Fireflies live in a box of this half size around the camera, and wrap around in it. */
const NEAR = 24;

const built = (make: (m: Mesher) => void, crease = 40): MeshData => {
  const m = new Mesher();
  make(m);
  return m.build(crease);
};

/** Lying in the grass, asleep. +x is ahead. */
const wool = (): MeshData =>
  built((m) => {
    const rows = 7;
    m.grid(
      Array.from({ length: rows + 1 }, (_, r) => {
        const t = r / rows;
        const x = 0.62 - t * 1.24;
        const radius = Math.sqrt(Math.max(0, 1 - ((t - 0.5) * 2) ** 2)) ** 0.8;
        return Array.from({ length: 12 }, (_u, k): V3 => {
          const a = (k / 12) * Math.PI * 2;
          const curl = 1 + 0.07 * Math.sin(k * 2.7 + r * 4.1);
          return [x, 0.3 + Math.sin(a) * 0.33 * radius * curl, Math.cos(a) * 0.38 * radius * curl];
        });
      }),
      true,
    );
  }, 80);
const face = (): MeshData =>
  built((m) => {
    m.box([0.72, 0.5, 0], [0.17, 0.12, 0.1], 0.05);
    m.box([0.6, 0.58, 0.14], [0.04, 0.03, 0.09], 0.01);
    m.box([0.6, 0.58, -0.14], [0.04, 0.03, 0.09], 0.01);
  });

/** Seven metres long, x ahead, with a lantern at the mast. */
const hull = (): MeshData =>
  built((m) => {
    const ribs = 10;
    const rows = Array.from({ length: ribs + 1 }, (_, r): V3[] => {
      const t = r / ribs;
      const x = -3.4 + 7 * t;
      const w =
        1.15 *
        Math.sqrt(Math.max(0.02, 1 - Math.max(0, t * 1.18 - 0.42) ** 2 * 3)) *
        (0.82 + 0.18 * Math.min(1, t * 4));
      const top = 0.75 + 0.5 * t * t;
      return [
        [x, top, -w],
        [x, 0.1, -w * 0.85],
        [x, -0.5, -w * 0.2],
        [x, -0.5, w * 0.2],
        [x, 0.1, w * 0.85],
        [x, top, w],
        [x, top - 0.12, w * 0.9],
        [x, 0.35, w * 0.6],
        [x, 0.35, -w * 0.6],
        [x, top - 0.12, -w * 0.9],
      ];
    });
    m.grid(rows, true);
    m.face(rows[0]!, [-1, 0, 0]);
    m.pipe(
      [
        [0.6, 0.2, 0],
        [0.6, 8.2, 0],
      ],
      0.07,
      6,
    );
    m.pipe(
      [
        [0.55, 1.6, 0],
        [-3.1, 1.75, 0],
      ],
      0.05,
      6,
    );
  }, 30);
const cloth = (): MeshData =>
  built((m) => {
    const main: V3[][] = [];
    for (let r = 0; r <= 6; r++) {
      const t = r / 6;
      main.push(
        Array.from({ length: 5 }, (_, k): V3 => {
          const u = k / 4;
          return [
            0.5 - 3.5 * (1 - t) * u,
            1.7 + 6.3 * t,
            0.55 * Math.sin(u * Math.PI) * (1 - t * 0.7),
          ];
        }),
      );
    }
    m.grid(main);
    m.grid(main.map((row) => row.toReversed()));
    const jib: V3[] = [
      [3.4, 1.4, 0],
      [0.9, 1.5, 0.25],
      [0.7, 7.2, 0],
    ];
    m.tri(jib[0]!, jib[1]!, jib[2]!);
    m.tri(jib[0]!, jib[2]!, jib[1]!);
  }, 60);
const ball = (y: number, r: number): MeshData =>
  built(
    (m) =>
      m.lathe(
        [
          [y - r, 0.001],
          [y - r * 0.6, r * 0.8],
          [y + r * 0.2, r],
          [y + r, 0.001],
        ],
        6,
        [0, 0, 0],
        "y",
      ),
    60,
  );

export interface Life {
  /** `glow`: the island's mean brightness. Sheep from a fifth of it on, boats from two fifths. */
  put(slot: number, land: Land, sunk: number, glow: number): void;
  clear(slot: number): void;
  flush(): void;
  update(time: number, height: (x: number, z: number) => number): void;
}

export function createLife(engine: Engine, lands: number): Life {
  const flock = createSlots(engine, lands * SHEEP);
  const fleet = createSlots(engine, lands * BOATS);
  const flies = createSlots(engine, FLIES);
  const add = (
    slots: typeof flock,
    mesh: MeshData,
    material: Parameters<Engine["addMaterial"]>[0],
    far: number,
    near = 0,
    castsShadow = false,
  ): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial(material),
      transforms: slots.transforms,
      instances: slots.all,
      near,
      far,
      castsShadow,
    });
  };
  add(flock, wool(), { baseColor: [0.72, 0.69, 0.62], roughness: 1 }, 180, 0, true);
  add(flock, face(), { baseColor: [0.06, 0.055, 0.05], roughness: 0.9 }, 90);
  add(fleet, hull(), { baseColor: [0.1, 0.17, 0.22], roughness: 0.4 }, 900, 0, true);
  add(
    fleet,
    cloth(),
    { baseColor: [0.75, 0.68, 0.55], roughness: 1, translucency: 0.6 },
    1200,
    0,
    true,
  );
  const lantern = { baseColor: [0.4, 0.3, 0.2], emissive: [9, 5, 1.9] } as const;
  add(fleet, ball(2.3, 0.16), lantern, 150);
  add(fleet, ball(2.6, 0.7), lantern, 2200, 150);
  add(flies, ball(0, 0.035), { baseColor: [0.2, 0.3, 0.1], emissive: [3.2, 4.6, 0.9] }, 70);

  const sailing: ({ x: number; z: number; r: number; speed: number; at: number } | undefined)[] =
    [];
  return {
    put(slot, land, sunk, glow) {
      const sheep = glow < 0.2 ? 0 : Math.ceil(land.sheep.length * Math.min(1, glow * 1.25));
      for (let k = 0; k < SHEEP; k++) {
        const s = k < sheep ? land.sheep[k] : undefined;
        if (s) flock.put(slot * SHEEP + k, s.x, s.y - 0.05 - sunk, s.z, s.yaw, 0.85 + 0.04 * k);
        else flock.clear(slot * SHEEP + k);
      }
      for (let k = 0; k < BOATS; k++) {
        const i = slot * BOATS + k;
        if (glow < 0.4 + 0.35 * k || !land.lamps.length) {
          sailing[i] = undefined;
          fleet.clear(i);
        } else
          sailing[i] ??= {
            x: land.x,
            z: land.z,
            r: 137 + 9 * k,
            speed: (k ? -1 : 1) * 0.017,
            at: slot * 2.4 + k * 2,
          };
      }
    },
    clear(slot) {
      for (let k = 0; k < SHEEP; k++) flock.clear(slot * SHEEP + k);
      for (let k = 0; k < BOATS; k++) {
        sailing[slot * BOATS + k] = undefined;
        fleet.clear(slot * BOATS + k);
      }
    },
    flush() {
      flock.flush();
    },
    update(time, height) {
      for (let i = 0; i < sailing.length; i++) {
        const b = sailing[i];
        if (!b) continue;
        const a = b.at + time * b.speed;
        const [x, z] = [b.x + Math.cos(a) * b.r, b.z + Math.sin(a) * b.r];
        const rock = 0.08 * Math.sin(time * 1.1 + i * 2);
        fleet.put(i, x, rock, z, -a - (Math.PI / 2) * Math.sign(b.speed), 1);
      }
      fleet.flush();
      const [cx = 0, cy = 0, cz = 0] = engine.camera.position;
      for (let i = 0; i < FLIES; i++) {
        const wander = time * 0.35 + i * 13.7;
        const px = i * 17.31 + 2.6 * hills(wander, i, 1);
        const pz = i * 29.77 + 2.6 * hills(wander, i, 2);
        const x = px + Math.round((cx - px) / (2 * NEAR)) * 2 * NEAR;
        const z = pz + Math.round((cz - pz) / (2 * NEAR)) * 2 * NEAR;
        const ground = height(x, z);
        const on = Math.max(0, Math.sin(time * (0.7 + (i % 5) * 0.13) + i * 1.9));
        if (ground < 2 || cy - ground > 45) flies.clear(i);
        else flies.put(i, x, ground + 0.7 + 1.1 * (1 + hills(wander, i, 3)), z, 0, 0.2 + on);
      }
      flies.flush();
    },
  };
}
