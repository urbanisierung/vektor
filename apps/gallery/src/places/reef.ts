/** The Reef: a garden of sculpture on the floor of a warm sea, with the sun coming through the waves. */
import { type Batch, isLean, type MeshData, type Rgb } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import { basis, Instances } from "../art/instances";
import type { Block } from "../build/things";
import { type Kit, random } from "../look/kit";
import { local } from "../plan";
import type { Recipe } from "./floors";
import {
  createSwarm,
  fbm,
  heightOf,
  noise,
  type PictureLook,
  pose,
  roundStop,
  tilt,
  type Tools,
  type Turn,
  turned,
  hungStop,
} from "./place";

const SMALL_CORALS = [
  "palmata",
  "hyacinthus",
  "secale",
  "seriatopora",
  "pocillopora",
  "diploria",
] as const;
/** Height of the waves over the sand. */
const SURFACE = 12;
/** Metres from the middle that one can go. */
const EDGE = 17;
const LIFT = { at: [0, 0, 14.5], yaw: Math.PI } as const;

const SAAM = "American Art Museum";
const FREER = "National Museum of Asian Art";
const WORKS = {
  hand: {
    id: "hand",
    title: "Life Cast of Left Forearm and Hand",
    artist: "Studio of Hiram Powers",
    year: "about 1843",
    medium: "Plaster, enlarged twenty-two times",
    museum: SAAM,
    text: "Somebody held still for this, in Florence, about 1843, while the plaster set on her arm. Powers needed the pose for a statue. The cast kept what a chisel would have smoothed away: the pores, the creases, the pulse point at the wrist. In the museum it is as long as your own forearm. Down here nobody minds if it is seven metres tall.",
  },
  mask: {
    id: "mask",
    title: "Abraham Lincoln",
    artist: "Clark Mills",
    year: "1865, cast about 1917",
    medium: "Plaster, enlarged eighteen times",
    museum: "National Portrait Gallery",
    text: "Not a death mask, although many have thought so. On the 11th of February 1865 Lincoln let Clark Mills cover his face with plaster and waited for it to dry. He was 56, the war was nearly over, and he had two months to live. Swim around him slowly: every line of those four years is there.",
  },
  keller: {
    id: "keller",
    title: "Helen Adams Keller",
    artist: "Onorio Ruotolo",
    year: "1916",
    medium: "Plaster and paint, enlarged three times",
    museum: "National Portrait Gallery",
    text: "Helen Keller could neither see nor hear, and she knew sculpture as few people do: with her hands. She once said that touch sometimes understands the rhythm of a line better than the eye. So here she stands where light bends and sound is only a hum, and where everything reaches you through your skin.",
  },
  kylix: {
    id: "kylix",
    title: "Kylix",
    artist: "Unknown Greek potter",
    year: "about 800 BC",
    medium: "Painted earthenware, enlarged nine times",
    museum: "Cooper Hewitt, Design Museum",
    text: "A cup for wine, made in Greece when Homer's songs were new. Most of what we know of such cups comes from graves and from the bottom of the sea, where ships went down with thousands of them. This one never sank. It has only come to see what it was spared.",
  },
  "toko-carp": {
    id: "toko-carp",
    title: "Carp",
    artist: "Kuroda Toko",
    year: "early 19th century",
    medium: "Ink and colour on silk",
    museum: FREER,
    text: "Kuroda Toko was a samurai who became so good at one thing that people called him Toko of the carp. He painted water without painting it: the silk is dark, the fish at the back are paler, and your eye does the rest. Look at the scales of the big one, laid like roof tiles, each with its own light.",
  },
  waterweeds: {
    id: "waterweeds",
    title: "Fish and Water Weeds",
    artist: "Unknown, formerly attributed to the Xuande Emperor",
    year: "Ming dynasty, 1368–1644",
    medium: "Ink and colour on silk",
    museum: FREER,
    text: "Two Chinese philosophers once stood on a bridge. See how the fish dart about, said one, that is what makes fish happy. You are not a fish, said the other, how do you know? You are not me, said the first, how do you know that I don't? Painters have painted the happy fish ever since. Now you can ask them.",
  },
  breaking: {
    id: "breaking",
    title: "Breaking Waves",
    artist: "Katsushika Hokusai",
    year: "1847",
    medium: "Ink and colour on silk",
    museum: FREER,
    text: "Hokusai was 87. The famous Great Wave was sixteen years behind him, and he was still not done with water. He wrote that at seventy he had begun to understand how fish and plants are made, and that at a hundred and ten every dot and line of his would live. This is what the wave looks like from the other side.",
  },
  "hokusai-carp": {
    id: "hokusai-carp",
    title: "Swimming Carp",
    artist: "Katsushika Hokusai",
    year: "1760–1849",
    medium: "Ink on paper",
    museum: FREER,
    text: "One brush, a few minutes, no second try. The lines of the current run over the fish and not behind it, and that is the whole trick: you see the water because something is under it.",
  },
  turtle: {
    id: "turtle",
    title: "Swimming Turtle amongst Seaweeds",
    artist: "Katsushika Hokusai",
    year: "1760–1849",
    medium: "Ink on paper",
    museum: FREER,
    text: "The turtle is nearly out of the picture, up in the corner, and in no hurry. The weeds are drawn with a brush whose hairs were spread apart, so that one stroke makes a dozen blades. In Japan a turtle lives for ten thousand years. This one has done about two hundred so far.",
  },
} satisfies Record<string, Work>;

