/** Lantern Lake: a night without wind. One walks on the water, between prints that are lanterns. */
import { isLean, LightKind, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import { SHEETS } from "../art/sizes";
import type { Block } from "../build/things";
import { random } from "../look/kit";
import { local } from "../plan";
import type { Recipe } from "./floors";
import { createSwarm, fbm, heightOf, pose, type Tools, hungStop } from "./place";

const LIFT = { at: [0, 0, 14], yaw: Math.PI } as const;
const COOPER = "Cooper Hewitt, Design Museum";
const WOODCUT = "Woodblock print in colours on paper";
const HIROSHIGE = "Utagawa Hiroshige";
const EDO = "One Hundred Famous Views of Edo";
const TOKAIDO = "The Fifty-Three Stations of the Tokaido";

const print = (
  id: string,
  title: string,
  year: string,
  text: string,
  series = EDO,
  artist = HIROSHIGE,
): Work => ({
  id,
  title,
  artist,
  year,
  medium: series ? `${WOODCUT}, from “${series}”` : WOODCUT,
  museum: COOPER,
  text,
});

/** Along the way to the gate: x, z, how it faces, and how wide it is. */
const LANTERNS: readonly { work: Work; x: number; z: number; yaw: number; width: number }[] = [
  {
    work: print(
      "asakusa",
      "Kinryuzan Temple, Asakusa",
      "1856",
      "A lantern with a lantern in it. You stand under the Thunder Gate in Asakusa and look out at the snow, and the great red paper lantern is so close that the picture cannot hold it. The gate burnt down a few years later. Its lantern hangs there again today, and people still have their photograph taken under it.",
    ),
    x: -3.3,
    z: 8.4,
    yaw: 0.85,
    width: 1.3,
  },
  {
    work: print(
      "kanbara",
      "Kanbara: Snow at Night",
      "about 1834",
      "It hardly ever snows in Kanbara. Hiroshige made it up, and it became the most beloved snow in Japan. Three people pass each other, nobody speaks, and you can hear that. The sky is printed darker at the top or darker at the bottom, depending on how the printer wiped the ink that day.",
      TOKAIDO,
    ),
    x: 3.9,
    z: 6.6,
    yaw: -0.9,
    width: 2.1,
  },
  {
    work: print(
      "plum",
      "Plum Garden at Kamata",
      "1857",
      "The sky is pink because Hiroshige wanted it pink. The plum blossoms before the winter is over, and people came here to drink tea under the trees. The green thing on the right is a palanquin: somebody has just got out of it, and has gone to look at the flowers. So should you.",
    ),
    x: -4.7,
    z: 3.9,
    yaw: 1.0,
    width: 1.3,
  },
  {
    work: print(
      "eagle",
      "Fukagawa Susaki and Jumantsubo",
      "1857",
      "The eagle sees what you do not: a wooden bucket, down there on the waves. Hiroshige puts you in the air beside it, wing to wing, over miles of marsh in the snow. It is one of his last pictures, and he had never flown.",
    ),
    x: 4.6,
    z: 2.4,
    yaw: -1.05,
    width: 1.35,
  },
  {
    work: print(
      "kajikazawa",
      "Kajikazawa in Kai Province",
      "about 1830",
      "Nearly everything here is blue: the new Prussian blue from Europe, which Hokusai loved. A fisherman leans over the rapids, and his lines and the back of the rock make a triangle. Now look at Mount Fuji behind him. It is the same triangle.",
      "Thirty-Six Views of Mount Fuji",
      "Katsushika Hokusai",
    ),
    x: -3.4,
    z: -0.4,
    yaw: 0.75,
    width: 2.2,
  },
  {
    work: print(
      "satta",
      "The Sea at Satta, Suruga Province",
      "1858",
      "The foam has fingers, as Hokusai's had, and the birds above it could be spray. Hiroshige drew this in the last year of his life and did not see it printed. The road over the pass at Satta was famous for its view, and for the people who fell off while they looked at it.",
      "Thirty-Six Views of Mount Fuji",
    ),
    x: 3.6,
    z: -2.2,
    yaw: -0.8,
    width: 1.35,
  },
  {
    work: print(
      "mooncape",
      "Moon-Viewing Point",
      "1857",
      "The party is over, or it has only moved next door. A fan lies on the floor, the dishes are still there, and behind the paper on the left you see the shadow of a woman who is taking off her sash. Outside is the bay, full of boats, and the moon that everybody came for.",
    ),
    x: -4.9,
    z: -4.6,
    yaw: 1.05,
    width: 1.3,
  },
  {
    work: print(
      "mishima",
      "Mishima: Morning Mist",
      "about 1834",
      "Those who are awake are in colour. The rest of the world is still grey: the pilgrims on the left, the houses, the gate of the shrine. For that the printer left out the outlines, which is much harder than it looks.",
      TOKAIDO,
    ),
    x: 4.9,
    z: -6.4,
    yaw: -1.0,
    width: 2.1,
  },
  {
    work: print(
      "suruga",
      "Suruga Street",
      "1856",
      "One street, one shop on both sides of it, and Mount Fuji exactly at the end, as if the shop had ordered it. In a way it had. The cloth merchant Mitsui is still in business: his crest is on every curtain.",
    ),
    x: -3.4,
    z: -8.4,
    yaw: 0.8,
    width: 1.3,
  },
  {
    work: print(
      "toras-rain",
      "Oiso: Tora's Rain",
      "about 1834",
      "It rains in Oiso on the 28th day of the fifth month, every year. It is the weeping of Tora, whose lover was killed on that day in 1193. The rain is a few hundred lines, each one cut into cherry wood by leaving it and taking everything else away.",
      TOKAIDO,
    ),
    x: 3.7,
    z: -10.6,
    yaw: -0.8,
    width: 2.1,
  },
  {
    work: print(
      "zojoji",
      "Pagoda of Zojoji, Akabane",
      "1857",
      "The red pagoda is cut off at every side, so your eye builds the rest of it. Painters in Paris saw prints like this one, which had come as wrapping paper, people say, and began to cut off their own pictures at the edge.",
    ),
    x: -4.8,
    z: -12.6,
    yaw: 1.0,
    width: 1.3,
  },
  {
    work: print(
      "numazu",
      "Numazu: Twilight",
      "about 1834",
      "A full moon behind the cedars, a river, and three who still have some way to go. The one in the back carries a huge red mask with a long nose: it is Tengu, a mountain spirit, and he is on the way to his shrine. His face is turned to you.",
      TOKAIDO,
    ),
    x: 4.8,
    z: -14.8,
    yaw: -1.0,
    width: 2.1,
  },
  {
    work: print(
      "onmaya",
      "Onmaya Embankment",
      "1857",
      "Dusk on the Sumida river, and a ferry comes in. The two women standing in it are painted white and wear black: they work at night. Hiroshige was a fireman before he was a painter. He knew this river at every hour.",
    ),
    x: -3.5,
    z: -16.6,
    yaw: 0.8,
    width: 1.3,
  },
  {
    work: print(
      "hara",
      "Hara: Mount Fuji in the Morning",
      "about 1834",
      "Look at the top edge. The mountain does not fit into the picture, so it goes through the frame. The woman in front has turned round to see it, and she will be late. That is how one should travel.",
      TOKAIDO,
    ),
    x: 3.7,
    z: -18.8,
    yaw: -0.75,
    width: 2.2,
  },
];
const DEEP = 0.95;
/** The gate at the end. */
const GATE = -25;
const FENCE = { x: 9.5, z0: -23.2, z1: 13 } as const;
/** Seconds from the water into the sky. */
const RISE = 95;

/** Four walls of paper with the picture on each; its middle is the origin, its longest side 1. */
function paper(aspect: number): MeshData {
  const h = aspect > 1 ? 1 / aspect : 1;
  const w = aspect > 1 ? 1 : aspect;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    for (const [u, y, s, t] of [
      [-w / 2, -h / 2, 0, 1],
      [w / 2, -h / 2, 1, 1],
      [w / 2, h / 2, 1, 0],
      [-w / 2, h / 2, 0, 0],
    ] as const)
      vertices.push(...local([0, 0, 0], yaw, u, y, w / 2), Math.sin(yaw), 0, Math.cos(yaw), s, t);
    indices.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  }
  // The light within, for who looks down into it.
  for (const [x, z] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ] as const)
    vertices.push((x * w) / 2.05, -h * 0.1, (z * w) / 2.05, 0, 1, 0, 0.5, 0.12);
  indices.push(16, 17, 18, 16, 18, 19);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
