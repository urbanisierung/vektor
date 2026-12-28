/**
 * The Quarry: a hall that masons have left, and paintings as large as its walls. They lie on the stone in tiles. When
 * the next one comes the tiles let go and fly, and it is there behind them.
 */
import { type Batch, isLean, LightKind, type MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import { SHEETS } from "../art/sizes";
import type { Block } from "../build/things";
import { type Lamp, random } from "../look/kit";
import type { Recipe } from "./floors";
import type { Stop } from "../art/hang";
import { fbm, pose, type Tools, wallStop } from "./place";

/** Half the hall, and how high the paintings go. The walls are whole numbers of tiles. */
const HALL = { x: 13, z: 19.5, high: 11, roof: 13.4 } as const;
const COLS = 12;
const ROWS = 5;
const TILE = { w: (2 * HALL.x) / COLS, h: HALL.high / ROWS } as const;
/** Pillars: two tiles wide on each side. */
const PILLAR = { x: 6.2, z: 7, half: TILE.w } as const;
const LIFT = { at: [0, 0, HALL.z + 0.55], yaw: Math.PI } as const;
/** Seconds that a painting stays; metres per second at which the change runs through the hall; seconds a tile flies. */
const STAY = 48;
const FRONT = 11;
const FLIGHT = 2.1;
/** How bright they are. */
const GLOW = 3.9;
/** Metres between the paintings and the stone. */
const BACK = 0.3;
/** A round slab of light in the middle: who steps on it calls the next painting. */
const SPOT = 1.05;

const SAAM = "American Art Museum";
const FREER = "National Museum of Asian Art";
const OIL = "Oil on canvas";

/** `up`: metres of the painting that are lost above the walls, or a seam between its tiles would cross ours. */
const SHOWN: readonly { sheet: string; up: number; work: Work }[] = [
  {
    sheet: "moran-canyon",
    up: 0.83,
    work: {
      id: "moran-canyon-quarry",
      title: "The Grand Canyon of the Yellowstone",
      artist: "Thomas Moran",
      year: "1893–1901",
      medium: `${OIL}, thrown on stone, 26 metres wide`,
      museum: SAAM,
      text: "Moran made his canyon more than four metres wide so that people in Washington would feel small. In the museum that works quite well. Here he has twenty-six metres, and real rock under it. Walk up to it until you see nothing else, as they did in 1901, when many had never seen a mountain. Then step on the light in the middle of the hall.",
    },
  },
  {
    sheet: "waves",
    up: 0.02,
    work: {
      id: "waves-quarry",
      title: "Waves at Matsushima, left screen",
      artist: "Tawaraya Sōtatsu",
      year: "17th century",
      medium: "Ink, colour, gold and silver on paper, thrown on stone",
      museum: FREER,
      text: "The screens stood on the floor of a room without chairs, and those who sat before them had the sea at eye level. Then you should have it, too. Look down: the floor is wet, and the gold goes on under your feet. The black in the clouds was silver when Sōtatsu painted it. It has had four hundred years to turn into night.",
    },
  },
  {
    sheet: "bognor",
    up: 1.4,
    work: {
      id: "bognor-quarry",
      title: "Nocturne: Blue and Silver, Bognor",
      artist: "James McNeill Whistler",
      year: "1871–1876",
      medium: `${OIL}, thrown on stone`,
      museum: FREER,
      text: "Four fishing boats, a beach, the last light. Whistler let himself be rowed out at night, looked, turned his back, and said aloud what he had seen until he knew it by heart. The next day he painted it from memory, with colour so thin that he called it a sauce. At this size you stand in the water with him, and can hear that it is quiet.",
    },
  },
  {
    sheet: "flowers",
    up: 0.6,
    work: {
      id: "flowers-quarry",
      title: "Trees and flowers, a pair of screens",
      artist: "School of Sōtatsu",
      year: "17th century",
      medium: "Ink, colour and gold on paper, thrown on stone",
      museum: FREER,
      text: "Every flower here blooms, although in a garden they never would at the same time. The painter has put a whole year side by side on gold, so that nobody has to wait. You are as tall as a beetle in it now. Beetles have a good life in this picture.",
    },
  },
  {
    sheet: "aurora",
    up: 3.2,
    work: {
      id: "aurora-quarry",
      title: "Aurora Borealis",
      artist: "Frederic Edwin Church",
      year: "1865",
      medium: `${OIL}, thrown on stone`,
      museum: SAAM,
      text: "Three places in this house show this painting, and this is the one in which it is as big as it wants to be. The ship in the ice is as long as you are tall now, and so you notice the light in its window. Quarries are a good place for it: below ground it is always polar night.",
    },
  },
];

/** A tile's place: its middle, the way it faces, and which tile of the painting lies on it. */
interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
  col: number;
  row: number;
  mirrored: boolean;
}