/** Pictures that hang in the water: where, how they face, how wide. */
const HUNG: readonly [keyof typeof WORKS, x: number, z: number, yaw: number, width: number][] = [
  ["toko-carp", -6.2, 6.4, 1.05, 3],
  ["breaking", 6.4, 7.2, -0.95, 1.35],
  ["waterweeds", 11.4, -5.2, -1.35, 3.6],
  ["hokusai-carp", -13, -0.4, 1.4, 2.4],
  ["turtle", 5.2, -12.4, -0.25, 1.7],
];
/** x, z, radius, and how flat. */
const ROCKS: readonly [number, number, number, number][] = [
  [7.6, 1.2, 1.35, 0.55],
  [-10.4, 5.6, 2.1, 0.7],
  [-3.6, -11.6, 2.2, 0.62],
  [12.6, 3.4, 2.4, 0.8],
  [9.4, -10.8, 2.3, 0.75],
  [-14.6, -5.6, 2.6, 0.8],
  [2.4, 9.2, 0.8, 0.5],
  [-4.4, 1.6, 0.9, 0.5],
  [3.6, -5.2, 0.7, 0.5],
];

/** The sand. Nearly level where one walks, dunes behind. */
export function sandAt(x: number, z: number): number {
  const d = Math.hypot(x, z);
  const out = Math.max(0, d - EDGE + 1.5);
  const calm = 0.05 * fbm(x * 0.35, z * 0.35, 3);
  return calm - 0.02 + Math.min(15, 0.022 * out * out) * (0.65 + 0.5 * fbm(x * 0.12, z * 0.12, 7));
}

function floor(kit: Kit): void {
  const n = isLean(kit.engine.context.quality.tier) ? 90 : 150;
  const half = 44;
  const mesh = kit.round(kit.tex("sand", [0.56, 0.48, 0.35]), -1);
  // Fine where one walks, coarse at the back.
  const at = (i: number): number => {
    const t = (i / n) * 2 - 1;
    return half * (0.35 * t + 0.65 * t ** 3);
  };
  mesh.grid(
    Array.from({ length: n + 1 }, (_, r) =>
      Array.from({ length: n + 1 }, (__, c): V3 => {
        const [x, z] = [at(c), at(n - r)];
        return [x, sandAt(x, z), z];
      }),
    ),
  );
}

