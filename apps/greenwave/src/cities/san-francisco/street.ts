/** What stands in its streets: signals and lamps of its own, the cable car line on California Street, the bridge's lamps, fog in the Gate. */
import type { Material, MeshData } from "@vektor/engine";
import { strip } from "@vektor/racing";
import { Mesher, type V3 } from "@vektor/shell";
import { type Vehicles, hull, lamps, look, newYork, wheels } from "../../cars/traffic";
import { VEHICLES_HALF } from "@vektor/greenwave-wasm";
import { SURFACES } from "@vektor/hudson/surfaces";
import { type Course, SPACING } from "../../course/course";
import { type Part, shine, type Stage } from "../../part";
import { along, merge } from "../../street/along";
import type { LampLook } from "../../street/lamps";
import { hoods, type SignalLook } from "../../street/signals";
import { LAMPS } from "./models/golden-gate";

const box = { lamp: 0.21, rows: [0.52, 0, -0.52], glass: 0.24 } as const;
/** A long arm over the road, another head on the mast; dark green, black boards behind the lamps with a yellow edge. */
export const SIGNALS: SignalLook = {
  ...box,
  behind: 7,
  heads: [
    [4.7, 5.75],
    [0.55, 3.7],
  ],
  parts() {
    const [steel, dark, edge] = [new Mesher(), new Mesher(), new Mesher()];
    steel.pipe(
      [
        [0, 0, 0],
        [0, 7.1, 0],
      ],
      0.11,
      10,
    );
    // The arm rises in one long bend.
    steel.pipe(
      Array.from({ length: 8 }, (_, i): V3 => [
        (i / 7) * 5,
        5.2 + 1.35 * Math.sin((i / 7) * 1.5),
        0,
      ]),
      0.065,
      8,
    );
    steel.box([0, 0.3, 0], [0.24, 0.3, 0.24], 0.06);
    steel.box([0, 7.16, 0], [0.15, 0.07, 0.15], 0.04);
    steel.pipe(
      [
        [0, 4.3, 0],
        [0.55, 4.3, 0],
      ],
      0.04,
      6,
    );
    for (const at of this.heads) {
      const [x, y] = at;
      steel.box([x, y, 0.06], [0.24, 0.8, 0.16], 0.05);
      dark.box([x, y, 0.045], [0.43, 1.0, 0.02], 0.02);
      for (const side of [-1, 1]) {
        edge.box([x + side * 0.45, y, 0.05], [0.025, 1.04, 0.022]);
        edge.box([x, y + side * 1.02, 0.05], [0.43, 0.025, 0.022]);
      }
      hoods(steel, dark, at, this);
    }
    return [
      [steel, { baseColor: [0.012, 0.05, 0.035], roughness: 0.45 }],
      [dark, { baseColor: [0.01, 0.01, 0.01], roughness: 0.6 }],
      [edge, { baseColor: [0.7, 0.42, 0.02], emissive: [0.16, 0.09, 0.004], roughness: 0.5 }],
    ];
  },
};

const ARM = 2.5;
const HANG = 7.35;
/** Fluted posts with a scrolled bracket, from which a lantern hangs like a drop: those of Van Ness Avenue. */
export const STREET_LAMPS: LampLook = {
  every: 34,
  light: [ARM, HANG - 0.3],
  colour: [98, 66, 34],
  metal: { baseColor: [0.012, 0.045, 0.034], roughness: 0.45, metallic: 0.2 },
  glow: { baseColor: [0.4, 0.35, 0.3], emissive: [26, 17, 8.5], atNight: true },
  post() {
    const m = new Mesher();
    m.lathe(
      [
        [0, 0.27],
        [0.16, 0.27],
        [0.24, 0.2],
        [0.95, 0.17],
        [1.1, 0.21],
        [1.2, 0.12],
        [8.1, 0.075],
        [8.2, 0.13],
        [8.35, 0.1],
        [8.62, 0.015],
      ],
      10,
      [0, 0, 0],
      "y",
    );
    m.pipe(
      [
        [0, 7.5, 0],
        [0.6, 7.95, 0],
        [1.5, 8.2, 0],
        [2.2, 8.12, 0],
        [ARM, 7.85, 0],
      ],
      0.045,
      7,
    );
    // The scroll below the bracket.
    m.pipe(
      Array.from({ length: 14 }, (_, i): V3 => {
        const a = 0.5 + i * 0.42;
        const r = 0.44 - i * 0.027;
        return [0.62 + Math.cos(a) * r, 7.42 + Math.sin(a) * r, 0];
      }),
      0.024,
      5,
    );
    m.lathe(
      [
        [HANG + 0.02, 0.3],
        [HANG + 0.1, 0.3],
        [HANG + 0.26, 0.17],
        [HANG + 0.52, 0.06],
      ],
      12,
      [ARM, 0, 0],
      "y",
    );
    return m;
  },
  glass() {
    const m = new Mesher();
    m.lathe(
      [
        [HANG - 0.56, 0.02],
        [HANG - 0.48, 0.12],
        [HANG - 0.28, 0.23],
        [HANG + 0.02, 0.27],
      ],
      12,
      [ARM, 0, 0],
      "y",
    );
    return m;
  },
};

