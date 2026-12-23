/** What moves in the building's openings: sliding doors, the roof hatch and the laser grids. */
import type { Batch, MaterialId, Rooms, Transforms } from "@vektor/engine";
import { Door, doors, HATCH, lasers, Match, portals } from "@vektor/heist-wasm";
import { Mesher } from "@vektor/shell";
import { IDENTITY, type Kit, NO_ROOM, type Part } from "./kit";
import { type Palette, slab } from "./rooms";

const SLIDE = 0.4;
const RISE = 0.3;
const BEAMS = 6;
/** Sliding doors; the hatch follows them in the list. */
const SLIDING = HATCH;
/** Size the leaf is modelled at. */
const LEAF = 1.2;
const TALL = 2.5;

/** One batch that draws a mesh at many places; an all-zero matrix hides an instance. */
function instanced(kit: Kit, mesher: Mesher, material: MaterialId, count: number, shadow = true) {
  const data = new Float32Array(count * 16);
  const transforms: Transforms = kit.engine.createTransforms(count);
  transforms.write(data);
  kit.engine.addBatch({
    mesh: kit.engine.addMesh(mesher.build(40)),
    material,
    transforms,
    instances: Uint32Array.from({ length: count }, (_, i) => i),
    castsShadow: shadow,
  });
  return { data, transforms };
}
type Instances = ReturnType<typeof instanced>;

/** A yaw of 0 or a quarter turn, scales along the local axes, then a move. */
function place(
  data: Float32Array,
  i: number,
  quarter: boolean,
  sx: number,
  sy: number,
  x: number,
  y: number,
  z: number,
): void {
  const o = i * 16;
  data.fill(0, o, o + 16);
  if (quarter) {
    data[o + 2] = -sx;
    data[o + 8] = 1;
  } else {
    data[o] = sx;
    data[o + 10] = 1;
  }
  data[o + 5] = sy;
  data[o + 12] = x;
  data[o + 13] = y;
  data[o + 14] = z;
  data[o + 15] = 1;
}

/** A leaf from its own middle: x along the door, y up from the floor, z through it. */
function leaf() {
  const body = new Mesher();
  const trim = new Mesher();
  const pane = new Mesher();
  const w = LEAF / 2;
  body.box([0, TALL / 2, 0], [w - 0.004, TALL / 2 - 0.004, 0.034], 0.008);
  for (const side of [-1, 1]) {
    const z = side * 0.035;
    // Pressed panels, window bezel with its wired glass, pull bar, kick plate and screws.
    trim.box([0, 0.14, z], [w - 0.06, 0.1, 0.003], 0.002);
    trim.box([0, 1.55, z], [0.17, 0.4, 0.006], 0.004);
    pane.box([0, 1.55, side * 0.042], [0.13, 0.36, 0.001]);
    for (let k = -3; k <= 3; k++) {
      trim.box([0, 1.55 + k * 0.1, side * 0.0435], [0.13, 0.002, 0.0008]);
    }
    for (let k = -1; k <= 1; k++) {
      trim.box([k * 0.065, 1.55, side * 0.0435], [0.002, 0.36, 0.0008]);
    }
    for (const y of [0.55, 1.02, 2.25]) trim.box([0, y, z], [w - 0.05, 0.008, 0.002]);
    for (const x of [-w + 0.05, w - 0.05]) {
      for (const y of [0.06, 0.75, 1.75, 2.44]) trim.box([x, y, z], [0.012, 0.012, 0.004], 0.003);
    }
  }
  trim.box([-w + 0.012, TALL / 2, 0], [0.012, TALL / 2 - 0.004, 0.038], 0.004);
  return { body, trim, pane };
}