/** Radius of a boulder in a direction. */
const bulge = (n: V3, seed: number): number =>
  1 +
  0.34 * fbm(n[0] * 1.5 + seed, n[1] * 1.5, n[2] * 1.5) +
  0.05 * noise(n[0] * 9, n[1] * 9 + seed, n[2] * 9);

function boulder(
  mesh: Mesher,
  at: V3,
  radius: number,
  flat: number,
  seed: number,
  fine = 34,
): void {
  mesh.grid(
    Array.from({ length: fine + 1 }, (_, r) => {
      const a = (r / fine) * Math.PI;
      return Array.from({ length: fine * 2 }, (__, c): V3 => {
        const b = (c / (fine * 2)) * Math.PI * 2;
        const n: V3 = [Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b)];
        const k = radius * bulge(n, seed);
        return [at[0] + n[0] * k, at[1] + n[1] * k * flat, at[2] + n[2] * k];
      });
    }),
    true,
  );
}

const TINTS: Readonly<Record<(typeof SMALL_CORALS)[number], readonly Rgb[]>> = {
  palmata: [
    [1.05, 0.62, 0.2],
    [0.85, 0.6, 0.3],
  ],
  hyacinthus: [
    [0.5, 0.42, 1.25],
    [0.95, 0.4, 0.75],
  ],
  secale: [
    [0.35, 0.85, 0.75],
    [1.2, 0.42, 0.4],
  ],
  seriatopora: [
    [1.35, 0.4, 0.62],
    [1.2, 0.75, 0.25],
  ],
  pocillopora: [
    [1.1, 0.5, 0.6],
    [0.5, 0.75, 0.35],
  ],
  diploria: [
    [0.45, 0.75, 0.32],
    [0.95, 0.75, 0.35],
  ],
};
/** Those on a mount at their back stand up with it in the sand. */
const STANDS: Partial<Record<(typeof SMALL_CORALS)[number], Turn>> = {
  palmata: tilt(-Math.PI / 2),
  hyacinthus: tilt(-Math.PI / 2),
  secale: tilt(-Math.PI / 2),
};

const nearWork = (x: number, z: number): boolean =>
  Math.hypot(x + 8.4, z + 6.4) < 5 || HUNG.some(([, hx, hz]) => Math.hypot(x - hx, z - hz) < 2.6);

async function corals({ kit, shape, skin }: Tools): Promise<void> {
  const lean = isLean(kit.engine.context.quality.tier);
  await Promise.all(
    SMALL_CORALS.map(async (id, which) => {
      const mesh = await shape(id);
      const turn = STANDS[id];
      if (turn) turned(mesh, turn);
      const kinds = await Promise.all(TINTS[id].map((tint) => skin(id, { roughness: 0.75, tint })));
      const many = new Instances(kit, mesh, true);
      const rnd = random(77 + which * 13);
      const put = (
        x: number,
        y: number,
        z: number,
        size: number,
        lean_: number,
        away: number,
      ): void => {
        const yaw = rnd() * Math.PI * 2;
        const [c, s] = [Math.cos(yaw) * size, Math.sin(yaw) * size];
        // Leans outwards on the flank of a rock.
        const [ux, uz] = [Math.sin(away) * lean_, Math.cos(away) * lean_];
        const uy = Math.sqrt(1 - lean_ * lean_);
        many.add(
          kinds[Math.floor(rnd() * kinds.length)]!,
          -1,
          basis(
            [c, (-(c * ux) - -s * uz) / uy, -s],
            [ux * size, uy * size, uz * size],
            [s, (-(s * ux) - c * uz) / uy, c],
            [x, y, z],
          ),
        );
      };
      ROCKS.forEach(([x, z, radius, flat], i) => {
        const count = radius > 1.5 ? (lean ? 1 : 3) : 1;
        for (let k = 0; k < count; k++) {
          if (radius < 1.5 && (i + which) % 3) continue;
          const b = rnd() * Math.PI * 2;
          const a = 0.25 + rnd() * 0.95;
          const n: V3 = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)];
          const r = radius * bulge(n, i) * 0.97;
          put(
            x + n[0] * r,
            n[1] * r * flat - radius * 0.12,
            z + n[2] * r,
            (id === "diploria" ? 6 : 3.4) * (0.7 + rnd() * 0.9),
            0.5 * Math.sin(a),
            b,
          );
        }
      });
      // In the sand, off the paths.
      for (let k = 0; k < (lean ? 2 : 8); k++) {
        const a = which * 1.05 + k * 1.31 + rnd() * 0.5;
        const d = k % 3 ? EDGE - 1 + rnd() * 5 : 9.5 + rnd() * 5;
        const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
        if (Math.hypot(x, z - 15) < 5 || nearWork(x, z)) continue;
        put(x, sandAt(x, z) - 0.05, z, 5 * (0.7 + rnd()), 0.1, a);
      }
      many.flush();
    }),
  );
}