/** Every place in the hall, wall by wall. `from`: the column of the painting that it begins with, from its left. */
function places(): Place[] {
  const all: Place[] = [];
  const face = (
    x: number,
    z: number,
    yaw: number,
    cols: number,
    from: number,
    door = false,
  ): void => {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    for (let i = 0; i < cols; i++)
      for (let row = 0; row < ROWS; row++) {
        const u = (i - (cols - 1) / 2) * TILE.w;
        // The lift is in the middle of its wall.
        if (door && Math.abs(u) < TILE.w && row >= ROWS - 2) continue;
        const k = from + i;
        const turn = Math.floor(k / COLS);
        const col = k - turn * COLS;
        const mirrored = turn % 2 !== 0;
        all.push({
          x: x + c * u,
          y: HALL.high - (row + 0.5) * TILE.h,
          z: z - s * u,
          yaw,
          col: mirrored ? COLS - 1 - col : col,
          row,
          mirrored,
        });
      }
  };
  const long = Math.round((2 * HALL.z) / TILE.w);
  face(0, -HALL.z, 0, COLS, 0);
  face(HALL.x, 0, -Math.PI / 2, long, COLS);
  face(-HALL.x, 0, Math.PI / 2, long, -long);
  face(0, HALL.z, Math.PI, COLS, 0, true);
  let k = 2;
  for (const x of [-PILLAR.x, PILLAR.x])
    for (const z of [-PILLAR.z, PILLAR.z])
      for (let side = 0; side < 4; side++) {
        const yaw = (side * Math.PI) / 2;
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
        face(x + s * PILLAR.half, z + c * PILLAR.half, yaw, 2, (k += 5) % 11);
      }
  return all;
}

