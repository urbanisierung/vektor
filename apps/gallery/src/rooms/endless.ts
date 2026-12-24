/**
 * Endless: a small dark room, and lights without end. There are no mirrors, the lamps are really there; only the
 * floor is one. When the door has closed, they hang on that side too.
 */
import { LightKind, type Rgb, type Rooms, type Transforms } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { HALF, OPENINGS, roomIndex } from "../plan";
import type { Block } from "../build/things";
import type { Kit } from "../look/kit";

const DOOR = OPENINGS.find((o) => o.door)!;
const PORTAL = OPENINGS.indexOf(DOOR);
/** Where one can stand. */
const FLOOR = { x0: 16.4, x1: 19.6, z0: -33.6, z1: -29.5 } as const;
export const PATH: readonly Block[] = [
  { min: [FLOOR.x0 - 0.4, 0, -36], max: [FLOOR.x0, 3, FLOOR.z1] },
  { min: [FLOOR.x1, 0, -36], max: [FLOOR.x1 + 0.4, 3, FLOOR.z1] },
  { min: [FLOOR.x0, 0, FLOOR.z0 - 0.4], max: [FLOOR.x1, 3, FLOOR.z0] },
];

/** Metres between two strings of lamps, how many lie on each side, lamps on a string. */
const PITCH = 1.25;
const REACH = 17;
const LEVELS = 7;
const COLOURS: readonly Rgb[] = [
  [7, 2.6, 0.7],
  [6.4, 0.8, 0.9],
  [0.7, 2.2, 6.6],
  [0.6, 4.6, 3.2],
  [4.2, 1.1, 5.6],
  [6, 4.4, 2.6],
];

export interface Endless {
  /** How far the door stands open. */
  readonly door: number;
  /** Somebody is inside and the door is shut. */
  readonly sealed: boolean;
  update(dt: number, x: number, z: number, here: boolean, seen: boolean): void;
}

interface Swarm {
  transforms: Transforms;
  data: Float32Array<ArrayBuffer>;
  /** x, y, z of each lamp. */
  at: Float32Array;
}