/** One plant: a rope with long leaves, twisted around it. */
function kelp(tall: number, seed: number): MeshData {
  const rnd = random(seed);
  const m = new Mesher();
  const path: V3[] = Array.from({ length: 13 }, (_, i): V3 => {
    const t = i / 12;
    return [
      0.35 * Math.sin(t * 4 + seed) * t,
      tall * t,
      0.35 * Math.cos(t * 3.1 + seed) * t - 0.2 * t,
    ];
  });
  m.pipe(path, 0.016, 5);
  const leaves = Math.round(tall * 5);
  for (let i = 2; i < leaves; i++) {
    const t = i / leaves;
    const p = path[Math.floor(t * 12)]!;
    const q = path[Math.min(12, Math.floor(t * 12) + 1)]!;
    const f = t * 12 - Math.floor(t * 12);
    const root: V3 = [p[0] + (q[0] - p[0]) * f, tall * t, p[2] + (q[2] - p[2]) * f];
    const a = i * 2.4 + rnd();
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    const long = 0.55 + rnd() * 0.45;
    const rows: V3[][] = [];
    for (let k = 0; k <= 5; k++) {
      const u = k / 5;
      const w = 0.075 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) ** 0.7;
      const y = root[1] + long * (0.55 * u - 0.85 * u * u) + 0.03 * Math.sin(u * 14 + i);
      const [x, z] = [root[0] + dx * long * 0.8 * u, root[2] + dz * long * 0.8 * u];
      rows.push([
        [x - dz * w, y + w * 0.4, z + dx * w],
        [x, y, z],
        [x + dz * w, y + w * 0.4, z - dx * w],
      ]);
    }
    m.grid(rows);
  }
  return m.build(80);
}

/** A slim fish that swims along +z. */
function fish(): MeshData {
  const m = new Mesher();
  const rows = [
    [0.5, 0.01, 0.01],
    [0.42, 0.075, 0.045],
    [0.25, 0.14, 0.075],
    [0, 0.155, 0.075],
    [-0.25, 0.09, 0.04],
    [-0.4, 0.035, 0.015],
  ].map(([z, h, w]) =>
    Array.from({ length: 10 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI * 2;
      return [Math.sin(a) * w!, Math.cos(a) * h!, z!];
    }),
  );
  m.grid(rows, true);
  const fin = (points: V3[]): void => {
    m.face(points, [1, 0, 0]);
    m.face(points, [-1, 0, 0]);
  };
  fin([
    [0, 0, -0.38],
    [0, 0.15, -0.6],
    [0, 0.02, -0.5],
  ]);
  fin([
    [0, 0, -0.38],
    [0, -0.15, -0.6],
    [0, -0.02, -0.5],
  ]);
  fin([
    [0, 0.14, 0.12],
    [0, 0.23, -0.06],
    [0, 0.1, -0.2],
  ]);
  return m.build(60);
}

const bell = (k: number): (readonly [number, number])[] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * 1.75;
    return [Math.cos(a) * 0.42 * k, Math.sin(a) * 0.5 * k] as const;
  });