/** One tile of the painting, its middle at the origin, facing +z: `uv` from its left and top to its right and bottom. */
function tile([s0, t0, s1, t1]: readonly [number, number, number, number]): MeshData {
  const [w, h] = [TILE.w / 2, TILE.h / 2];
  // prettier-ignore
  return {
    vertices: new Float32Array([
      -w, -h, 0, 0, 0, 1, s0, t1,
      w, -h, 0, 0, 0, 1, s1, t1,
      w, h, 0, 0, 0, 1, s1, t0,
      -w, h, 0, 0, 0, 1, s0, t0,
    ]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  };
}

async function build({ kit, stream }: Tools) {
  const { engine } = kit;
  const { environment } = engine;
  const lean = isLean(engine.context.quality.tier);
  Object.assign(environment, {
    night: 0,
    sky: 0,
    ambient: [0.022, 0.021, 0.02],
    fogColor: [0.02, 0.018, 0.015],
    fogDensity: 0.006,
    exposure: 1.15,
    clouds: 0,
  });
  environment.sun = { direction: [0, 1, 0], color: [0, 0, 0] };
  const stone = kit.tex("hewn", [0.075, 0.068, 0.058]);
  const roof = kit.tex("hewn", [0.07, 0.064, 0.056]);
  const cut = kit.tex("hewn", [0.12, 0.108, 0.09]);
  const metal = kit.shared({ baseColor: [0.012, 0.012, 0.013], roughness: 0.5 });
  const { x: X, z: Z, high: H, roof: R } = HALL;

  // Water, a finger deep, on black stone.
  kit.flat(kit.shared({ baseColor: [0.006, 0.006, 0.007], roughness: 0.055 }), -1, false).face(
    [
      [-X - 1, 0, -Z - 1],
      [X + 1, 0, -Z - 1],
      [X + 1, 0, Z + 1],
      [-X - 1, 0, Z + 1],
    ],
    [0, 1, 0],
  );
  engine.setMirror({ height: 0, min: [-X - 1, -Z - 1], max: [X + 1, Z + 1] });

  const rock = kit.flat(stone, -1);
  const solids: Block[] = [{ min: [-40, -1, -40], max: [40, 0, 40] }];
  /** The stone stays well behind the paintings, or both would flicker in the reflection. */
  const wall = (min: V3, max: V3, back = BACK): void => {
    rock.box(
      [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      [(max[0] - min[0]) / 2 - back, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2 - back],
    );
    solids.push({ min, max });
  };
  const top = R + 3;
  wall([-X - 1, 0, -Z - 1], [X + 1, top, -Z]);
  wall([X, 0, -Z], [X + 1, top, Z + 1]);
  wall([-X - 1, 0, -Z], [-X, top, Z + 1]);
  // The wall with the lift, which stands a step back in its niche.
  const niche = TILE.w;
  wall([-X, 0, Z], [-niche, top, Z + 1]);
  wall([niche, 0, Z], [X, top, Z + 1]);
  wall([-niche, 2 * TILE.h, Z], [niche, top, Z + 1]);
  for (const s of [-1, 1]) {
    // The edge of the niche, which hides what is behind the tiles.
    rock.box([s * (niche - 0.1), TILE.h, Z + 0.28], [0.1, TILE.h, 0.3]);
    wall([s > 0 ? 1.13 : -niche, 0, Z + 0.55], [s > 0 ? niche : -1.13, 2 * TILE.h, Z + 1], 0);
  }
  rock.box([0, 2 * TILE.h + 0.1, Z + 0.28], [niche, 0.1, 0.3]);
  rock.box([0, (2.72 + 2 * TILE.h) / 2, Z + 0.8], [niche, (2 * TILE.h - 2.72) / 2, 0.2]);
  for (const x of [-PILLAR.x, PILLAR.x])
    for (const z of [-PILLAR.z, PILLAR.z]) {
      const { half } = PILLAR;
      wall([x - half, 0, z - half], [x + half, top, z + half]);
      // They left more stone at the top, step by step, or the roof would have come down.
      for (const [k, y] of [
        [0.28, H + 0.05],
        [0.62, H + 0.75],
        [1.05, H + 1.5],
      ] as const)
        rock.box([x, (y + top) / 2, z], [half + k, (top - y) / 2, half + k], 0.02);
    }
  // A ledge where the paintings end, and a roof from which blocks have been sawn.
  for (const s of [-1, 1]) {
    rock.box([0, (H + top) / 2 + 0.05, s * (Z - 0.2)], [X, (top - H) / 2, 0.24], 0.02);
    rock.box([s * (X - 0.2), (H + top) / 2 + 0.05, 0], [0.24, (top - H) / 2, Z], 0.02);
  }
  const rnd = random(12);
  const [nx, nz] = [9, 13];
  const above = kit.flat(roof, -1);
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const y = R + Math.round((fbm(i * 0.45, k * 0.45, 3, 2) + 0.35) * 4) * 0.42 + rnd() * 0.05;
      const [hx, hz] = [X / nx, Z / nz];
      above.box([(i + 0.5) * 2 * hx - X, y + 1.6, (k + 0.5) * 2 * hz - Z], [hx, 1.6, hz], 0.015);
    }

  // A kerb between the paintings and the water.
  const kerb = kit.flat(metal, -1);
  for (const s of [-1, 1]) {
    kerb.box([s * (X - 0.04), 0.03, 0], [0.05, 0.03, Z]);
    if (s < 0) kerb.box([0, 0.03, -Z + 0.04], [X, 0.03, 0.05]);
    else
      for (const k of [-1, 1])
        kerb.box([(k * (X + niche)) / 2, 0.03, Z - 0.04], [(X - niche) / 2, 0.03, 0.05]);
  }
  for (const x of [-PILLAR.x, PILLAR.x])
    for (const z of [-PILLAR.z, PILLAR.z])
      kerb.box([x, 0.03, z], [PILLAR.half + 0.07, 0.03, PILLAR.half + 0.07]);

  // Blocks that nobody has fetched.
  for (const [x, z, w, h, d, yaw] of [
    [-10.9, -14.6, 1.5, 0.9, 1, 0.08],
    [-11.3, -12.9, 0.8, 0.5, 0.6, -0.2],
    [10.8, 14.2, 1.3, 0.5, 1.7, 0.1],
    [10.9, 14.4, 0.9, 1, 0.8, -0.14],
    [0, -12.4, 2.4, 0.46, 0.7, 0],
    [-2.6, 1.6, 1.3, 0.46, 0.62, 0.7],
    [2.9, -1.3, 1.3, 0.46, 0.62, 0.65],
    [-6.2, 12.6, 1.6, 0.46, 0.65, 0.04],
    [10.6, -3.2, 1.1, 0.46, 0.7, 1.5],
    [11.4, -16.9, 1.1, 1.5, 1.2, 0.12],
  ] as const) {
    const y = h === 1 ? 1 : h / 2;
    kit.flat(cut, -1).box([x, h === 1 ? 1 : y, z], [w / 2, h / 2, d / 2], 0.02, yaw);
    solids.push({
      min: [x - w / 2, (h === 1 ? 1 : y) - h / 2, z - d / 2],
      max: [x + w / 2, (h === 1 ? 1 : y) + h / 2, z + d / 2],
      yaw,
    });
  }

  // The slab of light in the middle.
  const glow = kit.shared({
    baseColor: [0.3, 0.28, 0.24],
    roughness: 0.4,
    emissive: [3.4, 2.9, 2.1],
  });
  kit.round(cut, -1).lathe(
    [
      [0, SPOT + 0.12],
      [0.05, SPOT + 0.1],
      [0.05, SPOT],
    ],
    72,
    [0, 0, 0],
    "y",
  );
  kit.round(glow, -1, false).lathe(
    [
      [0.05, SPOT],
      [0.045, SPOT - 0.05],
    ],
    72,
    [0, 0, 0],
    "y",
  );
  kit.round(metal, -1, false).lathe(
    [
      [0.045, SPOT - 0.05],
      [0.045, 0],
    ],
    72,
    [0, 0, 0],
    "y",
  );
  solids.push({ min: [-0.8, 0, -0.8], max: [0.8, 0.045, 0.8] });

  // Projectors under the roof, and the light in the dust before them.
  const eyes: { from: V3; to: V3 }[] = [];
  for (const [x, z, tx, tz] of [
    [-2.6, -4.4, -6, -Z],
    [2.6, -4.4, 6, -Z],
    [2.4, 0, X, 1],
    [-2.4, 0, -X, -1],
    [2.6, 4.4, X, 14],
    [-2.6, 4.4, -X, 14],
    [2.4, 11.2, 7, Z],
    [-2.4, 11.2, -7, Z],
  ] as const) {
    const y = H + 0.35;
    const yaw = Math.atan2(tx - x, tz - z);
    kit.flat(metal, -1).box([x, y, z], [0.24, 0.13, 0.32], 0.02, yaw);
    kit.round(metal, -1).pipe(
      [
        [x, y, z],
        [x, R + 1, z],
      ],
      0.03,
      8,
    );
    const l = Math.hypot(tx - x, tz - z);
    const [dx, dz] = [(tx - x) / l, (tz - z) / l];
    kit
      .round(
        kit.shared({ baseColor: [0, 0, 0], roughness: 0.2, emissive: [40, 38, 34] }),
        -1,
        false,
      )
      .pipe(
        [
          [x + dx * 0.31, y, z + dz * 0.31],
          [x + dx * 0.35, y, z + dz * 0.35],
        ],
        0.06,
        16,
      );
    eyes.push({ from: [x + dx * 0.4, y, z + dz * 0.4], to: [tx, 4.5, tz] });
  }
  // Lamps that graze the walls, so that one sees what the paintings lie on.
  for (const [x, z, dx, dz] of [
    [-6.5, -Z + 1.3, 0, -0.22],
    [0, -Z + 1.3, 0, -0.22],
    [6.5, -Z + 1.3, 0, -0.22],
    [X - 1.3, -11, 0.22, 0],
    [X - 1.3, 0, 0.22, 0],
    [X - 1.3, 11, 0.22, 0],
    [-X + 1.3, -11, -0.22, 0],
    [-X + 1.3, 0, -0.22, 0],
    [-X + 1.3, 11, -0.22, 0],
  ] as const)
    kit.lamp(
      {
        kind: LightKind.spot,
        position: [x, H + 0.7, z],
        direction: [dx, -0.975, dz],
        color: [9, 8.5, 7.6],
        range: 17,
        outer: 0.75,
        inner: 0.15,
      },
      -1,
    );
  /** The paintings' own light on roof, blocks and water. */
  const shine: Lamp[] = [];
  for (const x of [-1, 1])
    for (const z of [-1, 0, 1])
      shine.push(
        kit.lamp(
          {
            kind: LightKind.point,
            position: [x * (z ? 1.8 : 8.6), 6.6, z * 12.5],
            direction: [0, -1, 0],
            color: [1, 1, 1],
            range: 16,
          },
          -1,
        ),
      );

  // The paintings. Each has a tile for every place; one of them shows, the others are nothing.
  const spots = places();
  const n = spots.length;
  const instances = new Map<string, number[]>();
  spots.forEach(({ col, row, mirrored }, i) => {
    const key = `${col}:${row}:${mirrored}`;
    const list = instances.get(key);
    if (list) list.push(i);
    else instances.set(key, [i]);
  });
  const weave = lean ? undefined : { layer: kit.surfaces.indexOf("hewn"), tiling: 1 / 5 };
  const shown = lean ? SHOWN.slice(0, 4) : SHOWN;
  const paintings = await Promise.all(
    shown.map(async ({ sheet, up, work }) => {
      const { grid, size, mean } = SHEETS[sheet]!;
      const transforms = engine.createTransforms(n);
      const data = new Float32Array(n * 16);
      for (let i = 0; i < n; i++) data[i * 16 + 15] = 1;
      const materials = Array.from({ length: grid[0] * grid[1] }, () =>
        engine.addMaterial({
          // Light on stone: the joints and the strokes of the pick stay dark in it.
          baseColor: [0.36, 0.35, 0.33],
          emissive: [GLOW, GLOW, GLOW],
          lit: true,
          roughness: 0.8,
          picture: kit.blank,
          ...weave,
        }),
      );
      const high = (2 * X * size[1]) / size[0];
      const [cw, ch] = [(2 * X) / grid[0], high / grid[1]];
      const batches: Batch[] = [];
      for (const [key, list] of instances) {
        const [c, r, mirrored] = key.split(":");
        const [left, over] = [Number(c) * TILE.w, up + Number(r) * TILE.h];
        const col = Math.floor((left + 0.01) / cw);
        const row = Math.floor((over + 0.01) / ch);
        const [s0, s1] = [left / cw - col, (left + TILE.w) / cw - col];
        const [t0, t1] = [over / ch - row, (over + TILE.h) / ch - row];
        batches.push(
          engine.addBatch({
            mesh: engine.addMesh(tile(mirrored === "true" ? [s1, t0, s0, t1] : [s0, t0, s1, t1])),
            material: materials[row * grid[0] + col]!,
            transforms,
            instances: Uint32Array.from(list),
            castsShadow: false,
          }),
        );
      }
      /** The stream sharpens what is near: only the one that shows is. */
      const at: [number, number, number] = [0, 0, 1e4];
      await stream.hang(sheet, materials, at, 0);
      /** What of it finds room between floor and edge. */
      const v = [up / high, Math.min(1, (up + H) / high)] as const;
      return { work, transforms, data, at, mean, sheet: { id: sheet, v } };
    }),
  );
  type Painting = (typeof paintings)[number];

  /** Lays all tiles of a painting `off` metres from the stone; `size` 0 takes them away. */
  const lay = ({ transforms, data }: Painting, off: number, size: number): void => {
    for (let i = 0; i < n; i++) {
      const { x, y, z, yaw } = spots[i]!;
      pose(data, i, x + Math.sin(yaw) * off, y, z + Math.cos(yaw) * off, yaw, size);
    }
    transforms.write(data);
  };
  const FRONTED = 0.03;
  const BEHIND = -0.16;
  const wander = Float32Array.from({ length: n }, () => rnd());
  const delay = new Float32Array(n);
  let now = 0;
  let next = -1;
  let time = 0;
  let last = 0;
  let onSpot = false;
  /** The one behind comes forward: 0..1. */
  let settling = 1;
  paintings.forEach((p, i) => lay(p, FRONTED, i ? 0 : 1));
  paintings[0]!.at[2] = 0;

  /** The light of painting `a`, on the way to that of `b`. */
  const tint = (a: Painting, b: Painting, k: number): void => {
    const c = [0, 1, 2].map((j) => (a.mean[j]! * (1 - k) + b.mean[j]! * k) * 130 + 2) as [
      number,
      number,
      number,
    ];
    for (const lamp of shine) {
      lamp.color = c;
      kit.dim(lamp, 1);
    }
    const { beams } = engine;
    beams.count = eyes.length;
    for (const [i, { from, to }] of eyes.entries()) {
      const o = i * 12;
      beams.data.set([...from, 0.9, ...to, 1, c[0] * 0.0018, c[1] * 0.0018, c[2] * 0.0018, 0], o);
    }
  };
  tint(paintings[0]!, paintings[0]!, 0);

  const change = (px: number, pz: number): void => {
    next = (now + 1) % paintings.length;
    last = 0;
    lay(paintings[next]!, BEHIND, 1);
    for (let i = 0; i < n; i++) {
      const { x, y, z } = spots[i]!;
      delay[i] = Math.hypot(x - px, y - 1.5, z - pz) / FRONT + wander[i]! * 0.5;
      last = Math.max(last, delay[i]! + FLIGHT);
    }
    time = 0;
  };
  const update = (dt: number, x: number, z: number): void => {
    time += dt;
    const over = Math.hypot(x, z) < SPOT;
    if (next < 0) {
      if (settling < 1) {
        settling = Math.min(1, settling + dt * 0.8);
        lay(
          paintings[now]!,
          BEHIND + (FRONTED - BEHIND) * settling * settling * (3 - 2 * settling),
          1,
        );
        return;
      }
      if ((over && !onSpot) || time > STAY) change(x, z);
      onSpot = over;
      return;
    }
    onSpot = over;
    const p = paintings[now]!;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, Math.max(0, (time - delay[i]!) / FLIGHT));
      const s = spots[i]!;
      const w = wander[i]!;
      // It comes off the wall, turns over, rises and is gone.
      const e = t * t;
      const off = FRONTED + 4.2 * e * (0.5 + w);
      const side = (w - 0.5) * 3 * e;
      const [c, sn] = [Math.cos(s.yaw), Math.sin(s.yaw)];
      pose(
        p.data,
        i,
        s.x + sn * off + c * side,
        s.y + 2.6 * e * t * (0.4 + wander[(i * 7) % n]!),
        s.z + c * off - sn * side,
        s.yaw + e * (w > 0.5 ? 2.6 : -2.6),
        t >= 1 ? 0 : 1 - t * t * t,
        t >= 1 ? 0 : 1 - t * t * t,
        1,
        e * 1.4 * (w - 0.5) * 2,
      );
    }
    p.transforms.write(p.data);
    tint(p, paintings[next]!, Math.min(1, time / last));
    if (time < last) return;
    p.at[2] = 1e4;
    now = next;
    next = -1;
    time = 0;
    lay(paintings[now]!, BEHIND, 1);
    paintings[now]!.at[2] = 0;
    settling = 0;
  };

  /** What one looks at is whatever hangs there now. */
  const stop = (at: V3, yaw: number, half: readonly [number, number], front = false): Stop => {
    const s = wallStop(paintings[0]!.work, at, yaw, [half[0], half[1]]);
    const here = (): Painting => paintings[next < 0 ? now : next]!;
    return Object.defineProperties(s, {
      work: { enumerable: true, get: () => here().work },
      // The side walls go on with it in a mirror, too wide a part to look at closely.
      ...(front && { sheet: { enumerable: true, get: () => here().sheet } }),
    });
  };
  return {
    stops: [
      stop([0, H / 2, -Z + 0.03], 0, [X, H / 2], true),
      stop([X - 0.03, 3.6, 0], -Math.PI / 2, [5.4, 3.3]),
      stop([-X + 0.03, 3.6, 0], Math.PI / 2, [5.4, 3.3]),
    ],
    solids,
    lift: LIFT,
    air: { ground: "water", echo: 0.95, long: true } as const,
    update,
  };
}

export const QUARRY: Recipe = { surfaces: ["hewn", "steel", "oak"], scans: [], build };
