/** The Way In: a dark theatre for a single painting, whose curtains open for whoever comes. */
import { LightKind, type Transforms } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { Frames } from "../art/frames";
import { floor, linings, strip, walls } from "../build/shell";
import { type Kit, random } from "../look/kit";
import { roomOf } from "../plan";
import { benchesOf, leatherBench } from "./parts";
import { buildValley, FRAME } from "./valley";

const CEILING = 9.6;
export const HOOD = "hood";
/** Half the width that the closed curtains cover, and of one that is drawn aside. */
const CURTAIN = { half: 4.35, gathered: 1.0, top: 5.25, z: FRAME.z + 0.62 } as const;
/** Seconds they take. */
const TIME = 6;

export interface Journey {
  /** 0 closed, 1 open. */
  readonly open: number;
  update(dt: number, x: number, z: number, here: boolean): void;
}

/** A pleated cloth from x 0 to 1, hanging down from y 0 by `high`. */
function cloth(folds: number, deep: number, high: number, seed: number): Mesher {
  const m = new Mesher();
  const rnd = random(seed);
  const n = folds * 8;
  const phase = Array.from({ length: folds + 2 }, () => rnd());
  const at = (i: number, y: number): V3 => {
    const t = i / n;
    const f = t * folds;
    const k = Math.floor(f);
    const wobble = (phase[k]! - 0.5) * 0.4;
    // Pleats are tight at the top and fall loose.
    const loose = 0.55 + 0.45 * Math.min(1, -y / 1.6);
    const wave = Math.sin((f + wobble * Math.sin(y * 0.7 + k)) * Math.PI * 2);
    return [
      t,
      y,
      wave * deep * loose * (0.8 + 0.4 * phase[k]!) + 0.012 * Math.sin(y * 2.1 + f * 3),
    ];
  };
  const rows = 14;
  const grid = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: n + 1 }, (__, i) => at(i, -high * (r / rows))),
  );
  // Seen from both sides.
  m.grid(grid.toReversed());
  m.grid(grid.map((row) => row.map(([x, y, z]): V3 => [x, y, z - 0.012])));
  return m;
}