/** The third of those that cross: a trolleybus, cream and grey with a red band, its poles laid down on the roof. */
function trolleybus(): ReturnType<typeof look> {
  const l = look();
  const [half, high, long] = VEHICLES_HALF[2];
  hull(
    l.paint,
    [
      [-long, 0.4],
      [-long, 1.3],
      [-long + 0.3, high * 2 - 0.35],
      [-long + 0.6, high * 2 - 0.12],
      [long - 0.25, high * 2 - 0.12],
      [long, high * 2 - 0.4],
      [long, 0.4],
    ],
    half,
    1.3,
    0.03,
  );
  for (const side of [-1, 1]) {
    l.red.box([side * (half + 0.004), 1.02, 0], [0.006, 0.09, long - 0.05]);
    for (let z = -long + 0.5; z < long - 1.2; z += 1.45)
      l.sign.face(
        [
          [side * (half + 0.004), 1.35, z],
          [side * (half - 0.02), 2.4, z],
          [side * (half - 0.02), 2.4, z + 1.33],
          [side * (half + 0.004), 1.35, z + 1.33],
        ],
        [side, 0.03, 0],
      );
    l.dark.pipe(
      [
        [side * 0.34, high * 2 + 0.02, -0.6],
        [side * 0.3, high * 2 + 0.12, long + 0.35],
      ],
      0.03,
      6,
    );
  }
  l.dark.box([0, high * 2 - 0.02, -0.4], [0.7, 0.12, 1.1], 0.05);
  l.glass.face(
    [
      [-half + 0.14, 1.34, -long - 0.004],
      [half - 0.14, 1.34, -long - 0.004],
      [half - 0.18, 2.45, -long + 0.24],
      [-half + 0.18, 2.45, -long + 0.24],
    ],
    [0, 0.2, -1],
  );
  l.dark.box([0, 0.42, 0], [half - 0.04, 0.16, long - 0.05], 0.03);
  lamps(l, half, long, 0.75, 1.0);
  wheels(l, half, [-3.6, 2.9], 0.48);
  return l;
}
export function traffic(): Vehicles {
  const { looks, paints } = newYork();
  return {
    looks: [looks[0], looks[1], trolleybus()],
    paints: [[0.62, 0.62, 0.6], paints[1], [0.62, 0.58, 0.47]],
  };
}

/** Of a track's middle from that of the street, and of a rail from that of the track. */
const TRACK = 1.72;
const RAIL = 0.533;
/** Metres of the course on California Street, from its terminus to Van Ness Avenue. */
const LINE = [0, 2130] as const;
const PIECE = 142;

