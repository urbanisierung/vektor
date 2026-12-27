/** What stands and lies in the streets of Rome: basalt setts, iron lamps bent like a shepherd's crook, obelisks with lanterns, signals, cabs and buses. */
import type { MeshData } from "@vektor/engine";
import { layersWith } from "@vektor/hudson/surfaces";
import { PLANTS } from "@vektor/plants";
import { strip } from "@vektor/racing";
import { Mesher, type V3 } from "@vektor/shell";
import type { SurfaceSet } from "@vektor/shell/surfaces";
import type { Vehicles } from "../../cars/traffic";
import { placeAt } from "../../course/course";
import { type Part, shine, type Stage } from "../../part";
import { along, wide } from "../../street/along";
import type { LampLook } from "../../street/lamps";
import { hoods, type SignalLook } from "../../street/signals";
import { parisian } from "../paris/traffic";
import setts from "./setts.wgsl?raw";

type P2 = readonly [number, number];

/** A turned post: heights and radii from the ground up. */
function turned(m: Mesher, profile: readonly P2[], x = 0, n = 10, turn = 0.5): void {
  const rows = profile.map(([y, r]) => {
    const row = Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (((i % n) + turn) / n) * Math.PI * 2;
      return [x + Math.cos(a) * r, y, Math.sin(a) * r];
    });
    return row.toReversed();
  });
  m.grid(rows);
}

const [HEAD, OVER, ARM] = [3.4, 5.6, 3.6];
const HEADS = { lamp: 0.19, rows: [0.5, 0, -0.5], glass: 0.24 } as const;
/** A grey post, one head beside the road and one over it, black with a pale edge. */
export const SIGNALS: SignalLook = {
  behind: -4,
  ...HEADS,
  heads: [
    [ARM, OVER],
    [0, HEAD],
  ],
  parts() {
    const [post, head, edge, dark] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
    turned(post, [
      [0, 0.16],
      [0.4, 0.15],
      [0.45, 0.085],
      [OVER - 0.4, 0.07],
      [OVER + 0.75, 0.065],
      [OVER + 0.82, 0],
    ]);
    post.pipe(
      [
        [0, OVER + 0.1, 0],
        [0.8, OVER + 0.72, 0],
        [ARM, OVER + 0.82, 0],
      ],
      0.045,
      8,
    );
    for (const [x, y] of SIGNALS.heads) {
      head.box([x, y, 0.09], [0.235, 0.8, 0.14], 0.07);
      edge.box([x, y, 0.045], [0.43, 1, 0.012], 0.04);
      dark.box([x, y, 0.062], [0.37, 0.94, 0.012], 0.03);
      hoods(head, dark, [x, y], HEADS);
    }
    return [
      [post, { baseColor: [0.22, 0.23, 0.225], roughness: 0.5, metallic: 0.5 }],
      [head, { baseColor: [0.02, 0.022, 0.022], roughness: 0.4 }],
      [edge, { baseColor: [0.6, 0.6, 0.58], roughness: 0.6 }],
      [dark, { baseColor: [0.012, 0.012, 0.012], roughness: 0.6 }],
    ];
  },
};

/** From where to where, and how far apart, obelisks line the Via della Conciliazione. */
const OBELISKS = [1770, 2150, 27] as const;
const [CROOK, HANG] = [2.1, 6.1];
const bow = (r: number, from: number, to: number, x: number, y: number): V3[] =>
  Array.from({ length: 13 }, (_, i): V3 => {
    const a = from + ((to - from) * i) / 12;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0];
  });
/** The "pastorali" beside the Tiber: a tall iron post whose top bends over the road and carries a hanging bell. */
export const LAMPS: LampLook = {
  every: 28,
  not: (s) => s > OBELISKS[0] - 12 && s < OBELISKS[1] + 6,
  light: [CROOK, HANG],
  colour: [105, 64, 29],
  post() {
    const m = new Mesher();
    turned(
      m,
      [
        [0, 0.3],
        [0.18, 0.3],
        [0.24, 0.22],
        [0.85, 0.19],
        [0.95, 0.25],
        [1.05, 0.14],
        [1.6, 0.1],
        [1.7, 0.14],
        [1.8, 0.085],
        [4.6, 0.06],
        [4.7, 0.11],
        [4.8, 0.06],
        [6.6, 0.05],
      ],
      0,
      12,
    );
    // The crook, and a tendril that fills it.
    m.pipe(bow(CROOK / 2, Math.PI, 0, CROOK / 2, 6.6), 0.045, 7);
    m.pipe(bow(0.42, Math.PI * 1.1, -Math.PI * 0.55, 0.52, 6.75), 0.024, 5);
    m.pipe(bow(0.2, -Math.PI * 0.55, Math.PI * 1.1, 0.4, 6.55), 0.018, 5);
    turned(
      m,
      [
        [HANG + 0.06, 0.34],
        [HANG + 0.1, 0.35],
        [HANG + 0.22, 0.24],
        [HANG + 0.38, 0.1],
        [HANG + 0.5, 0.06],
        [HANG + 0.52, 0],
      ],
      CROOK,
      12,
    );
    return m;
  },
  metal: { baseColor: [0.03, 0.036, 0.034], roughness: 0.45, metallic: 0.4 },
  glass() {
    const m = new Mesher();
    turned(
      m,
      [
        [HANG - 0.2, 0],
        [HANG - 0.16, 0.13],
        [HANG - 0.04, 0.24],
        [HANG + 0.07, 0.28],
      ],
      CROOK,
      12,
    );
    return m;
  },
  glow: { baseColor: [0.4, 0.35, 0.28], emissive: [22, 12, 4.6], atNight: true },
};

