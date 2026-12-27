/**
 * The Ring: a station in orbit whose floor is the inside of a wheel. One walks along a straight corridor that closes
 * after 126 m; everything that is built, lit and seen is bent into the ring on its way to the engine.
 */
import { isLean, type Light, LightKind, type MaterialId, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Work } from "../art/catalogue";
import type { Stop } from "../art/hang";
import type { Block } from "../build/things";
import { random } from "../look/kit";
import { local } from "../plan";
import type { Recipe } from "./floors";
import { heightOf, moved, roundStop, type Tools, wallStop } from "./place";

/** Metres from the axis to the floor. */
export const R = 20;
/** Metres once around. */
export const AROUND = 2 * Math.PI * R;
/** The wall that pictures hang on, metres from the middle; its height; where the hub begins. */
const WALL = 6.95;
const HIGH = 4.2;
const HUB = 16;
const BAYS = 24;
const BAY = AROUND / BAYS;
/** Seconds in which the stars go round once. */
const DAY = 260;
const LIFT = { at: [-4.1, 0, 0], yaw: Math.PI / 2 } as const;

/** From the corridor onto the ring. Does not allocate when `out` is given. */
export function bent(x: number, y: number, z: number, out: number[] | Float32Array, o = 0): void {
  const a = z / R;
  out[o] = x;
  out[o + 1] = R - (R - y) * Math.cos(a);
  out[o + 2] = (R - y) * Math.sin(a);
}
/** The same for a direction at `z`. */
function leaned(z: number, out: number[] | Float32Array, o = 0): void {
  const a = z / R;
  const [y, t] = [out[o + 1]!, out[o + 2]!];
  out[o + 1] = y * Math.cos(a) + t * Math.sin(a);
  out[o + 2] = t * Math.cos(a) - y * Math.sin(a);
}
export function bendMesh({ vertices: v }: MeshData): void {
  for (let i = 0; i < v.length; i += 8) {
    const z = v[i + 2]!;
    bent(v[i]!, v[i + 1]!, z, v, i);
    leaned(z, v, i + 3);
  }
}
/** For what must stay stiff: placed on the ring as a whole, at `z`. */
function stiff(mesh: MeshData, z: number): MeshData {
  const a = z / R;
  const { vertices: v } = mesh;
  for (let i = 0; i < v.length; i += 8) {
    const [y, t] = [v[i + 1]!, v[i + 2]!];
    v[i + 1] = R - (R - y) * Math.cos(a) + t * Math.sin(a);
    v[i + 2] = (R - y) * Math.sin(a) + t * Math.cos(a);
    leaned(z, v, i + 3);
  }
  return mesh;
}
function bendLight(light: Light): Light {
  const position: [number, number, number] = [0, 0, 0];
  const direction: [number, number, number] = [...light.direction];
  bent(...light.position, position);
  leaned(light.position[2], direction);
  return { ...light, position, direction };
}