/** Two tracks in a bed of concrete slabs: rails, and between them the slot over the running cable. All of it lies on the land as it is drawn. */
function tracks({ engine, course, ground }: Stage): void {
  const road = along(course);
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const lay = (middle: number, half: number, lift: number, repeat: number) => {
    const columns = half > 1 ? 7 : 2;
    return (from: number, to: number): MeshData => {
      const mesh = strip(road, from, to, 2, columns, (_, out) => {
        for (let c = 0; c < columns; c++) out[c] = middle + half * ((2 * c) / (columns - 1) - 1);
      });
      const { vertices } = mesh;
      for (let i = 0; i < vertices.length; i += 8) {
        vertices[i + 1] = ground(vertices[i]!, vertices[i + 2]!) + lift;
        vertices[i + 6] = vertices[i + 6]! / repeat;
        vertices[i + 7] = vertices[i + 7]! / repeat;
      }
      return mesh;
    };
  };
  const kinds: [Material, ReturnType<typeof lay>[]][] = [
    [
      {
        baseColor: [0.2, 0.19, 0.175],
        roughness: 1,
        layer: SURFACES["lm-limestone"]!,
        porosity: 1,
      },
      [lay(0, TRACK + 1.35, 0.035, 7)],
    ],
    [
      { baseColor: [0.5, 0.5, 0.52], roughness: 0.22, metallic: 1 },
      [-1, 1].flatMap((t) =>
        [-1, 0, 1].map((r) => lay(t * TRACK + r * RAIL, r ? 0.034 : 0.07, 0.06, 1)),
      ),
    ],
    [
      { baseColor: [0.004, 0.004, 0.004], roughness: 0.9 },
      [-1, 1].flatMap((t) => [
        lay(t * TRACK, 0.02, 0.07, 1),
        ...[-1, 1].map((r) => lay(t * TRACK + r * (RAIL - 0.075), 0.028, 0.06, 1)),
      ]),
    ],
  ];
  for (const [look_, strips] of kinds) {
    const material = engine.addMaterial(look_);
    for (let s = LINE[0]; s < LINE[1]; s += PIECE)
      engine.addBatch({
        mesh: engine.addMesh(merge(strips.map((one) => one(s, s + PIECE)))),
        material,
        transforms: place,
        instances: Uint32Array.of(0),
        castsShadow: false,
      });
  }
}

/** A roof, rounded over its ends. */
const roofOf = (high: number, wide: number, long: number): V3[][] =>
  Array.from({ length: 9 }, (__, r) => {
    const z = (r / 4 - 1) * long;
    const w = wide * (1 - 0.14 * Math.abs(r / 4 - 1) ** 6);
    return Array.from({ length: 9 }, (_, i): V3 => {
      const u = i / 4 - 1;
      return [u * w, high + 0.17 * (1 - u * u) - 0.05 * Math.abs(r / 4 - 1) ** 4, z];
    });
  });
const bothSides = (m: Mesher, rows: V3[][]): void => {
  m.grid(rows);
  m.grid(rows.map((r) => r.toReversed()));
};
/** A cable car of the California line, the same at both ends: open benches, a closed middle, a roof with a lantern along it. */
function cableCar(): readonly (readonly [Mesher, Material])[] {
  const [red, cream, wood, dark, lit, brass, front, bed] = Array.from(
    { length: 8 },
    () => new Mesher(),
  ) as [Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher, Mesher];
  dark.box([0, 0.34, 0], [0.95, 0.16, 3.4], 0.04);
  // A piece of its track.
  bed.box([0, 0, 0], [1.4, 0.05, 9]);
  for (const x of [-RAIL, RAIL]) brass.box([x, 0.05, 0], [0.034, 0.02, 9]);
  red.box([0, 0.72, 0], [1.18, 0.13, 4.3], 0.05);
  // The closed middle: panels, posts, windows with light behind them.
  red.box([0, 1.12, 0], [1.16, 0.32, 1.75], 0.04);
  lit.box([0, 1.98, 0], [1.1, 0.5, 1.7]);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 5; i++)
      cream.box([side * 1.13, 1.98, -1.75 + i * 0.7], [0.04, 0.54, 0.045]);
    cream.box([side * 1.12, 2.5, 0], [0.05, 0.07, 4.25]);
    wood.box([side * 1.32, 0.42, 0], [0.18, 0.03, 3.9], 0.02);
    for (const z of [-4.15, -3.35, -2.55, 2.55, 3.35, 4.15])
      brass.pipe(
        [
          [side * 1.16, 0.8, z],
          [side * 1.16, 2.5, z],
        ],
        0.024,
        6,
      );
    for (const end of [-1, 1]) {
      // Benches that face the street.
      wood.box([side * 0.62, 1.13, end * 3.02], [0.28, 0.04, 1.15], 0.02);
      wood.box([side * 0.3, 1.45, end * 3.02], [0.04, 0.3, 1.15], 0.02);
    }
  }
  for (const end of [-1, 1]) {
    red.box([0, 1.15, end * 4.28], [1.1, 0.42, 0.05], 0.03);
    cream.box([0, 1.62, end * 4.28], [1.12, 0.05, 0.06], 0.02);
    for (const x of [-1.08, -0.4, 0.4, 1.08]) cream.box([x, 2.05, end * 4.28], [0.04, 0.45, 0.04]);
    front.box([0, 1.25, end * 4.34], [0.16, 0.16, 0.03], 0.05);
    cream.box([0, 2.62, end * 4.3], [0.7, 0.13, 0.04], 0.02);
    lit.box([0, 2.46, end * 3.1], [0.7, 0.03, 0.9]);
  }
  // The roof, and the lantern on it.
  bothSides(cream, roofOf(2.56, 1.24, 4.5));
  cream.box([0, 2.84, 0], [0.62, 0.14, 3.5], 0.03);
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++)
      lit.box([side * 0.622, 2.85, -3.1 + i * 0.775], [0.006, 0.075, 0.3]);
  bothSides(red, roofOf(2.97, 0.74, 3.75));
  return [
    [red, { baseColor: [0.2, 0.012, 0.016], roughness: 0.35, clearcoat: 0.8 }],
    [cream, { baseColor: [0.62, 0.52, 0.34], roughness: 0.45 }],
    [wood, { baseColor: [0.3, 0.15, 0.06], roughness: 0.55 }],
    [dark, { baseColor: [0.012, 0.012, 0.012], roughness: 0.7 }],
    [lit, { baseColor: [0.4, 0.35, 0.25], emissive: [3.2, 2.2, 1.05] }],
    [brass, { baseColor: [0.75, 0.5, 0.18], roughness: 0.25, metallic: 1 }],
    [bed, { baseColor: [0.2, 0.19, 0.175], roughness: 0.9 }],
    [front, { baseColor: [0.5, 0.5, 0.45], emissive: [16, 13, 8.5] }],
  ];
}
/** Where they stand: x, y, z of the road, and how much it climbs to the west. Behind the start, and straight ahead where the course turns off. */
const CARS = [
  [1943, 3.4, -475.5, 0],
  [-296, 60.05, -117, 0.065],
] as const;
/** Unit, west along California Street. */
const [WX, WZ] = [-0.987, 0.158];