export function buildJourney(kit: Kit): { journey: Journey; ready: Promise<void> } {
  const r = kit.room("journey");
  const { m } = r;
  const { min, max } = roomOf("journey");
  const z = FRAME.z;
  const half = FRAME.width / 2;
  // The hall in front of the frame has a floor and walls; behind it is the valley.
  floor(r, "journey", m.walnut, [
    // It ends just before the far shore: what stands there reaches below it.
    { rect: [min[0], z - 6.9, max[0], z], material: m.black },
    { rect: [-3, -31.2, 3, -25.6], material: m.velvet },
  ]);
  walls(r, "journey", m.ink, 0, CEILING + 0.3, ["s"]);
  for (const s of [-1, 1]) {
    // Up to a little behind the frame, with the door in the west.
    if (s > 0) r.slab(m.ink, [9, 0, -36.4], [9.25, CEILING + 0.3, -25], 0);
    else {
      r.slab(m.ink, [-9.25, 0, -36.4], [-9, CEILING + 0.3, -28.2], 0);
      r.slab(m.ink, [-9.25, 0, -26.2], [-9, CEILING + 0.3, -25], 0);
      r.slab(m.ink, [-9.25, 2.8, -28.2], [-9, CEILING + 0.3, -26.2], 0);
    }
  }
  linings(r, "journey", m.walnut, { casing: 0.12, out: 0.04 });
  strip(r, "journey", m.walnut, 0, 0.24, 0.03, 0.01, 0.12, ["s"]);
  r.slab(m.black, [-9.25, CEILING, -39.2], [9.25, CEILING + 0.3, -24.75], 0);
  // The wall with the frame.
  const back = z - 0.12;
  r.slab(m.ink, [-9, 0, back], [-half, CEILING, z], 0);
  r.slab(m.ink, [half, 0, back], [9, CEILING, z], 0);
  r.slab(m.ink, [-half, FRAME.height, back], [half, CEILING, z], 0);
  const frames = new Frames(kit);
  frames.add(r, [0, FRAME.height / 2, z], 0, FRAME.width, FRAME.height, "ornate", 3.1);
  frames.flush();
  // A hood of darkness over the valley, so that no day falls into it. Gallery hides it from the hall's glass vault.
  const hood = r.flat(m.black, true, HOOD);
  const wall = (points: V3[], out: V3): void => hood.face(points, out);
  const [w, e, n, s, t] = [-24, 24, -62, -39.2, 24];
  wall(
    [
      [w, -1, n],
      [e, -1, n],
      [e, t, n],
      [w, t, n],
    ],
    [0, 0, 1],
  );
  wall(
    [
      [w, -1, n],
      [w, -1, s],
      [w, t, s],
      [w, t, n],
    ],
    [1, 0, 0],
  );
  wall(
    [
      [e, -1, n],
      [e, -1, s],
      [e, t, s],
      [e, t, n],
    ],
    [-1, 0, 0],
  );
  wall(
    [
      [w, t, n],
      [e, t, n],
      [e, t, s],
      [w, t, s],
    ],
    [0, -1, 0],
  );
  wall(
    [
      [w, -1, s],
      [-9.2, -1, s],
      [-9.2, t, s],
      [w, t, s],
    ],
    [0, 0, -1],
  );
  wall(
    [
      [9.2, -1, s],
      [e, -1, s],
      [e, t, s],
      [9.2, t, s],
    ],
    [0, 0, -1],
  );
  wall(
    [
      [-9.2, CEILING, s],
      [9.2, CEILING, s],
      [9.2, t, s],
      [-9.2, t, s],
    ],
    [0, 0, -1],
  );

  // Velvet along the sides, and the two halves that move.
  const side = cloth(16, 0.075, CEILING - 1.6, 5).build(60);
  const place = (list: number[][], mesh: typeof side): Transforms => {
    const transforms = kit.engine.createTransforms(list.length);
    transforms.write(new Float32Array(list.flat()));
    kit.engine.addBatch({
      mesh: kit.engine.addMesh(mesh),
      material: m.velvet,
      transforms,
      instances: Uint32Array.from({ length: list.length }, (_, i) => i),
      room: r.room,
    });
    return transforms;
  };
  const top = CEILING - 1.6 + 0.02;
  // x of the cloth runs along the wall, its z into the room.
  place(
    [
      [0, 0, 7.2, 0, 0, 1, 0, 0, -1, 0, 0, 0, 8.86, top, -32.3, 1],
      [0, 0, -4, 0, 0, 1, 0, 0, 1, 0, 0, 0, -8.86, top, -28.35, 1],
    ],
    side,
  );
  r.round(m.brass).pipe(
    [
      [-5.6, CURTAIN.top + 0.06, CURTAIN.z],
      [5.6, CURTAIN.top + 0.06, CURTAIN.z],
    ],
    0.03,
    14,
  );
  for (const x of [-5.6, 5.6]) {
    r.round(m.brass).lathe(
      [
        [0.09, 0],
        [0.06, 0.055],
        [0, 0.07],
        [-0.06, 0.055],
        [-0.09, 0],
      ],
      18,
      [x, CURTAIN.top + 0.06, CURTAIN.z],
      "x",
    );
    r.round(m.brass).pipe(
      [
        [x * 0.97, CURTAIN.top + 0.06, CURTAIN.z],
        [x * 0.97, CURTAIN.top + 0.06, z],
      ],
      0.018,
      10,
    );
  }
  const drape = cloth(15, 0.085, CURTAIN.top - 0.02, 9).build(60);
  const matrices = new Float32Array(32);
  for (let i = 0; i < 2; i++) {
    const o = i * 16;
    matrices[o + 5] = matrices[o + 10] = matrices[o + 15] = 1;
    matrices[o + 13] = CURTAIN.top;
    matrices[o + 14] = CURTAIN.z;
  }
  const moving = kit.engine.createTransforms(2);
  kit.engine.addBatch({
    mesh: kit.engine.addMesh(drape),
    material: m.velvet,
    transforms: moving,
    instances: new Uint32Array([0, 1]),
    room: r.room,
  });
  const draw = (open: number): void => {
    const ease = open * open * (3 - 2 * open);
    const width = CURTAIN.half + (CURTAIN.gathered - CURTAIN.half) * ease;
    // Both hang from their outer ends.
    matrices[0] = width;
    matrices[12] = -CURTAIN.half - 0.55 * ease;
    matrices[16] = width;
    matrices[28] = CURTAIN.half + 0.55 * ease - width;
    moving.write(matrices);
  };
  draw(0);

  for (const b of benchesOf("journey")) leatherBench(r, b, m.leather, m.walnut);
  // House lights, which go down when the curtain goes up.
  const house = [-5.4, 5.4].map((x) =>
    r.spot([x, CEILING - 0.3, -29], [x * 0.55, 1.6, z + 0.6], {
      strength: 7,
      outer: 0.34,
      range: 14,
      tint: [1, 0.72, 0.44],
      duty: "self",
    }),
  );
  // What falls out of the valley onto the floor and the bench.
  const glow = kit.lamp(
    {
      kind: LightKind.spot,
      position: [0, 3.3, z - 2.6],
      direction: [0, -0.35, 0.937],
      color: [26, 21, 13],
      range: 13,
      outer: 0.95,
      inner: 0.3,
      castsShadow: true,
    },
    r.room,
    "self",
  );
  const gold = r.spot([0, 6.4, -28.6], [0, FRAME.height + 0.3, z], {
    strength: 2.6,
    outer: 0.62,
    range: 9,
    duty: "self",
    tint: [1, 0.78, 0.5],
  });
  let open = 0;
  let waited = 0;
  let shown = -1;
  return {
    ready: buildValley(kit, r.room),
    journey: {
      get open() {
        return open;
      },
      update(dt, _x, zv, here) {
        waited = here && zv < -25.4 ? waited + dt : 0;
        if (waited > 0.8) open = Math.min(1, open + dt / TIME);
        else if (!here) open = Math.max(0, open - dt / 3);
        if (open === shown) return;
        shown = open;
        draw(open);
        for (const lamp of house) kit.dim(lamp, 1 - 0.92 * open);
        kit.dim(gold, 1 - 0.35 * open);
        kit.dim(glow, open);
      },
    },
  };
}