const SAAM = "American Art Museum";
const AIR = "National Air and Space Museum";
const OIL = "Oil on canvas";
const PICTURES: readonly { work: Work; z: number; side: 1 | -1; width: number }[] = [
  {
    work: {
      id: "ryder-moon",
      title: "Moonlight",
      artist: "Albert Pinkham Ryder",
      year: "1887",
      medium: "Oil on mahogany panel, 45 cm wide, enlarged",
      museum: SAAM,
      text: "Ryder lived in New York among heaps of rubbish and walked at night to look at the moon. He painted for years on the same picture, one wet layer over the other, with wax and tobacco juice, and so his seas are cracking to this day. He knew the moon by heart. He never saw it as you see it here, without the air in between.",
    },
    z: -13.1,
    side: 1,
    width: 2.5,
  },
  {
    work: {
      id: "limache",
      title: "Full Moon, Limache, Chile",
      artist: "Alfredo Helsby",
      year: "undated",
      medium: "Oil on canvas, enlarged",
      museum: SAAM,
      text: "A moon in the south, over a warm evening in Chile. Down there it stands on its head: whoever travels from Europe looks for the face in it, and finds it upside down. Up here there is no right way round. Walk to the other side of the ring and look up at this picture.",
    },
    z: -13.1,
    side: -1,
    width: 1.9,
  },
  {
    work: {
      id: "harbor",
      title: "Untitled (Moon over a Harbor)",
      artist: "Edward Mitchell Bannister",
      year: "about 1868",
      medium: "Oil on fiberboard, 61 cm wide, enlarged",
      museum: SAAM,
      text: "When Bannister won the first prize in Philadelphia in 1876, the jury wanted to take it back as soon as they saw that he was Black. The other painters protested, and he kept it. He sailed his own little yacht, and he painted what one sees from it at night: nearly nothing, and a light.",
    },
    z: 13.1,
    side: -1,
    width: 3,
  },
  {
    work: {
      id: "oilwell",
      title: "Burning Oil Well at Night, near Rouseville, Pennsylvania",
      artist: "James Hamilton",
      year: "about 1861",
      medium: "Oil on paperboard, 41 cm wide, enlarged",
      museum: SAAM,
      text: "In April 1861 a drill near Rouseville struck oil that shot up, and somebody was smoking. It burnt for three days, and nineteen people died. Hamilton painted the first great fire of the age of oil when that age was two years old. The rockets that build a place like this one burn the same stuff, only cleaner.",
    },
    z: 23.6,
    side: 1,
    width: 2.1,
  },
  {
    work: {
      id: "aurora",
      title: "Aurora Borealis",
      artist: "Frederic Edwin Church",
      year: "1865",
      medium: OIL,
      museum: SAAM,
      text: "You know this one from the museum. From here one sees what Church could only guess: the northern lights are a ring as well, a crown around the pole, a hundred kilometres high. A station flies above it. Those who live there for half a year say that they switch off the lamps, and go to the window.",
    },
    z: -28.8,
    side: 1,
    width: 3.4,
  },
  {
    work: {
      id: "cotopaxi",
      title: "Cotopaxi",
      artist: "Frederic Edwin Church",
      year: "1855",
      medium: OIL,
      museum: SAAM,
      text: "A volcano on the equator. Because the Earth is thicker there, the summits of Ecuador are nearer to the stars than Mount Everest is. Church stood below and looked up. The first people who looked down on Cotopaxi from space did it 106 years later.",
    },
    z: 28.8,
    side: -1,
    width: 3,
  },
];
const APOLLO: Work = {
  id: "apollo",
  title: "Command Module Columbia, Apollo 11",
  artist: "North American Rockwell",
  year: "July 1969",
  medium: "Aluminium, steel and titanium, in its true size",
  museum: AIR,
  text: "This is the size of it. Three men lived in there for eight days, and it is the only part of a rocket as high as a cathedral that came home. While Armstrong and Aldrin walked on the Moon, Michael Collins flew round it in here, alone, and out of reach of every other human being each time he was behind it. He wrote that he had enjoyed it, and that he had hot coffee. The brown is the heat shield: that is what coming home costs.",
};
const BELL: Work = {
  id: "x1",
  title: "Bell X-1, “Glamorous Glennis”",
  artist: "Bell Aircraft Corporation",
  year: "1946",
  medium: "Aluminium, orange paint, in its true size",
  museum: AIR,
  text: "It has the shape of a bullet, because a bullet was the only thing known to fly faster than sound without falling apart. On 14 October 1947 Chuck Yeager dropped in it out of a bomber and was the first to do it, at Mach 1.06. He had broken two ribs on a horse two nights before, and had told nobody but his friend, who sawed off a broomstick, so that he could shut the hatch. Glennis was his wife.",
};
const FLYER: Work = {
  id: "flyer",
  title: "1903 Wright Flyer",
  artist: "Wilbur and Orville Wright",
  year: "1903",
  medium: "Spruce, ash and muslin, in its true size",
  museum: AIR,
  text: "The first flight took twelve seconds and went over 37 metres. You could do that here in the corridor. The brothers built bicycles, and what is new in this machine is not the motor, it is that somebody can steer it. Sixty-six years later Neil Armstrong carried a piece of this cloth and a splinter of its propeller in his pocket to the Moon. Its capsule stands a few steps further on.",
};
const CASSIOPEIA: Work = {
  id: "cassiopeia",
  title: "Cassiopeia A",
  artist: "Chandra X-ray Observatory and others",
  year: "exploded about 1680",
  medium: "Model from measurements; the colours are elements and shock waves",
  museum: AIR,
  text: "A star that blew up, as a sculpture. It is eleven thousand light years away, and ten light years wide. Telescopes measured how fast each part of it flies towards us or away from us, and so one could model it in the round: iron, silicon, the jets at both sides. The calcium in your bones and the iron in your blood were made in such a star. In a way this is a portrait.",
};

type Profile = readonly (readonly [x: number, y: number])[];