function cableCars({ engine }: Stage): Part {
  const transforms = engine.createTransforms(CARS.length);
  transforms.write(
    Float32Array.from(
      CARS.flatMap(([x, y, z, climb]) => {
        const c = 1 / Math.hypot(1, climb);
        // Across, up, and back along the street.
        return [
          -WZ,
          0,
          WX,
          0,
          -WX * climb * c,
          c,
          -WZ * climb * c,
          0,
          -WX * c,
          -climb * c,
          -WZ * c,
          0,
          x,
          y,
          z,
          1,
        ];
      }),
    ),
  );
  for (const [mesh, material] of cableCar())
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from(CARS, (_, i) => i),
    });
  const { camera, lights } = engine;
  return {
    update() {
      for (const [x, y, z] of CARS)
        if (Math.hypot(camera.position[0]! - x, camera.position[2]! - z) < 260) {
          shine(lights, x, y + 2.3, z, 11, 16, 10.5, 5);
          shine(
            lights,
            x - WX * 5,
            y + 1.3,
            z - WZ * 5,
            30,
            60,
            48,
            30,
            -WX,
            -0.12,
            -WZ,
            0.8,
            0.97,
          );
        }
    },
  };
}

/** The amber light of the bridge's own lamps, those near the camera. */
function bridgeLamps({ engine }: Stage): Part {
  const { camera, environment, lights } = engine;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05 || camera.position[0]! > -4600) return;
      for (const [x, y, z] of LAMPS) {
        const [dx, dz] = [x - camera.position[0]!, z - camera.position[2]!];
        const ahead =
          dx * (camera.target[0]! - camera.position[0]!) +
          dz * (camera.target[2]! - camera.position[2]!);
        const far = Math.hypot(dx, dz);
        if (far > 230 || (ahead < 0 && far > 60)) continue;
        shine(
          lights,
          x,
          y,
          z,
          34,
          175 * on,
          98 * on,
          33 * on,
          0,
          -1,
          0,
          Math.cos(1.2),
          Math.cos(0.5),
        );
      }
    },
  };
}

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The streets are clear; from the Presidio on the fog lies in the Gate, below the deck. */
function gateFog({ engine, params, weather }: Stage): Part {
  const own = !params.has("fog") && !params.has("sky");
  return {
    update() {
      if (!own) return;
      const there = smooth(-2600, -4500, engine.camera.position[0]!);
      weather.fog = 0.9 * there;
      weather.fogTop = 52;
    },
  };
}

/** Where the bridge begins: from there it has its own lamps. */
export const onStreets = (course: Course): Course => {
  const first = course.points.findIndex((p) => p.deck && p.x < -5040);
  return { ...course, length: first * SPACING };
};

export function createStreet(stage: Stage): Part[] {
  tracks(stage);
  return [cableCars(stage), bridgeLamps(stage), gateFog(stage)];
}