/** Basalt setts, see setts.wgsl. In the city's `surfaces` after `PLANTS`. */
export const SETTS: SurfaceSet = { layers: { "rome-setts": 4 }, wgsl: setts };
/** Metres of the course that lie on them: through the Borgo, and from the Colosseum over the forums to the end. */
const PAVED: readonly P2[] = [
  [1700, 2560],
  [4200, 4720],
  [7110, 8320],
];
const STEP = 4;
const REPEAT = 4;

function place(engine: Stage["engine"], many: readonly number[][]) {
  const transforms = engine.createTransforms(many.length);
  transforms.write(Float32Array.from(many.flat()));
  return { transforms, instances: Uint32Array.from(many, (_, i) => i) };
}
const HERE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** The setts on the roadway, in pieces so that what is far away can be left out. */
export function createSetts({ engine, course }: Stage): void {
  const road = along(course).lifted(0.035);
  const material = engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: layersWith([PLANTS, SETTS])["rome-setts"]!,
    porosity: 0.5,
  });
  const kerb = engine.addMaterial({ baseColor: [0.42, 0.4, 0.36], roughness: 0.8 });
  const add = (mesh: MeshData, stuff: typeof material): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: stuff,
      ...place(engine, [HERE]),
      castsShadow: false,
    });
  };
  for (const [from, to] of PAVED)
    for (let s = from; s < Math.min(to, course.length); s += 160) {
      const end = Math.min(s + 160, to, course.length);
      const top = strip(road, s, end, STEP, 5, (at, out) => {
        const half = wide(course, at) + 0.35;
        for (let c = 0; c < 5; c++) out[c] = half * (c / 2 - 1);
      });
      for (let i = 0; i < top.vertices.length; i += 8) {
        top.vertices[i + 6] = top.vertices[i + 6]! / REPEAT;
        top.vertices[i + 7] = top.vertices[i + 7]! / REPEAT;
      }
      add(top, material);
      // A band of travertine along both edges, as the gutters have it.
      for (const side of [-1, 1])
        add(
          strip(along(course).lifted(0.045), s, end, STEP, 2, (at, out) => {
            const half = wide(course, at);
            out[0] = side > 0 ? half - 1.15 : -half + 0.8;
            out[1] = out[0]! + 0.35;
          }),
          kerb,
        );
    }
}

const LANTERN = 7.4;
/** The rows of travertine obelisks with a lantern on top, on both sides of the way to the basilica. */
export function createObelisks({ engine, course, ground }: Stage): Part {
  const spots: number[] = [];
  const many: number[][] = [];
  for (let s: number = OBELISKS[0]; s < OBELISKS[1]; s += OBELISKS[2])
    for (const side of [-1, 1]) {
      const [x, , z, way] = placeAt(course, s, [0, 0, 0, 0]);
      const out = side * (wide(course, s) + 1.5);
      const [px, pz] = [x - Math.cos(way) * out, z + Math.sin(way) * out];
      const [c, k] = [Math.cos(way), Math.sin(way)];
      const y = ground(px, pz);
      many.push([c, 0, -k, 0, 0, 1, 0, 0, k, 0, c, 0, px, y, pz, 1]);
      spots.push(px, y + LANTERN, pz);
    }
  const [stone, iron, glass] = [new Mesher(), new Mesher(), new Mesher()];
  stone.box([0, 0.25, 0], [0.95, 0.35, 0.95], 0.04);
  stone.box([0, 1.05, 0], [0.7, 0.5, 0.7], 0.03);
  stone.box([0, 1.62, 0], [0.82, 0.09, 0.82], 0.03);
  turned(
    stone,
    [
      [1.7, 0.74],
      [6, 0.47],
      [6.5, 0],
    ],
    0,
    4,
  );
  turned(
    iron,
    [
      [6.35, 0.12],
      [6.8, 0.1],
      [6.9, 0.3],
      [6.96, 0.3],
    ],
    0,
    8,
  );
  turned(
    iron,
    [
      [7.72, 0.42],
      [7.78, 0.42],
      [8, 0.16],
      [8.15, 0.1],
      [8.3, 0],
    ],
    0,
    8,
  );
  turned(
    glass,
    [
      [6.96, 0.26],
      [7.72, 0.37],
    ],
    0,
    8,
  );
  const at = place(engine, many);
  const add = (m: Mesher, material: Parameters<Stage["engine"]["addMaterial"]>[0]): void => {
    engine.addBatch({
      mesh: engine.addMesh(m.build(35)),
      material: engine.addMaterial(material),
      ...at,
      castsShadow: false,
    });
  };
  add(stone, {
    baseColor: [0.6, 0.55, 0.46],
    roughness: 0.85,
    lit: true,
    atNight: true,
    emissive: [0.16, 0.11, 0.06],
  });
  add(iron, { baseColor: [0.03, 0.035, 0.032], roughness: 0.5, metallic: 0.4 });
  add(glass, { baseColor: [0.4, 0.35, 0.3], emissive: [16, 9.5, 4.2], atNight: true });
  const { camera, environment, lights } = engine;
  return {
    update() {
      const on = environment.lamps;
      if (on < 0.05) return;
      for (let o = 0; o < spots.length; o += 3) {
        const [dx, dz] = [spots[o]! - camera.position[0]!, spots[o + 2]! - camera.position[2]!];
        if (dx * dx + dz * dz > 110 * 110) continue;
        shine(lights, spots[o]!, spots[o + 1]!, spots[o + 2]!, 20, 75 * on, 45 * on, 20 * on);
      }
    },
  };
}

/** White cabs, white vans, and buses in dark red under a pale roof. */
export const roman = (): Vehicles => ({
  looks: parisian().looks,
  paints: [
    [0.66, 0.66, 0.64],
    [0.5, 0.51, 0.5],
    [0.3, 0.022, 0.03],
  ],
});