/** What holds it. */
function sticks(aspect: number): MeshData {
  const h = aspect > 1 ? 1 / aspect : 1;
  const w = aspect > 1 ? 1 : aspect;
  const m = new Mesher();
  for (const x of [-1, 1])
    for (const z of [-1, 1]) m.box([(x * w) / 2, 0, (z * w) / 2], [0.018, h / 2 + 0.03, 0.018]);
  for (const y of [-1, 1]) {
    for (const s of [-1, 1]) {
      m.box([0, (y * h) / 2, (s * w) / 2], [w / 2, 0.016, 0.02]);
      m.box([(s * w) / 2, (y * h) / 2, 0], [0.02, 0.016, w / 2]);
    }
  }
  m.box([0, -h / 2 - 0.03, 0], [w * 0.62, 0.022, w * 0.62]);
  return m.build();
}

async function build({ kit, hang, thumb }: Tools) {
  const { engine } = kit;
  const { environment } = engine;
  const lean = isLean(engine.context.quality.tier);
  Object.assign(environment, {
    night: 1,
    sky: 0.02,
    ambient: [0.003, 0.005, 0.011],
    fogColor: [0.002, 0.004, 0.009],
    fogDensity: 0.011,
    exposure: 1.4,
    wetness: 0,
    rain: 0,
    clouds: 0.12,
  });
  const moon: [number, number, number] = [-0.42, 0.36, -0.83];
  environment.sun = { direction: moon, color: [0.1, 0.14, 0.24] };
  const water = kit.shared({ baseColor: [0.004, 0.007, 0.011], roughness: 0.045 });
  kit.flat(water, -1, false).face(
    [
      [-170, 0, -170],
      [170, 0, -170],
      [170, 0, 170],
      [-170, 0, 170],
    ],
    [0, 1, 0],
  );
  engine.setMirror({ height: 0, min: [-90, -100], max: [90, 90] });

  // Mountains all around, one ridge behind the other.
  for (const [i, [d, high, c]] of (
    [
      [82, 15, 0.0012],
      [112, 28, 0.004],
      [150, 50, 0.011],
    ] as const
  ).entries()) {
    const material = kit.shared({ baseColor: [c, c * 1.2, c * 1.7], roughness: 1 });
    const n = 200;
    const crest = (a: number): number => {
      const [x, z] = [Math.sin(a) * 3, Math.cos(a) * 3];
      const lump = 0.52 + 0.75 * fbm(x + i * 9, z, i, 6);
      // One of them is a volcano that everybody knows, over the gate.
      const away = Math.abs(Math.atan2(Math.sin(a - Math.PI - 0.2), Math.cos(a - Math.PI - 0.2)));
      const cone = i === 2 ? Math.max(0, 1.75 - 1.95 * away ** 0.62) : 0;
      return high * Math.max(0.08, lump, cone > 1.32 ? 1.32 + 0.02 * Math.sin(a * 90) : cone);
    };
    kit.round(material, -1, false).grid(
      [0, 0.45, 0.8, 1].map((t) =>
        Array.from({ length: n + 1 }, (_, k): V3 => {
          const a = (-k / n) * Math.PI * 2;
          const r = d + 22 * t;
          return [Math.sin(a) * r, crest(a) * t ** 1.25 - 0.2, Math.cos(a) * r];
        }),
      ),
    );
  }

  const wood = kit.shared({ baseColor: [0.028, 0.016, 0.01], roughness: 0.5 });
  const red = kit.shared({ baseColor: [0.42, 0.035, 0.012], roughness: 0.42 });
  const black = kit.shared({ baseColor: [0.012, 0.011, 0.012], roughness: 0.4 });
  // The gate in the water.
  const gate = kit.round(red, -1);
  for (const s of [-1, 1]) {
    gate.pipe(
      [
        [s * 3.35, -0.2, GATE],
        [s * 3.05, 6.3, GATE],
      ],
      0.33,
      28,
    );
    for (const k of [-1, 1])
      gate.pipe(
        [
          [s * 3.3, -0.2, GATE + k * 1.7],
          [s * 3.24, 2.9, GATE + k * 1.6],
        ],
        0.17,
        18,
      );
    kit.flat(red, -1).box([s * 3.24, 2.2, GATE], [0.09, 0.16, 2.1], 0.02);
    kit.round(black, -1).pipe(
      [
        [s * 3.36, -0.2, GATE],
        [s * 3.33, 0.5, GATE],
      ],
      0.37,
      28,
    );
  }
  kit.flat(red, -1).box([0, 4.75, GATE], [3.95, 0.21, 0.15], 0.02);
  kit.flat(red, -1).box([0, 5.5, GATE], [0.17, 0.62, 0.1], 0.02);
  // Its beams rise towards their ends.
  const beam = (y: number, half: number, h: number, deep: number, material: typeof red): void =>
    kit.round(material, -1).grid(
      (
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ] as const
      )
        .map(([sy, sz]) =>
          Array.from({ length: 25 }, (_, i): V3 => {
            const u = (i / 24) * 2 - 1;
            return [
              u * half * (1 + 0.02 * sy),
              y + 0.42 * u * u * Math.abs(u) + sy * h,
              GATE + sz * deep,
            ];
          }),
        )
        .toReversed(),
    );
  beam(6.32, 4.5, 0.17, 0.26, red);
  beam(6.62, 4.8, 0.14, 0.36, black);

  const solids: Block[] = [
    { min: [-60, -1, -60], max: [60, 0, 60] },
    { min: [-FENCE.x - 1, 0, -40], max: [-FENCE.x, 5, 40] },
    { min: [FENCE.x, 0, -40], max: [FENCE.x + 1, 5, 40] },
    { min: [-40, 0, FENCE.z0 - 1], max: [40, 5, FENCE.z0] },
    { min: [-40, 0, FENCE.z1 + 3], max: [40, 5, FENCE.z1 + 4] },
  ];
  const glow = kit.shared({
    baseColor: [0.2, 0.14, 0.08],
    roughness: 0.9,
    emissive: [1.5, 0.82, 0.34],
  });
  const stops = await Promise.all(
    LANTERNS.map(async ({ work, x, z, yaw, width }) => {
      const high = heightOf(work.id, width);
      const at: V3 = [x, 0.42 + high / 2, z];
      const half = await hang(work.id, at, yaw, width, { glow: 1.7, roughness: 0.8, back: DEEP });
      const put = (u: number, y: number, out: number): V3 => local(at, yaw, u, y, out);
      const flat = kit.flat(wood, -1);
      const [w, h, d] = [width / 2, high / 2, DEEP / 2];
      for (const s of [-1, 1]) {
        kit.flat(glow, -1, false).box(put(s * (w - 0.004), 0, -d), [0.002, h, d - 0.01], 0, yaw);
        for (const k of [0, 1])
          flat.box(put(s * (w + 0.012), 0, -k * DEEP), [0.028, h + 0.09, 0.028], 0.006, yaw);
        // Rails round it, and thin bars over the paper at the sides.
        for (const e of [-1, 1]) {
          flat.box(put(0, e * (h + 0.016), e < 0 ? 0 : -DEEP), [w, 0.022, 0.024], 0.004, yaw);
          flat.box(put(0, e * (h + 0.016), e < 0 ? -DEEP : 0), [w, 0.022, 0.024], 0.004, yaw);
          flat.box(put(s * (w + 0.012), e * (h + 0.016), -d), [0.024, 0.022, d], 0.004, yaw);
        }
        for (const e of [-0.34, 0.34])
          flat.box(put(s * (w + 0.004), 0, -d + e * d * 1.9), [0.006, h, 0.006], 0, yaw);
      }
      // A roof of thin boards, a raft under it.
      flat.box(put(0, h + 0.1, -d), [w + 0.13, 0.018, d + 0.13], 0.006, yaw);
      flat.box(put(0, h + 0.15, -d), [w * 0.6, 0.03, d * 0.6], 0.006, yaw);
      for (let i = -3; i <= 3; i++)
        flat.box(put((i * (w + 0.16)) / 3.4, -h - 0.33, -d), [w / 3.9, 0.05, d + 0.22], 0.01, yaw);
      for (const s of [-1, 1])
        for (const k of [-1, 1])
          flat.box(put(s * w * 0.85, -h - 0.17, -d + k * d * 0.8), [0.03, 0.14, 0.03], 0, yaw);
      const { mean } = SHEETS[work.id]!;
      const light = (out: number, k: number): void =>
        void kit.lamp(
          {
            kind: LightKind.spot,
            position: put(0, 0.1, out),
            direction: [k * Math.sin(yaw), -0.12, k * Math.cos(yaw)],
            color: [mean[0] * 9 + 1.6, mean[1] * 7 + 0.9, mean[2] * 5 + 0.35],
            range: 6.5,
            outer: 1.35,
            inner: 0.2,
          },
          -1,
        );
      light(0.06, 1);
      const mid = put(0, 0, -d);
      solids.push({
        min: [mid[0] - w - 0.12, 0, mid[2] - d - 0.12],
        max: [mid[0] + w + 0.12, 3, mid[2] + d + 0.12],
        yaw,
      });
      return hungStop(work, at, yaw, half);
    }),
  );

  // Hundreds of small ones: some float, some have let go of the water.
  const each = lean ? 9 : 24;
  const rnd = random(41);
  const flocks = await Promise.all(
    LANTERNS.map(async ({ work }) => {
      const { size } = SHEETS[work.id]!;
      const aspect = size[0] / size[1];
      const picture = await thumb(work.id, lean ? 160 : 320);
      const material = engine.addMaterial({
        baseColor: [0.05, 0.04, 0.03],
        roughness: 0.8,
        emissive: [2.3, 1.65, 1.1],
        picture,
      });
      const own = Array.from({ length: each }, (_, i) => {
        const a = rnd() * Math.PI * 2;
        const d = 5 + rnd() ** 1.5 * 46;
        // Never in the way.
        const side = Math.sin(a) < 0 ? -1 : 1;
        return {
          x: side * (7.6 + Math.abs(Math.sin(a)) * d),
          z: Math.cos(a) * d * 1.2 - 8,
          yaw: rnd() * 6.28,
          size: 0.5 + rnd() * 0.5,
          start: rnd() * RISE,
          floats: i % 3 !== 0,
          sway: rnd() * 6.28,
        };
      });
      return {
        own,
        low: (aspect > 1 ? 0.5 / aspect : 0.5) + 0.05,
        paper: createSwarm(kit, paper(aspect), material, each),
        sticks: createSwarm(kit, sticks(aspect), wood, each),
      };
    }),
  );
  for (const s of [-1, 1])
    kit.lamp(
      {
        kind: LightKind.spot,
        position: [s * 1.6, 0.25, GATE + 3.4],
        direction: [s * 0.35, 0.72, -0.6],
        color: [26, 13, 6],
        range: 15,
        outer: 0.75,
        inner: 0.2,
      },
      -1,
    );
  // Light on the water under a few of them.
  for (let i = 0; i < (lean ? 6 : 14); i++) {
    const a = (i / 14) * Math.PI * 2;
    kit.lamp(
      {
        kind: LightKind.point,
        position: [Math.sin(a) * 14, 1.1, Math.cos(a) * 17 - 6],
        direction: [0, -1, 0],
        color: [2.6, 1.3, 0.5],
        range: 9,
      },
      -1,
    );
  }

  const leafy = kit.shared({ baseColor: [0.02, 0.055, 0.022], roughness: 0.4 });
  const pink = kit.shared({
    baseColor: [0.7, 0.3, 0.4],
    roughness: 0.6,
    emissive: [0.05, 0.012, 0.022],
  });
  const pads = new Mesher();
  pads.grid(
    [0, 0.6, 0.97, 1].map((r) =>
      Array.from({ length: 23 }, (_, i): V3 => {
        const a = 0.12 + (i / 22) * (Math.PI * 2 - 0.24);
        return [
          Math.sin(a) * r,
          0.02 + (r === 1 ? 0.05 : 0) + 0.012 * Math.sin(a * 9) * r,
          Math.cos(a) * r,
        ];
      }),
    ),
  );
  const flower = new Mesher();
  for (const [n, long, up] of [
    [9, 1, 0.45],
    [8, 0.85, 0.9],
    [6, 0.55, 1.3],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + up;
      const at = (r: number, side: number, y: number): V3 => [
        Math.sin(a) * r + Math.cos(a) * side,
        y,
        Math.cos(a) * r - Math.sin(a) * side,
      ];
      const [r0, r1] = [0.12, 0.12 + long * Math.cos(up) * 0.8];
      const top = long * Math.sin(up) * 0.9;
      const tip = at(r1, 0, top);
      for (const s of [-1, 1]) {
        const mid = at((r0 + r1) / 2 + 0.08, s * 0.2, top * 0.42);
        const base = at(r0, 0, 0.02);
        flower.tri(base, mid, tip);
        flower.tri(base, tip, mid);
      }
    }
  const patches = random(8);
  const lotus = lean ? 60 : 150;
  const [leaves, flowers] = [
    createSwarm(kit, pads.build(50), leafy, lotus),
    createSwarm(kit, flower.build(30), pink, Math.round(lotus / 5)),
  ];
  for (let i = 0; i < lotus; i++) {
    const g = i % 9;
    const [gx, gz] = [(g % 2 ? 1 : -1) * (6.6 + (g % 3) * 1.1), 9 - g * 3.9];
    const [x, z] = [gx + (patches() - 0.5) * 3.4, gz + (patches() - 0.5) * 3.8];
    pose(leaves.data, i, x, 0, z, patches() * 6.28, 0.16 + patches() * 0.27);
    if (i < flowers.count) {
      const k = i * 5;
      const h = k % 9;
      pose(
        flowers.data,
        i,
        (h % 2 ? 1 : -1) * (6.6 + (h % 3) * 1.1) + (patches() - 0.5) * 2.6,
        0.05,
        9 - h * 3.9 + (patches() - 0.5) * 3,
        patches() * 6.28,
        0.13 + patches() * 0.07,
      );
    }
  }
  leaves.write();
  flowers.write();

  const spark = new Mesher();
  spark.box([0, 0, 0], [1, 1, 1]);
  const flies = createSwarm(
    kit,
    spark.build(),
    kit.shared({ baseColor: [0, 0, 0], roughness: 1, emissive: [9, 11, 2.2] }),
    lean ? 40 : 110,
  );
  // Rings that run over the water from every step.
  const ripple = new Mesher();
  ripple.grid(
    [1, 0.93, 0.86].map((r, i) =>
      Array.from({ length: 41 }, (_, k): V3 => {
        const a = (k / 40) * Math.PI * 2;
        return [Math.sin(a) * r, i === 1 ? 0.012 : 0, Math.cos(a) * r];
      }),
    ),
  );
  const RINGS = 12;
  const rings = createSwarm(
    kit,
    ripple.build(80),
    kit.shared({ baseColor: [0.02, 0.03, 0.045], roughness: 0.08, opacity: 0.5 }),
    RINGS,
  );
  const ages = new Float32Array(RINGS).fill(9);
  const from = new Float32Array(RINGS * 2);
  let next = 0;
  const last = [0, 0];

  let time = 0;
  const update = (dt: number, px: number, pz: number): void => {
    time += dt;
    for (const { own, low, paper: sheets, sticks: frame } of flocks) {
      for (let i = 0; i < own.length; i++) {
        const l = own[i]!;
        const t = (time + l.start) % RISE;
        const bob = 0.02 * Math.sin(time * 0.9 + l.sway);
        // Ten seconds of making up its mind, then up, and small at the end.
        const up = l.floats ? 0 : Math.max(0, t - 10);
        const y =
          low * l.size +
          bob +
          0.012 * up * up * (up < 25 ? 1 : 0) +
          (up >= 25 ? 7.5 + (up - 25) * 0.6 : 0);
        const fade = l.floats ? 1 : Math.min(1, t / 3, (RISE - t) / 6);
        const s = l.size * fade;
        const x = l.x + 0.7 * Math.sin(time * 0.05 + l.sway) + up * 0.03;
        const z = l.z + 0.7 * Math.cos(time * 0.043 + l.sway * 2);
        const yaw = l.yaw + 0.25 * Math.sin(time * 0.08 + l.sway);
        const roll = 0.035 * Math.sin(time * 0.8 + l.sway * 3);
        pose(sheets.data, i, x, y, z, yaw, s, s, s, roll);
        pose(frame.data, i, x, y, z, yaw, s, s, s, roll);
      }
      sheets.write();
      frame.write();
    }
    for (let i = 0; i < flies.count; i++) {
      const g = i % 9;
      const [gx, gz] = [(g % 2 ? 1 : -1) * (6.4 + (g % 3)), 9 - g * 3.9];
      const blink = Math.max(0, Math.sin(time * (0.9 + (i % 7) * 0.13) + i * 1.7)) ** 3;
      pose(
        flies.data,
        i,
        gx + 1.9 * Math.sin(time * 0.23 + i * 2.1) + 0.4 * Math.sin(time * 1.1 + i),
        0.6 + 0.5 * Math.sin(time * 0.31 + i * 1.3) + 0.12 * Math.sin(time * 1.7 + i),
        gz + 2.1 * Math.cos(time * 0.19 + i * 1.9),
        0,
        0.0085 * blink,
      );
    }
    flies.write();
    if (Math.hypot(px - last[0]!, pz - last[1]!) > 0.75) {
      last[0] = px;
      last[1] = pz;
      ages[next] = 0;
      from[next * 2] = px;
      from[next * 2 + 1] = pz;
      next = (next + 1) % RINGS;
    }
    for (let i = 0; i < RINGS; i++) {
      ages[i]! += dt;
      const a = ages[i]!;
      const s = a > 2.6 ? 0 : 0.18 + a * 0.62;
      pose(rings.data, i, from[i * 2]!, 0.004, from[i * 2 + 1]!, 0, s, s * (1 - a / 2.6), s);
    }
    rings.write();
  };
  update(0, 0, 12);
  return {
    stops,
    solids,
    lift: LIFT,
    air: { ground: "water", echo: 0.35, long: true } as const,
    update,
  };
}

export const LAKE: Recipe = { surfaces: ["steel", "oak"], scans: [], build };