export function createDoors(kit: Kit, p: Palette, rooms: Rooms): Part {
  const { steel, darkSteel } = kit.materials;
  const parts = leaf();
  const leaves: Instances[] = [
    instanced(kit, parts.body, p.steelDull, SLIDING * 2),
    instanced(kit, parts.trim, darkSteel, SLIDING * 2, false),
    instanced(
      kit,
      parts.pane,
      kit.glow([0.02, 0.035, 0.05], [0.02, 0.03, 0.035]),
      SLIDING * 2,
      false,
    ),
  ];
  // A status strip above each side of each door: green open, amber closed, red locked.
  const strip = new Mesher();
  strip.box([0, 0, 0], [0.3, 0.014, 0.004], 0.002);
  const strips = [
    instanced(kit, strip, kit.glow([0.08, 2.2, 0.5]), SLIDING * 2, false),
    instanced(kit, strip, kit.glow([2.6, 1.1, 0.03]), SLIDING * 2, false),
    instanced(kit, strip, kit.glow([3, 0.08, 0.04]), SLIDING * 2, false),
  ];
  const frames = doors.slice(0, SLIDING).map((d) => {
    const quarter = d.max[0] - d.min[0] < d.max[2] - d.min[2];
    const width = quarter ? d.max[2] - d.min[2] : d.max[0] - d.min[0];
    const x = (d.min[0] + d.max[0]) / 2;
    const z = (d.min[2] + d.max[2]) / 2;
    return { quarter, width, x, z, y: d.min[1], height: d.max[1] - d.min[1] };
  });
  // Housings of the strips, just above the stone frames.
  const housing = kit.mesh(darkSteel, NO_ROOM, false);
  frames.forEach((f, i) => {
    // Half the depth of the wall the door sits in.
    const deep = f.quarter ? 0.7 : 0.1;
    for (const [k, side] of [-1, 1].entries()) {
      const out = side * (deep + 0.05);
      const x = f.quarter ? f.x + out : f.x;
      const z = f.quarter ? f.z : f.z + out;
      const y = f.y + f.height + (f.height > 2.45 ? 0.19 : 0.17);
      for (const s of strips) place(s.data, i * 2 + k, f.quarter, 1, 1, x, y, z);
      housing.box(
        [f.quarter ? x - side * 0.014 : x, y, f.quarter ? z : z - side * 0.014],
        f.quarter ? [0.012, 0.035, 0.34] : [0.34, 0.035, 0.012],
        0.006,
      );
    }
  });
  const stripData = strips.map((s) => s.data.slice());

  // The hatch: two grilles in the roof that slide apart along x.
  const grille = new Mesher();
  for (const x of [-0.38, 0.38]) grille.box([x, 0, 0], [0.02, 0.045, 0.8], 0.005);
  for (const z of [-0.78, 0, 0.78]) grille.box([0, 0, z], [0.38, 0.045, 0.02], 0.005);
  for (let k = -7; k <= 7; k++) grille.box([k * 0.048, -0.01, 0], [0.008, 0.016, 0.78], 0.003);
  const hatch = instanced(kit, grille, steel, 2);
  const hatchBox = doors[HATCH]!;
  const hx = (hatchBox.min[0] + hatchBox.max[0]) / 2;
  const hy = (hatchBox.min[1] + hatchBox.max[1]) / 2;
  const hz = (hatchBox.min[2] + hatchBox.max[2]) / 2;
  const collar = kit.mesh(darkSteel, NO_ROOM);
  for (const s of [-1, 1]) {
    collar.box([hx + s * 0.86, 7.95, hz], [0.06, 0.05, 0.92], 0.012);
    collar.box([hx, 7.95, hz + s * 0.86], [0.8, 0.05, 0.06], 0.012);
    kit.mesh(steel, NO_ROOM, false).box([hx + s * 0.86, 7.89, hz], [0.025, 0.01, 0.9], 0.003);
  }
  const beacon = new Mesher();
  beacon.lathe(
    [
      [0, 0.001],
      [0.01, 0.05],
      [0.06, 0.055],
      [0.09, 0.001],
    ],
    16,
    [hx + 0.95, 7.86, hz],
    "y",
  );
  const still = kit.engine.createTransforms(1);
  still.write(IDENTITY);
  const lamp: Batch = kit.engine.addBatch({
    mesh: kit.engine.addMesh(beacon.build(40)),
    material: kit.glow([0.2, 6, 1.4]),
    transforms: still,
    instances: new Uint32Array([0]),
    castsShadow: false,
  });

  // Laser emitters: a post at both ends of each grid with one lens per beam.
  const post = kit.mesh(kit.materials.black, NO_ROOM, false);
  const lens = kit.mesh(kit.glow([0.9, 0.02, 0.01]), NO_ROOM, false);
  const grids = lasers.map((b) => {
    const alongZ = b.max[0] - b.min[0] < b.max[2] - b.min[2];
    const x = (b.min[0] + b.max[0]) / 2;
    const z = (b.min[2] + b.max[2]) / 2;
    const ends = alongZ ? [b.min[2], b.max[2]] : [b.min[0], b.max[0]];
    const grid = {
      x0: alongZ ? x : ends[0]!,
      z0: alongZ ? ends[0]! : z,
      x1: alongZ ? x : ends[1]!,
      z1: alongZ ? ends[1]! : z,
      y0: b.min[1],
      y1: b.max[1],
    };
    for (const [ex, ez] of [
      [grid.x0, grid.z0],
      [grid.x1, grid.z1],
    ] as const) {
      const floor = b.min[1] - 0.1;
      slab(post, [ex - 0.03, floor, ez - 0.03], [ex + 0.03, b.max[1] + 0.02, ez + 0.03], 0.008);
      for (let i = 0; i < BEAMS; i++) {
        const y = b.min[1] + 0.15 + ((b.max[1] - b.min[1] - 0.3) * i) / (BEAMS - 1);
        lens.box([ex, y, ez], [0.033, 0.012, 0.033], 0.004);
      }
    }
    return grid;
  });
  const lit = new Float32Array(grids.length);

  const open = new Float32Array(SLIDING + 1);
  const shown = new Float32Array(SLIDING + 1).fill(-1);
  const state = new Int8Array(SLIDING).fill(-1);
  let first = true;

  return {
    update({ sim, dt, time }) {
      const word = sim.words[Match.doors]!;
      let moved = first;
      let recolour = first;
      for (let i = 0; i <= SLIDING; i++) {
        const s = (word >>> (2 * i)) & 3;
        const target = s === Door.open ? 1 : 0;
        // A still or a late joiner sees the door where it is.
        const step = first ? 1 : dt / SLIDE;
        open[i] = target > open[i]! ? Math.min(1, open[i]! + step) : Math.max(0, open[i]! - step);
        if (open[i] !== shown[i]) moved = true;
        if (i < SLIDING && state[i] !== s) {
          state[i] = s;
          recolour = true;
        }
      }
      if (moved) {
        for (let i = 0; i < SLIDING; i++) {
          const f = frames[i]!;
          const t = open[i]! * open[i]! * (3 - 2 * open[i]!);
          const half = f.width / 2;
          for (let k = 0; k < 2; k++) {
            const side = k === 0 ? -1 : 1;
            const off = side * (half / 2 + t * half * 0.94);
            const x = f.quarter ? f.x : f.x + off;
            const z = f.quarter ? f.z + off : f.z;
            // Mirrored pairs meet with their lips in the middle.
            const sx = (side * half) / LEAF;
            for (const l of leaves) {
              place(l.data, i * 2 + k, f.quarter, Math.abs(sx), f.height / TALL, x, f.y, z);
            }
          }
          shown[i] = open[i]!;
        }
        const t = open[SLIDING]!;
        for (let k = 0; k < 2; k++) {
          const side = k === 0 ? -1 : 1;
          place(hatch.data, k, false, 1, 1, hx + side * (0.4 + t * 0.78), hy, hz);
        }
        shown[SLIDING] = t;
        for (const l of leaves) l.transforms.write(l.data);
        hatch.transforms.write(hatch.data);
        for (let i = 0; i < portals.length; i++) {
          const d = portals[i]!.door;
          if (d !== null) rooms.open[i] = open[d]! > 0 ? 1 : 0;
        }
      }
      if (recolour) {
        for (let c = 0; c < 3; c++) {
          const s = strips[c]!;
          const source = stripData[c]!;
          for (let i = 0; i < SLIDING; i++) {
            const on = state[i] === c;
            for (let k = i * 32; k < i * 32 + 32; k++) s.data[k] = on ? source[k]! : 0;
          }
          s.transforms.write(s.data);
        }
      }
      first = false;

      const open13 = open[SLIDING]!;
      lamp.visible = open13 > 0;
      if (open13 > 0) {
        const k = open13 * (0.8 + 0.2 * Math.sin(time * 5));
        kit.spot(hx + 0.95, 7.8, hz, 0, -1, 0, 7, 3 * k, 40 * k, 10 * k, 0.6, 0.85);
      }

      const bits = sim.words[Match.lasers]!;
      for (let g = 0; g < grids.length; g++) {
        const target = (bits >>> g) & 1;
        const step = dt / RISE;
        lit[g] = target ? Math.min(1, lit[g]! + step) : Math.max(0, lit[g]! - step);
        if (still0(dt) && target) lit[g] = 1;
        const t = lit[g]!;
        if (t <= 0) continue;
        const q = grids[g]!;
        for (let i = 0; i < BEAMS; i++) {
          const y = q.y0 + 0.15 + ((q.y1 - q.y0 - 0.3) * i * t) / (BEAMS - 1);
          kit.beam(q.x0, y, q.z0, q.x1, y, q.z1, 0.004, 14 * t, 0.5 * t, 0.3 * t);
        }
      }
    },
  };
}

/** A frame without time, as in a still, shows the grids at full. */
const still0 = (dt: number): boolean => dt === 0;