function jelly(): MeshData {
  const m = new Mesher();
  m.lathe(bell(1).toReversed(), 22, [0, 0, 0], "y");
  m.lathe(bell(0.94), 22, [0, 0, 0], "y");
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 3 ? 0.44 : 0.12;
    m.pipe(
      Array.from({ length: 9 }, (_, k): V3 => {
        const t = k / 8;
        const s = r * (1 - 0.35 * t) + 0.05 * Math.sin(t * 9 + i * 2);
        return [
          Math.sin(a + t * 0.5) * s,
          -0.07 - t * (i % 3 ? 1.5 : 0.8),
          Math.cos(a + t * 0.5) * s,
        ];
      }),
      i % 3 ? 0.007 : 0.03,
      5,
    );
  }
  return m.build(70);
}

async function build(tools: Tools) {
  const { kit, stand, hang } = tools;
  const { engine } = kit;
  const { environment } = engine;
  const lean = isLean(engine.context.quality.tier);
  Object.assign(environment, {
    sky: 0,
    ambient: [0.014, 0.06, 0.088],
    fogColor: [0.003, 0.048, 0.082],
    fogDensity: 0.042,
    exposure: 0.98,
    wetness: 0,
    rain: 0,
    wind: [1.6, 0.9],
  });
  const steep: [number, number, number] = [0.32, 0.9, 0.3];
  environment.sun = { direction: steep, color: [2.1, 2.7, 2.5] };
  const rock = kit.tex("rock", [0.33, 0.3, 0.27]);
  floor(kit);
  const solids: Block[] = [{ min: [-60, -1, -60], max: [60, 0, 60] }];
  const post = (x: number, z: number, w: number, d = w, h = 3, yaw = 0): void =>
    void solids.push({ min: [x - w, 0, z - d], max: [x + w, h, z + d], yaw });
  // A fence that nobody sees: the reef goes on behind it.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    post(Math.sin(a) * (EDGE + 0.5), Math.cos(a) * (EDGE + 0.5), 2.4, 0.3, 6, a);
  }
  const stones = kit.round(rock, -1);
  ROCKS.forEach(([x, z, radius, flat], i) => {
    boulder(stones, [x, -radius * 0.12, z], radius, flat, i, lean ? 20 : 34);
    post(x, z, radius * 0.72);
  });
  const rnd = random(5);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
    const d = EDGE + 3.5 + rnd() * 7;
    const r = 1.4 + rnd() * 3;
    const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
    boulder(stones, [x, sandAt(x, z) - r * 0.1, z], r, 0.7 + rnd() * 0.5, 20 + i, lean ? 12 : 22);
  }

  // The colossi.
  await Promise.all([
    corals(tools),
    stand("hand", {
      at: [0, 2.6, -3.4],
      yaw: 0.5,
      size: 22,
      roughness: 0.72,
      turn: [
        [0, -1, 0],
        [1, 0, 0],
        [0, 0, 1],
      ],
    }),
    stand("mask", {
      at: [-8.4, 0.9, -6.4],
      yaw: 0.8,
      size: 18,
      roughness: 0.75,
      turn: tilt(0.95, 0.16),
    }),
    stand("keller", { at: [7.6, 0.72, 1.2], yaw: -1.1, size: 3, roughness: 0.7 }),
    stand("kylix", {
      at: [4.3, 0.35, 5.2],
      yaw: 0.6,
      size: 9,
      roughness: 0.6,
      turn: tilt(-0.5, 0.3),
    }),
    stand("tridacna", {
      at: [-1.9, -0.04, 6.3],
      yaw: 2.4,
      size: 5,
      roughness: 0.6,
      turn: tilt(-0.12),
    }),
    stand("lobster", {
      at: [6.1, 0.42, 2.75],
      yaw: -0.4,
      size: 1.9,
      roughness: 0.6,
      turn: tilt(-1.15),
    }),
    ...(
      [
        [2.2, 10.9, 1.4],
        [-3.2, 4.2, 1.9],
        [5.6, 6.6, 1.2],
        [-1.5, -7.6, 2],
      ] as const
    ).map(([x, z, size], i) =>
      stand("starfish", {
        at: [x, sandAt(x, z), z],
        yaw: i * 1.7,
        size: size * 1.6,
        roughness: 0.8,
        tint: i % 2 ? [1.3, 0.42, 0.14] : [0.5, 0.35, 1.1],
      }),
    ),
  ]);
  post(0, -3.4, 1.25);
  post(-8.4, -6.4, 2.3);
  post(4.3, 5.2, 0.85);
  post(-1.9, 6.3, 0.5, 0.5, 0.6);
  const stops = [
    roundStop(WORKS.hand, [0, 3.2, -3.4], 2.6, 6.2),
    roundStop(WORKS.mask, [-8.4, 1.6, -6.4], 4.6, 3.6),
    roundStop(WORKS.keller, [7.6, 1.55, 1.2], 1.5, 1.6, -1.1),
    roundStop(WORKS.kylix, [4.3, 0.55, 5.2], 1.9, 0.9),
  ];

  // Pictures on lines between a float and a stone.
  const look: PictureLook = { roughness: 0.55, relief: 0.1 };
  const wood = kit.tex("oak", [0.2, 0.12, 0.07]);
  const cord = kit.shared({ baseColor: [0.4, 0.36, 0.28], roughness: 0.9 });
  const glass = kit.shared({ baseColor: [0.1, 0.42, 0.36], roughness: 0.08, clearcoat: 0.8 });
  const hung = HUNG.map(async ([id, x, z, yaw, width]) => {
    const high = heightOf(id, width);
    const at: V3 = [x, 0.55 + high / 2, z];
    const half = await hang(id, at, yaw, width, look);
    const put = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
    const flat = kit.flat(wood, -1);
    flat.box(put(0, 0, -0.03), [width / 2 + 0.02, high / 2 + 0.02, 0.022], 0.004, yaw);
    for (const s of [-1, 1]) {
      flat.box(put((s * (width + 0.08)) / 2, 0, -0.012), [0.045, high / 2 + 0.09, 0.05], 0.01, yaw);
      flat.box(put(0, (s * (high + 0.08)) / 2, -0.012), [width / 2, 0.045, 0.05], 0.01, yaw);
      const top = put(s * width * 0.42, high / 2, 0);
      const float = put(s * width * 0.42 + s * 0.12, high / 2 + 2.1 + 0.3 * s, 0.06);
      kit.round(cord, -1).pipe([top, float], 0.011, 6);
      boulder(kit.round(glass, -1), float, 0.19, 1, 900, 10);
      const foot = put(s * width * 0.42, -high / 2, 0);
      kit.round(cord, -1).pipe([foot, [foot[0], -0.05, foot[2]]], 0.011, 6);
      boulder(stones, [foot[0], 0.02, foot[2]], 0.24, 0.7, 40 + s, 10);
    }
    post(x, z, width / 2, 0.12, 2.4, yaw);
    return hungStop(WORKS[id], at, yaw, half);
  });
  stops.push(...(await Promise.all(hung)));

  // Kelp, off the paths and in a few groves.
  const leaf = kit.shared({
    baseColor: [0.13, 0.15, 0.025],
    roughness: 0.45,
    translucency: 0.7,
    sway: 0.35,
  });
  for (const [i, tall] of [6.5, 8.5].entries()) {
    const grove = new Instances(kit, kelp(tall, i + 3), true);
    for (let k = 0; k < (lean ? 20 : 42); k++) {
      const a = rnd() * Math.PI * 2;
      const d = k % 5 ? EDGE + 0.8 + rnd() * 6 : 13 + rnd() * 3;
      const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
      if (Math.hypot(x, z - 15) < 4.5 || HUNG.some(([, hx, hz]) => Math.hypot(x - hx, z - hz) < 3))
        continue;
      const yaw = rnd() * 6.28;
      const s = 0.8 + rnd() * 0.45;
      grove.add(
        leaf,
        -1,
        basis(
          [Math.cos(yaw) * s, 0, -Math.sin(yaw) * s],
          [0, s, 0],
          [Math.sin(yaw) * s, 0, Math.cos(yaw) * s],
          [x, sandAt(x, z) - 0.1, z],
        ),
      );
    }
    grove.flush();
  }

  // Two nets of waves slide over each other. What light they let through dances on the sand.
  const wave = kit.shared({
    baseColor: [0.01, 0.06, 0.075],
    roughness: 0.25,
    layer: kit.surfaces.indexOf("ripples"),
    cutout: 0.42,
  });
  const nets: { data: Float32Array; write(): void; batch: Batch }[] = [];
  for (const [i, repeat] of [5, 7.3].entries()) {
    const h = 48;
    const mesh: MeshData = {
      vertices: new Float32Array(
        [
          [-h, -h],
          [h, -h],
          [h, h],
          [-h, h],
        ].flatMap(([x, z]) => [x!, SURFACE + i * 0.4, z!, 0, -1, 0, x! / repeat, z! / repeat]),
      ),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    };
    nets.push(createSwarm(kit, mesh, wave, 1, true));
  }
  // And the day above them.
  kit
    .flat(kit.shared({ baseColor: [0, 0, 0], roughness: 1, emissive: [0.9, 2.3, 2.4] }), -1, false)
    .face(
      [
        [-42, SURFACE + 1, -42],
        [42, SURFACE + 1, -42],
        [42, SURFACE + 1, 42],
        [-42, SURFACE + 1, 42],
      ],
      [0, -1, 0],
    );

  const silver = kit.shared({ baseColor: [0.62, 0.72, 0.74], roughness: 0.28, metallic: 0.75 });
  const gold = kit.shared({ baseColor: [0.95, 0.5, 0.06], roughness: 0.42, metallic: 0.1 });
  const body = fish();
  const schools = [
    // middle x, y, z; radius; how many; size; metres a second
    { at: [0, 4.6, -3.4], r: 3.6, n: lean ? 110 : 240, size: 0.24, v: 1.1, skin: silver },
    { at: [7, 1.9, 3.4], r: 2.3, n: lean ? 26 : 60, size: 0.17, v: 0.6, skin: gold },
    { at: [-9, 3.4, -4], r: 4.6, n: lean ? 60 : 130, size: 0.34, v: 1.4, skin: silver },
    { at: [-9.6, 1.7, 5], r: 2.6, n: lean ? 22 : 50, size: 0.15, v: 0.5, skin: gold },
  ].map((s, k) => {
    const dice = random(300 + k);
    return {
      ...s,
      swarm: createSwarm(kit, body, s.skin, s.n, false),
      // Each has its own way around, height and hurry.
      own: Float32Array.from({ length: s.n * 4 }, () => dice()),
    };
  });
  const bells = createSwarm(
    kit,
    jelly(),
    kit.shared({
      baseColor: [0.5, 0.3, 0.55],
      roughness: 0.3,
      translucency: 0.6,
      emissive: [0.16, 0.07, 0.24],
    }),
    lean ? 6 : 11,
  );

  const { beams } = engine;
  const rays = lean ? 10 : 22;
  beams.count = rays;
  engine.setReflectionProbes([
    { position: [0, 2.4, 3], min: [-30, 0, -30], max: [30, SURFACE, 30] },
  ]);

  let time = 0;
  const update = (dt: number, px: number, pz: number): void => {
    time += dt;
    for (let i = 0; i < 2; i++) {
      const { data } = nets[i]!;
      const s = i ? -1 : 1;
      data[0] = data[5] = data[10] = 1;
      data[12] = s * 2.4 * Math.sin(time * 0.11 + i) + s * ((time * 0.16) % (i ? 7.3 : 5));
      data[13] = 0.05 * Math.sin(time * 0.6 + i * 2);
      data[14] = 2 * Math.cos(time * 0.13 + i * 1.7) + ((time * 0.12) % (i ? 7.3 : 5));
      nets[i]!.write();
    }
    for (const { swarm, own, at, r, n, size, v } of schools) {
      const { data } = swarm;
      // The whole school leans away from the visitor.
      const [ax, az] = [at[0]! - px, at[2]! - pz];
      const shy = 1.6 * Math.exp(-(ax * ax + az * az) / 9);
      const length = Math.hypot(ax, az) || 1;
      const [cx, cz] = [
        at[0]! + (ax / length) * shy + 0.8 * Math.sin(time * 0.17),
        at[2]! + (az / length) * shy + 0.8 * Math.cos(time * 0.13),
      ];
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [own[i * 4]!, own[i * 4 + 1]!, own[i * 4 + 2]!, own[i * 4 + 3]!];
        const ring = r * (0.62 + 0.5 * b);
        const turn = (time * v * (0.85 + 0.3 * d)) / ring + a * 2.2 + (i % 3) * 2.09;
        const wobble = Math.sin(time * 1.3 + a * 40);
        const x = cx + Math.sin(turn) * (ring + 0.12 * wobble);
        const z = cz + Math.cos(turn) * (ring + 0.12 * wobble) * 0.85;
        const y =
          at[1]! + (c - 0.5) * r * 0.9 + 0.35 * Math.sin(turn * 2 + time * 0.3) + 0.05 * wobble;
        // The tail beats: a little yaw to and fro.
        const yaw = turn + Math.PI / 2 + 0.16 * Math.sin(time * (9 + 4 * d) + a * 60);
        const s = size * (0.75 + 0.5 * d);
        pose(data, i, x, Math.max(0.3, y), z, yaw, s, s, s, -0.12);
      }
      swarm.write();
    }
    for (let i = 0; i < bells.count; i++) {
      const a = i * 2.4;
      const beat = Math.sin(time * 1.5 + i * 1.9);
      const d = 5 + ((i * 3.7) % 10);
      const s = 0.55 + 0.35 * ((i * 0.37) % 1);
      pose(
        bells.data,
        i,
        Math.sin(a) * d + 0.9 * Math.sin(time * 0.07 + i),
        4.6 + ((i * 1.7) % 4) + 0.7 * Math.sin(time * 0.12 + i * 2) + 0.06 * beat,
        Math.cos(a) * d + 0.9 * Math.cos(time * 0.06 + i),
        a,
        s * (1 + 0.1 * beat),
        s * (1 - 0.13 * beat),
        s * (1 + 0.1 * beat),
        0.18 * Math.sin(time * 0.2 + i),
      );
    }
    bells.write();
    for (let i = 0; i < rays; i++) {
      const o = i * 12;
      const x = ((i * 7.3) % 26) - 13 + 1.2 * Math.sin(time * 0.1 + i);
      const z = ((i * 11.9) % 26) - 14 + 1.2 * Math.cos(time * 0.08 + i * 2);
      const k = 0.5 + 0.5 * Math.sin(time * (0.25 + 0.03 * (i % 5)) + i * 2.1);
      const { data } = beams;
      data[o] = x + steep[0] * 11;
      data[o + 1] = SURFACE - 0.3;
      data[o + 2] = z + steep[2] * 11;
      data[o + 3] = 0.5 + 0.35 * (i % 3);
      data[o + 4] = x;
      data[o + 5] = 0.6;
      data[o + 6] = z;
      data[o + 7] = 1;
      data[o + 8] = 0.09 * k;
      data[o + 9] = 0.24 * k;
      data[o + 10] = 0.25 * k;
    }
  };
  update(0, 0, 12);
  return {
    stops,
    solids,
    lift: LIFT,
    air: { ground: "soft", echo: 0.5, long: true } as const,
    update,
  };
}

export const REEF: Recipe = {
  surfaces: ["sand", "rock", "ripples", "oak", "steel"],
  scans: [...SMALL_CORALS, "hand", "mask", "keller", "kylix", "tridacna", "lobster", "starfish"],
  build,
};