export function buildEndless(kit: Kit): (rooms: Rooms) => Endless {
  const r = kit.room("endless");
  const { m } = r;
  const { engine } = kit;
  const [cx, cz] = [18, -31.6];

  const lamp = new Mesher();
  // Twenty faces are round enough for a light.
  const g = (1 + Math.sqrt(5)) / 2;
  const ico: V3[] = [
    [-1, g, 0],
    [1, g, 0],
    [-1, -g, 0],
    [1, -g, 0],
    [0, -1, g],
    [0, 1, g],
    [0, -1, -g],
    [0, 1, -g],
    [g, 0, -1],
    [g, 0, 1],
    [-g, 0, -1],
    [-g, 0, 1],
  ].map(([x, y, z]) => [x! / 1.9, y! / 1.9, z! / 1.9]);
  for (const [a, b, c] of [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ] as const)
    lamp.tri(ico[a]!, ico[b]!, ico[c]!);
  const mesh = engine.addMesh(lamp.build(80));

  // In front of the door-side wall only when the door is shut.
  const lists: { back: boolean; colour: number; at: number[] }[] = [];
  for (const back of [false, true])
    COLOURS.forEach((_, colour) => lists.push({ back, colour, at: [] }));
  let seed = 3;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let i = -REACH; i <= REACH; i++)
    for (let k = -REACH; k <= REACH; k++) {
      const [x, z] = [cx + (i + 0.5) * PITCH, cz + (k + 0.5) * PITCH];
      const d = Math.hypot(x - cx, z - cz);
      if (d > REACH * PITCH) continue;
      if (x > FLOOR.x0 - 0.35 && x < FLOOR.x1 + 0.35 && z > FLOOR.z0 - 0.35 && z < FLOOR.z1 + 0.3)
        continue;
      const back = z > -29.4;
      for (let l = 0; l < LEVELS; l++) {
        const colour = Math.floor(rnd() * COLOURS.length);
        lists[(back ? COLOURS.length : 0) + colour]!.at.push(x, 0.35 + l * 0.62 + rnd() * 0.3, z);
      }
    }
  const swarms = lists.map(({ back, colour, at }): Swarm => {
    const count = at.length / 3;
    const transforms = engine.createTransforms(count);
    const data = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) {
      data[i * 16 + 12] = at[i * 3]!;
      data[i * 16 + 13] = at[i * 3 + 1]!;
      data[i * 16 + 14] = at[i * 3 + 2]!;
      data[i * 16 + 15] = 1;
    }
    const batch = engine.addBatch({
      mesh,
      material: engine.addMaterial({
        baseColor: [0, 0, 0],
        roughness: 1,
        emissive: COLOURS[colour]!,
      }),
      transforms,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
      room: r.room,
    });
    if (back) kit.mark(batch, r.room, "endless back");
    return { transforms, data, at: new Float32Array(at) };
  });
  // The strings they hang on.
  const strings = (back: boolean): void => {
    const thin = r.flat(m.rubber, false, back ? "endless back" : "");
    for (const { at, back: b } of lists)
      if (b === back)
        for (let i = 0; i < at.length; i += 3 * LEVELS)
          if (Math.hypot(at[i]! - cx, at[i + 2]! - cz) < 7)
            thin.box([at[i]!, 2.6, at[i + 2]!], [0.0015, 2.6, 0.0015]);
  };
  strings(false);
  strings(true);

  // Black all around, far enough away; only its inside is ever seen.
  const far = 30;
  // A black metal gives back nothing at all, whatever sky or lamp reaches it out there.
  const nothing = engine.addMaterial({ baseColor: [0, 0, 0], metallic: 1, roughness: 1 });
  const box = (tag: string, faces: readonly [V3[], V3][]): void => {
    for (const [points, out] of faces) r.flat(nothing, false, tag).face(points, out);
  };
  const [x0, x1, z0, y1] = [cx - far, cx + far, cz - far, 14];
  const south = -29.28;
  box("", [
    [
      [
        [x0, -0.004, z0],
        [x1, -0.004, z0],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 0, 1],
    ],
    [
      [
        [x0, -0.004, z0],
        [x0, -0.004, south],
        [x0, y1, south],
        [x0, y1, z0],
      ],
      [1, 0, 0],
    ],
    [
      [
        [x1, -0.004, z0],
        [x1, -0.004, south],
        [x1, y1, south],
        [x1, y1, z0],
      ],
      [-1, 0, 0],
    ],
    [
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, south],
        [x0, y1, south],
      ],
      [0, -1, 0],
    ],
  ]);
  const flat = (tag: string, a: number, b: number): void =>
    r.flat(m.blackFloor, false, tag).face(
      [
        [x0, 0, a],
        [x1, 0, a],
        [x1, 0, b],
        [x0, 0, b],
      ],
      [0, 1, 0],
    );
  flat("", z0, south - HALF + 0.03);
  const end = cz + far;
  box("endless back", [
    [
      [
        [x0, -0.004, end],
        [x1, -0.004, end],
        [x1, y1, end],
        [x0, y1, end],
      ],
      [0, 0, -1],
    ],
    [
      [
        [x0, -0.004, south],
        [x0, -0.004, end],
        [x0, y1, end],
        [x0, y1, south],
      ],
      [1, 0, 0],
    ],
    [
      [
        [x1, -0.004, south],
        [x1, -0.004, end],
        [x1, y1, end],
        [x1, y1, south],
      ],
      [-1, 0, 0],
    ],
    [
      [
        [x0, y1, south],
        [x1, y1, south],
        [x1, y1, end],
        [x0, y1, end],
      ],
      [0, -1, 0],
    ],
  ]);
  flat("endless back", south - HALF + 0.03, end);
  // The wall with the door, which is gone once the door is shut.
  const wall = (a: V3, b: V3): void => r.slab(m.black, a, b, 0, true, "endless wall");
  const w = DOOR.width / 2;
  wall([12, 0, -29.5], [18 - w, 5, -29.25]);
  wall([18 + w, 0, -29.5], [24, 5, -29.25]);
  wall([18 - w, DOOR.height, -29.5], [18 + w, 5, -29.25]);
  // A step of dark stone to stand on, and a hairline of light around it.
  r.slab(m.lacquer, [FLOOR.x0, -0.05, FLOOR.z0], [FLOOR.x1, 0.012, FLOOR.z1 - 0.02], 0.004);
  for (const x of [FLOOR.x0, FLOOR.x1])
    r.slab(
      r.glow([1.6, 1.1, 0.6]),
      [x - 0.004, 0.002, FLOOR.z0],
      [x + 0.004, 0.0135, FLOOR.z1 - 0.02],
      0,
      false,
    );
  r.slab(
    r.glow([1.6, 1.1, 0.6]),
    [FLOOR.x0, 0.002, FLOOR.z0 - 0.004],
    [FLOOR.x1, 0.0135, FLOOR.z0 + 0.004],
    0,
    false,
  );
  kit.lamp(
    {
      kind: LightKind.point,
      position: [18, 2.8, -31.5],
      direction: [0, -1, 0],
      color: [0.35, 0.2, 0.22],
      range: 5,
    },
    r.room,
    "always",
  );

  // The door: one leaf that slides into the wall, seen from the Gold Room.
  const leaf = new Mesher();
  leaf.box([0, DOOR.height / 2, 0], [w + 0.06, DOOR.height / 2, 0.022], 0.003);
  const moving = engine.createTransforms(1);
  const matrix = new Float32Array([
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
    0,
    DOOR.at[0],
    0,
    DOOR.at[2] + 0.06,
    1,
  ]);
  moving.write(matrix);
  kit.mark(
    engine.addBatch({
      mesh: engine.addMesh(leaf.build()),
      material: m.darkSteel,
      transforms: moving,
      instances: new Uint32Array([0]),
      room: roomIndex("gold"),
    }),
    0,
    "endless door",
  );

  return (rooms) => {
    let door = 0;
    let sealed = false;
    let time = 0;
    let drawn = -1;
    kit.show("endless back", false);
    rooms.open[PORTAL] = 0;
    return {
      get door() {
        return door;
      },
      get sealed() {
        return sealed;
      },
      update(dt, x, z, here, seen) {
        // From inside it opens only for whoever goes up to it, so that it can close behind them.
        const away = Math.hypot(x - DOOR.at[0], z - DOOR.at[2]);
        const wanted = here ? z > -30.35 : away < 1.9;
        door = Math.max(0, Math.min(1, door + (wanted ? dt : -dt) / 0.9));
        if (door !== drawn) {
          drawn = door;
          matrix[12] = DOOR.at[0] + door * door * (3 - 2 * door) * (DOOR.width + 0.04);
          moving.write(matrix);
          rooms.open[PORTAL] = door > 0 ? 1 : 0;
          const shut = door === 0 && here;
          if (shut !== sealed) {
            sealed = shut;
            kit.show("endless back", sealed);
            for (const tag of ["endless wall", "endless door", "outside"]) kit.show(tag, !sealed);
          }
        }
        if (!seen || (!here && door === 0)) return;
        time += dt;
        // Light runs through them like wind through grass, and they swell where one stands.
        for (let c = 0; c < swarms.length; c++) {
          if (c >= COLOURS.length && !sealed) break;
          const { at, data, transforms } = swarms[c]!;
          const phase = (c % COLOURS.length) * 1.05;
          for (let i = 0, o = 0; o < data.length; i += 3, o += 16) {
            const lx = at[i]!;
            const ly = at[i + 1]!;
            const lz = at[i + 2]!;
            const wave = Math.sin(lx * 0.35 + lz * 0.27 + ly * 0.8 - time * 1.1 + phase);
            const size =
              0.018 +
              0.02 * wave * wave * wave * wave +
              0.02 / (0.6 + (lx - x) ** 2 + (lz - z) ** 2);
            data[o] = data[o + 5] = data[o + 10] = size;
          }
          transforms.write(data);
        }
      },
    };
  };
}