async function build({ kit, shape, skin, hang, thumb }: Tools) {
  const { engine } = kit;
  const { environment } = engine;
  const { m } = { m: kit.materials };
  const lean = isLean(engine.context.quality.tier);
  Object.assign(environment, {
    night: 0,
    sky: 0,
    ambient: [0.085, 0.088, 0.098],
    fogColor: [0, 0, 0],
    fogDensity: 0,
    exposure: 0.95,
    clouds: 0,
  });
  const sun: [number, number, number] = [-0.6, 0.8, 0];
  environment.sun = { direction: sun, color: [7.5, 7, 6.4] };

  /** Meshes that are where they belong already. */
  const placed = new WeakSet<MeshData>();
  kit.shape = {
    mesh(mesh) {
      if (!placed.has(mesh)) bendMesh(mesh);
    },
    light: bendLight,
  };
  const put = (mesh: MeshData, material: MaterialId, shadow = true): void => {
    placed.add(mesh);
    kit.raw(mesh, material, -1, shadow);
  };
  /** A profile drawn once around: along a floor it runs from left to right. */
  const around = (material: MaterialId, profile: Profile, shadow = true, steps = 240): void =>
    kit
      .round(material, -1, shadow)
      .grid(
        Array.from({ length: steps + 1 }, (_, i) =>
          profile.map(([x, y]): V3 => [x, y, (0.5 - i / steps) * AROUND]),
        ),
      );
  /** A bar of that cross-section, once around. */
  const bar = (
    material: MaterialId,
    [x0, x1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    shadow = true,
  ): void =>
    around(
      material,
      [
        [x0, y0],
        [x0, y1],
        [x1, y1],
        [x1, y0],
        [x0, y0],
      ],
      shadow,
    );

  const hull = kit.tex("hull", [0.5, 0.5, 0.485], 0.9);
  const shade = kit.tex("hull", [0.2, 0.21, 0.225], 0.9);
  const dark = kit.shared({ baseColor: [0.035, 0.037, 0.042], roughness: 0.5 });
  const orange = kit.shared({ baseColor: [0.75, 0.16, 0.025], roughness: 0.4, clearcoat: 0.4 });
  const cloth = kit.tex("fabric", [0.5, 0.13, 0.05]);
  const strip = kit.shared({
    baseColor: [0.4, 0.35, 0.3],
    roughness: 0.5,
    emissive: [5, 3.6, 2.2],
  });
  const cool = kit.shared({ baseColor: [0.4, 0.4, 0.4], roughness: 0.5, emissive: [7, 7.4, 8] });

  // The floor: oak down the middle, lines of light beside it, hull up to the walls.
  around(m.boards, [
    [-2.3, 0],
    [2.3, 0],
  ]);
  for (const s of [-1, 1]) {
    const line = (a: number, b: number, y: number): Profile =>
      s > 0
        ? [
            [a, y],
            [b, y],
          ]
        : [
            [-b, y],
            [-a, y],
          ];
    around(strip, line(2.3, 2.36, -0.004), false);
    around(shade, line(2.36, 6.5, 0));
    const wall: [number, number][] = [
      [6.5, 0],
      [WALL, 0.42],
      [WALL, HIGH],
    ];
    around(dark, s > 0 ? wall : wall.map(([x, y]): [number, number] => [-x, y]).toReversed());
    const out = (a: number, b: number): readonly [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    bar(orange, out(6.9, 6.95), [3.02, 3.1]);
    bar(hull, out(6.72, 7.2), [HIGH, HIGH + 0.2]);
    bar(cool, out(6.76, 6.8), [HIGH - 0.03, HIGH + 0.001], false);
    for (const y of [8.2, 12.2]) bar(hull, out(6.9, 7.06), [y, y + 0.12]);
    // Glass up to the hub.
    if (!lean)
      around(
        kit.shared({ baseColor: [0.3, 0.36, 0.38], roughness: 0.03, opacity: 0.03 }),
        s > 0
          ? [
              [7.02, HIGH + 0.2],
              [7.02, HUB],
            ]
          : [
              [-7.02, HUB],
              [-7.02, HIGH + 0.2],
            ],
        false,
        120,
      );
    // The outside of the wall, for the sun.
    around(
      hull,
      s > 0
        ? [
            [7.2, HIGH + 0.1],
            [7.2, -0.3],
          ]
        : [
            [-7.2, -0.3],
            [-7.2, HIGH + 0.1],
          ],
      true,
      120,
    );
  }
  // The hub, with the light that is the sun of the house.
  around(
    shade,
    [
      [7.3, HUB],
      [-7.3, HUB],
    ],
    true,
    96,
  );
  for (const x of [-4.4, 0, 4.4]) bar(hull, [x - 0.9, x + 0.9], [HUB - 0.16, HUB + 0.1]);
  for (const x of [-2.2, 2.2]) bar(cool, [x - 0.5, x + 0.5], [HUB - 0.05, HUB + 0.1], false);

  // First of all pictures, as long as there is room for it.
  const earth = await thumb("earth", lean ? 1000 : 2032);
  const flat = kit.flat(hull, -1);
  for (let k = 0; k < BAYS; k++) {
    const z = (k + 0.5 - BAYS / 2) * BAY;
    const middle = z - BAY / 2;
    for (const s of [-1, 1]) {
      // A rib, and its spoke to the hub.
      flat.box([s * 6.8, HIGH / 2, z], [0.24, HIGH / 2, 0.17], 0.03);
      kit.flat(orange, -1).box([s * 6.555, 1.2, z], [0.006, 0.42, 0.05]);
      for (let y = HIGH + 0.2; y < HUB - 0.1; y += (HUB - HIGH - 0.2) / 4)
        flat.box([s * 6.98, y + 1.45, z], [0.13, 1.46, 0.17]);
      // Two panels to a bay below the line, one above it. The lift has its own wall.
      for (const h of [-1, 1])
        flat.box([s * 6.92, 1.74, middle + h * 1.12], [0.04, 1.2, 1.1], 0.02);
      kit.flat(shade, -1).box([s * 6.92, 3.62, middle], [0.035, 0.46, 2.3], 0.02);
      kit.flat(cool, -1, false).box([s * 6.88, 3.22, middle], [0.012, 0.018, 1.9]);
    }
    if (k % 2) continue;
    kit.lamp(
      {
        kind: LightKind.spot,
        position: [0, HUB - 0.4, middle],
        direction: [0, -1, 0],
        color: [88, 90, 96],
        range: 21,
        outer: 0.95,
        inner: 0.25,
      },
      -1,
    );
  }

  const solids: Block[] = [
    { min: [-9, -1, -AROUND], max: [9, 0, AROUND] },
    ...[-1, 1].map((s): Block => ({
      min: [Math.min(s * 6.5, s * 9), 0, -AROUND],
      max: [Math.max(s * 6.5, s * 9), 5, AROUND],
    })),
  ];
  const stops: Stop[] = [];

  // Trees in troughs, and seats before some of them.
  const rnd = random(5);
  const bark = kit.shared({ baseColor: [0.16, 0.12, 0.085], roughness: 0.9 });
  const soil = kit.shared({ baseColor: [0.035, 0.024, 0.016], roughness: 1 });
  const greens = (
    [
      [0.075, 0.15, 0.035],
      [0.12, 0.19, 0.045],
      [0.05, 0.12, 0.05],
    ] as const
  ).map((c) => kit.shared({ baseColor: [...c], roughness: 0.5, translucency: 0.45, sway: 0 }));
  const leaf = (into: Mesher, at: V3, long: number, wide: number): void => {
    const [a, p] = [rnd() * 6.28, rnd() * 1.6 - 0.5];
    const d: V3 = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)];
    const w: V3 = [Math.cos(a) * wide, (rnd() - 0.5) * wide, -Math.sin(a) * wide];
    const by = (k: number, s: number): V3 => [
      at[0] + d[0] * long * k + w[0] * s,
      at[1] + d[1] * long * k + w[1] * s,
      at[2] + d[2] * long * k + w[2] * s,
    ];
    into.tri(by(0, 0), by(0.45, 1), by(1, 0));
    into.tri(by(0, 0), by(1, 0), by(0.45, -1));
  };
  const trough = (x: number, z: number, tree: boolean): void => {
    const half = 1.75;
    kit.flat(hull, -1).box([x, 0.26, z], [0.52, 0.26, half], 0.05);
    kit.flat(m.oak, -1).box([x, 0.535, z], [0.56, 0.02, half + 0.04], 0.008);
    kit.flat(soil, -1).box([x, 0.545, z], [0.44, 0.02, half - 0.1]);
    kit.flat(strip, -1, false).box([x, 0.012, z], [0.525, 0.01, half + 0.005]);
    solids.push({ min: [x - 0.56, 0, z - half], max: [x + 0.56, 0.56, z + half] });
    const s = Math.sign(x);
    for (let i = 0; i < (lean ? 110 : 330); i++) {
      const at: V3 = [
        x + (rnd() - 0.5) * 0.85,
        0.52 + rnd() ** 2 * 0.42,
        z + (rnd() - 0.5) * (half * 1.9),
      ];
      leaf(kit.flat(greens[i % 3]!, -1), at, 0.16 + rnd() * 0.24, 0.02 + rnd() * 0.025);
    }
    if (!tree) return;
    for (const h of [-0.95, 0.95]) {
      const root: V3 = [x, 0.5, z + h + (rnd() - 0.5) * 0.3];
      const top = 2.3 + rnd() * 0.8;
      const fork: V3 = [x - s * 0.16, 1.25 + rnd() * 0.3, root[2] + (rnd() - 0.5) * 0.3];
      kit.round(bark, -1).pipe([root, [x + 0.04, 0.9, root[2] + 0.05], fork], 0.042, 8);
      for (let b = 0; b < 5; b++) {
        const a = b * 1.256 + rnd();
        const tip: V3 = [
          fork[0] + Math.sin(a) * 0.5 - s * 0.12,
          top + (rnd() - 0.4) * 0.55,
          fork[2] + Math.cos(a) * 0.62,
        ];
        const mid: V3 = [
          fork[0] + (tip[0] - fork[0]) * 0.6,
          fork[1] + (tip[1] - fork[1]) * 0.45,
          fork[2] + (tip[2] - fork[2]) * 0.6,
        ];
        kit.round(bark, -1).pipe([fork, mid, tip], 0.017, 6);
        for (let i = 0; i < (lean ? 60 : 190); i++) {
          const [u, v] = [rnd() * 6.28, Math.acos(rnd() * 2 - 1)];
          const r = 0.5 * rnd() ** 0.45;
          leaf(
            kit.flat(greens[(b + i) % 3]!, -1),
            [
              tip[0] + Math.sin(v) * Math.sin(u) * r,
              tip[1] + Math.cos(v) * r * 0.75,
              tip[2] + Math.sin(v) * Math.cos(u) * r,
            ],
            0.09 + rnd() * 0.07,
            0.017 + rnd() * 0.012,
          );
        }
      }
    }
  };
  const seat = (x: number, z: number): void => {
    kit.flat(cloth, -1).box([x, 0.4, z], [0.32, 0.07, 1], 0.05);
    kit.flat(hull, -1).box([x, 0.17, z], [0.2, 0.17, 0.8], 0.04);
    solids.push({ min: [x - 0.32, 0, z - 1], max: [x + 0.32, 0.47, z + 1] });
  };
  for (const [x, z, tree] of [
    [5.75, -5.24, true],
    [5.75, 5.24, true],
    [-5.75, -5.24, true],
    [-5.75, 5.24, true],
    [5.75, 13.1, false],
    [-5.75, 20.94, true],
    [5.75, -20.94, true],
    [-5.75, -28.8, true],
    [5.75, 33.5, true],
    [-5.75, 39.3, true],
    [5.75, 47.1, true],
    [-5.75, 52.4, true],
    [5.75, -52.4, true],
    [-5.75, -49.7, true],
    [5.75, -39.3, false],
    [-5.75, -36.6, true],
  ] as const)
    trough(x, z, tree);
  for (const [x, z] of [
    [4.4, -5.24],
    [4.4, 5.24],
    [-3.5, 24.6],
    [3.4, -26],
    [-4.3, 52.4],
  ] as const)
    seat(x, z);

  await Promise.all(
    PICTURES.map(async ({ work, z, side, width }) => {
      const high = heightOf(work.id, width);
      const yaw = (-side * Math.PI) / 2;
      const at: V3 = [side * 6.8, 1.78, z];
      const half = await hang(work.id, at, yaw, width, { relief: 0.5 });
      const [w, h] = [width / 2 + 0.03, high / 2 + 0.03];
      const box = (u: number, y: number, hu: number, hy: number): void =>
        kit.flat(dark, -1).box(local(at, yaw, u, y, -0.03), [hu, hy, 0.045], 0.004, yaw);
      for (const s of [-1, 1]) {
        box(s * w, 0, 0.022, h + 0.02);
        box(0, s * h, w, 0.022);
      }
      kit.lamp(
        {
          kind: LightKind.spot,
          position: local(at, yaw, 0, 2.3, 1.9),
          direction: local([0, 0, 0], yaw, 0, -0.77, -0.64),
          color: [26, 23, 19],
          range: 7,
          outer: 0.62,
          inner: 0.3,
        },
        -1,
      );
      stops.push(wallStop(work, at, yaw, half));
    }),
  );

  /** Stiff things on the ring: `y` above the floor. */
  const whole = async (
    ids: readonly (readonly [string, Parameters<typeof skin>[1]?])[],
    x: number,
    y: number,
    z: number,
    yaw = 0,
    size = 1,
  ): Promise<void> => {
    await Promise.all(
      ids.map(async ([id, look]) => {
        const [mesh, material] = await Promise.all([shape(id, size), skin(id, look)]);
        put(stiff(moved(mesh, [x, y, 0], yaw), z), material);
      }),
    );
  };
  const spotOn = (from: V3, to: V3, color: V3, outer: number, castsShadow = false): void =>
    void kit.lamp(
      {
        kind: LightKind.spot,
        position: from,
        direction: ((): V3 => {
          const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
          const l = Math.hypot(...d);
          return [d[0] / l, d[1] / l, d[2] / l];
        })(),
        color,
        range: 13,
        outer,
        inner: outer * 0.4,
        castsShadow,
      },
      -1,
    );
  const wire = (from: V3, to: V3): void => kit.round(m.darkSteel, -1).pipe([from, to], 0.008, 6);
  const plinth = (z: number, r: number, h: number): void => {
    const round = (material: MaterialId, profile: Profile, shadow = true): void =>
      kit.round(material, -1, shadow).lathe(profile, 72, [0, 0, z], "y");
    round(
      hull,
      [
        [0, h],
        [r - 0.03, h],
        [r, h - 0.03],
        [r, 0.05],
        [r - 0.06, 0.05],
        [r - 0.06, 0],
      ]
        .map(([a, b]): [number, number] => [b!, a!])
        .toReversed(),
    );
    solids.push({ min: [-r * 0.9, 0, z - r * 0.9], max: [r * 0.9, h, z + r * 0.9] });
  };

  const [apollo, nova, bell] = [-41.9, -20.94, 41.9];
  plinth(apollo, 2.5, 0.3);
  await whole([["apollo-shell"], ["apollo-top"]], 0, 0.5, apollo, 0.5);
  kit.round(dark, -1).lathe(
    [
      [0.62, 1.3],
      [0.3, 1.2],
    ],
    48,
    [0, 0, apollo],
    "y",
  );
  solids.push({ min: [-1.8, 0, apollo - 1.8], max: [1.8, 3, apollo + 1.8] });
  for (const s of [-1, 1]) {
    spotOn([s * 5.5, 4, apollo + 3.6], [0, 1.4, apollo], [70, 62, 52], 0.55, !lean && s > 0);
    spotOn([s * 5.5, 4, apollo - 3.6], [0, 1.4, apollo], [40, 42, 50], 0.55);
  }
  stops.push({ ...roundStop(APOLLO, [0, 1.6, apollo], 3.9, 2.8), far: 2.4 });

  plinth(nova, 0.75, 0.5);
  await whole([["cassiopeia", { glow: 0.9 }]], 0, 0.72, nova, 0.6, 2.3);
  solids.push({ min: [-0.85, 0, nova - 0.85], max: [0.85, 2.6, nova + 0.85] });
  spotOn([1.6, 4, nova + 1.8], [0, 1.5, nova], [18, 18, 22], 0.6);
  stops.push({ ...roundStop(CASSIOPEIA, [0, 1.62, nova], 2.3, 1.8), far: 1.4 });

  await whole([["x1", { roughness: 0.42 }]], 0, 3.1, bell, 0.22);
  for (const s of [-1, 1]) {
    wire([s * 2.4, 4.45, bell], [s * 6.95, 8.2, bell]);
    wire([s * 0.1, 4.75, bell + 2.4], [s * 6.95, 8.2, bell + 2.6]);
    spotOn([s * 5, 0.6, bell + 2.6], [0, 4.2, bell], [60, 56, 48], 0.75);
    spotOn([s * 6.3, 6.4, bell - 2], [0, 4.2, bell], [60, 60, 62], 0.75);
  }
  stops.push({ ...roundStop(BELL, [0, 4.4, bell], 8.6, 3.2), far: 4.5 });

  await whole(
    [["wright-wings", { roughness: 0.8 }], ["wright-filler"], ["wright-engine"]],
    0,
    2.75,
    AROUND / 2,
    0,
  );
  for (const e of [-1, 1]) {
    const z = (e * AROUND) / 2;
    for (const s of [-1, 1]) {
      if (e > 0) {
        wire([s * 3, 5.1, z - 0.3], [s * 6.95, 8.2, z - 0.3]);
        spotOn([s * 5.6, 0.7, z - 3], [0, 3.8, z], [60, 52, 40], 0.85);
        spotOn([s * 5.6, 6.6, z - 3.2], [0, 3.8, z], [60, 56, 50], 0.8);
        spotOn([s * 5.6, 0.7, z - AROUND + 3], [0, 3.8, z - AROUND], [44, 40, 34], 0.85);
      }
    }
    stops.push({ ...roundStop(FLYER, [0, 4.1, z], 12.3, 2.6), far: 5 });
  }

  // Outside: all of it turns about the axis, which means that we do.
  const outside = engine.createTransforms(1);
  const turn = new Float32Array(16);
  turn[0] = turn[15] = 1;
  turn[13] = R;
  const beyond = (mesh: MeshData, material: MaterialId): void =>
    void engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: outside,
      instances: new Uint32Array([0]),
      castsShadow: false,
    });
  const globe: V3 = [470, -70, 40];
  const wide = 285;
  const ball = (r: number, long: number, lat: number): MeshData => {
    const vertices: number[] = [];
    const indices: number[] = [];
    const [ct, st, cy, sy] = [Math.cos(0.5), Math.sin(0.5), Math.cos(2.5), Math.sin(2.5)];
    for (let j = 0; j <= lat; j++)
      for (let i = 0; i <= long; i++) {
        const [a, b] = [(i / long) * Math.PI * 2 + Math.PI, Math.PI / 2 - (j / lat) * Math.PI];
        const [x, y, z] = [Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)];
        const [u, w] = [cy * x + sy * z, cy * z - sy * x];
        const n: V3 = [ct * u - st * y, st * u + ct * y, w];
        vertices.push(...n.map((v, k) => globe[k]! + v * r), ...n, i / long, j / lat);
        if (i < long && j < lat) {
          const o = j * (long + 1) + i;
          indices.push(o, o + long + 1, o + 1, o + 1, o + long + 1, o + long + 2);
        }
      }
    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
  };
  beyond(
    ball(wide, 64, 32),
    engine.addMaterial({
      baseColor: [1, 1, 1],
      roughness: 0.75,
      picture: earth,
    }),
  );
  // Its air, as thin as it is: rings around the disc that one sees.
  {
    const away = Math.hypot(globe[0], globe[1], globe[2]);
    const to: V3 = [globe[0] / away, globe[1] / away, globe[2] / away];
    const l = Math.hypot(to[0], to[2]);
    const side: V3 = [-to[2] / l, 0, to[0] / l];
    const up: V3 = [
      side[1] * to[2] - side[2] * to[1],
      side[2] * to[0] - side[0] * to[2],
      side[0] * to[1] - side[1] * to[0],
    ];
    const rim = (wide * away) / Math.sqrt(away * away - wide * wide);
    const BANDS = 9;
    for (let b = 0; b < BANDS; b++) {
      const k = Math.exp(-b * 0.55);
      const rings = [0.985 + b * 0.0026 + (b ? 0.015 : 0), 1 + (b + 1) * 0.0026];
      const mesh = new Mesher();
      mesh.grid(
        rings.toReversed().map((r) =>
          Array.from({ length: 129 }, (_, i): V3 => {
            const a = (i / 128) * Math.PI * 2;
            const [c, s] = [Math.cos(a) * r * rim, Math.sin(a) * r * rim];
            const at = (j: 0 | 1 | 2): number => globe[j] + side[j] * c + up[j] * s;
            return [at(0), at(1), at(2)];
          }),
        ),
      );
      const data = mesh.build(60);
      // Seen from here only: both sides.
      const both = new Uint32Array(data.indices.length * 2);
      both.set(data.indices);
      both.set(data.indices.toReversed(), data.indices.length);
      beyond(
        { vertices: data.vertices, indices: both },
        kit.shared({
          baseColor: [0, 0, 0],
          roughness: 1,
          emissive: [0.5 * k * k, 1.25 * k, 2.7 * k],
        }),
      );
    }
  }
  // Stars, and more of them along the Milky Way.
  for (const [n, size, glow, seed] of [
    [1500, 0.75, 1.1, 3],
    [420, 1.05, 3, 4],
    [70, 1.7, 9, 5],
  ] as const) {
    const star = random(seed);
    const mesh = new Mesher();
    for (let i = 0; i < n; i++) {
      const [a, h] = [star() * Math.PI * 2, star() * 2 - 1];
      const band = i % 2 ? h : h * Math.abs(h) * 0.35;
      const c = Math.sqrt(1 - band * band);
      const d: V3 = [
        c * Math.cos(a),
        band * 0.8 + c * Math.sin(a) * 0.6,
        c * Math.sin(a) * 0.8 - band * 0.6,
      ];
      const l = Math.hypot(d[0], d[2]) || 1;
      const [u, v]: [V3, V3] = [
        [d[2] / l, 0, -d[0] / l],
        [(-d[1] * d[0]) / l, l, (-d[1] * d[2]) / l],
      ];
      const s = size * (0.6 + star() * 0.7);
      const on = (j: 0 | 1 | 2, e: number, f: number): number =>
        d[j] * 900 + (u[j] * e + v[j] * f) * s;
      const p = (e: number, f: number): V3 => [on(0, e, f), on(1, e, f), on(2, e, f)];
      mesh.face([p(-1, 0), p(0, -1), p(1, 0), p(0, 1)], [-d[0], -d[1], -d[2]]);
    }
    beyond(
      mesh.build(),
      kit.shared({
        baseColor: [0, 0, 0],
        roughness: 1,
        emissive: [glow, glow * 0.95, glow * 0.88],
      }),
    );
  }
  {
    const disc = new Mesher();
    disc.box([-0.6 * 880, 0.8 * 880, 0], [6, 6, 6], 3);
    beyond(
      disc.build(40),
      kit.shared({ baseColor: [0, 0, 0], roughness: 1, emissive: [900, 820, 700] }),
    );
  }
  const [shuttle, tiles] = await Promise.all([
    shape("discovery"),
    skin("discovery", { roughness: 0.55 }),
  ]);
  beyond(moved(shuttle, [47, -9, -6], 0.9), tiles);

  // Our own wings of solar cells, on a mast out of the hub, away from the Earth.
  {
    const [mast, cells, gold] = [new Mesher(), new Mesher(), new Mesher()];
    mast.pipe(
      [
        [-7, R, 0],
        [-42, R, 0],
      ],
      0.9,
      24,
    );
    mast.pipe(
      [
        [7, R, 0],
        [12, R, 0],
      ],
      2.2,
      32,
    );
    for (const x of [-24, -36])
      for (const s of [-1, 1]) {
        gold.box([x, R + s * 13, 0], [0.12, 12, 0.12]);
        for (let i = 0; i < 6; i++)
          for (const e of [-1, 1])
            cells.box([x + e * 2.35, R + s * (3.6 + i * 3.8), 0], [2.1, 1.8, 0.04]);
      }
    put(mast.build(40), hull);
    put(
      cells.build(),
      kit.shared({ baseColor: [0.012, 0.02, 0.075], roughness: 0.22, metallic: 0.3, clearcoat: 1 }),
    );
    put(gold.build(), m.brass);
  }

  let time = 20;
  let here = 0;
  const update = (dt: number, _x: number, z: number): void => {
    here = z;
    time += dt;
    const a = (time / DAY) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    turn[5] = turn[10] = c;
    turn[6] = s;
    turn[9] = -s;
    outside.write(turn);
    sun[1] = 0.8 * c;
    sun[2] = 0.8 * s;
  };
  update(0, 0, 0);

  const point = [0, 0, 0];
  return {
    stops,
    solids,
    lift: LIFT,
    loop: AROUND,
    air: { ground: "metal", echo: 0.45, long: true } as const,
    update,
    bend(
      camera: Parameters<NonNullable<import("./place").Built["bend"]>>[0],
      stop: Stop | null,
      near: number,
    ): void {
      const { position, target } = camera;
      let z = position[2]!;
      // On the way to a work the ground under the camera is somewhere in between.
      if (stop && near > 0) z = here + (stop.at[2] - here) * near;
      const a = z / R;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (const p of [position, target] as const) {
        const [y, t] = [p[1]!, p[2]! - z];
        bent(p[0]!, y, z, point);
        p[1] = point[1]! + t * s;
        p[2] = point[2]! + t * c;
      }
      camera.up[0] = 0;
      camera.up[1] = c;
      camera.up[2] = -s;
    },
  };
}

export const RING: Recipe = {
  surfaces: ["steel", "oak", "hull", "fabric", "polished"],
  scans: [
    "apollo-shell",
    "apollo-top",
    "x1",
    "wright-wings",
    "wright-filler",
    "wright-engine",
    "cassiopeia",
    "discovery",
  ],
  build,
};
