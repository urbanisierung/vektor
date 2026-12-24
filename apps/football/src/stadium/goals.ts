/** Both goals: frame, stanchions and a box net of cord that the ball bulges. */
import type { Engine, Material, Net } from "@vektor/engine";
import { CueKind, Match } from "@vektor/football-wasm";
import { Cue, CUE_STRIDE, Mesher, type V3 } from "@vektor/shell";
import { Shape } from "@vektor/shell/shape";
import type { Part, Stage } from "../part";
import { GOAL_HALF, GOAL_HEIGHT, HALF_LENGTH } from "../pitch";
import { BALL, type Cloth, createCloth, gridLinks, type Links } from "./cloth";

const POST = 0.06;
/** Middle of the posts and of the bar. */
const WIDE = GOAL_HALF + POST;
const HIGH = GOAL_HEIGHT + POST;
/** Behind the goal line: where the back hangs, the foot's slack, the stanchions. */
const DEEP = 2.06;
const SLACK = 0.25;
const STANCHION = 2.25;
const FOOT = 0.02;
const MESH = 0.12;

export interface Sheet {
  columns: number;
  rows: number;
  /** The particle of each grid point, row by row. */
  index: Int32Array;
}

/** The net of the goal at the end `end` (-1 or 1 in x): roof with back and two sides, with points about `spacing` apart. */
export function netShape(end: number, spacing: number) {
  const across = Math.round((2 * WIDE) / spacing);
  const roof = Math.round((DEEP - POST) / spacing);
  const down = Math.round((HIGH - FOOT) / spacing);
  const home: number[] = [];
  const normals: number[] = [];
  const pins: number[] = [];
  const add = (deep: number, y: number, z: number, n: V3, pin: boolean): number => {
    home.push(end * (HALF_LENGTH + deep), y, z);
    const long = Math.hypot(...n);
    normals.push((n[0] * end) / long, n[1] / long, n[2] / long);
    pins.push(pin ? 1 : 0);
    return pins.length - 1;
  };
  const columns = across + 1;
  const rows = roof + down + 2;
  const main: Sheet = { columns, rows, index: new Int32Array(columns * rows) };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const z = -WIDE + (2 * WIDE * i) / across;
      const side = i === 0 ? -1 : i === across ? 1 : 0;
      let at: number;
      if (j <= roof) {
        const t = j / roof;
        const corner = j === roof && side !== 0;
        at = add(
          POST + (DEEP - POST) * t,
          HIGH,
          z,
          [j === roof ? 0.7 : 0, 0.7, side * 0.7],
          j === 0 || corner,
        );
      } else if (j <= roof + down) {
        const t = (j - roof) / down;
        at = add(DEEP, HIGH + (FOOT - HIGH) * t, z, [0.7, 0, side * 0.7], false);
      } else at = add(DEEP + SLACK, FOOT, z, [1, 0, side * 0.7], i % 3 === 0 || side !== 0);
      main.index[j * columns + i] = at;
    }
  const sheets = [main];
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : across;
    const sheet: Sheet = {
      columns: roof + 1,
      rows: down + 1,
      index: new Int32Array((roof + 1) * (down + 1)),
    };
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= roof; i++) {
        let at: number;
        if (j === 0) at = main.index[i * columns + edge]!;
        else if (i === roof) at = main.index[(roof + j) * columns + edge]!;
        else {
          const pin = i === 0 || (j === down && i % 3 === 0);
          at = add(
            POST + (DEEP - POST) * (i / roof),
            HIGH + (FOOT - HIGH) * (j / down),
            side * WIDE,
            [0, 0, side],
            pin,
          );
        }
        sheet.index[j * (roof + 1) + i] = at;
      }
    sheets.push(sheet);
  }
  const links: Links = { ends: [], rest: [], stiff: [] };
  const points = new Float32Array(home);
  for (const sheet of sheets) gridLinks(sheet.columns, sheet.rows, sheet.index, points, links);
  return {
    home: points,
    normals: new Float32Array(normals),
    pins: new Uint8Array(pins),
    links,
    sheets,
  };
}

/** A loop around the upright through `centre`. */
function ring([x, y, z]: V3, radius: number, thick: number, into: Mesher): void {
  const path = Array.from({ length: 21 }, (_, k): V3 => {
    const a = (k / 20) * Math.PI * 2;
    return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
  });
  into.pipe(path, thick, 5);
}

/** Posts, bar, sockets, stanchions and what holds the net. */
function frame(engine: Engine): void {
  const paint = new Mesher();
  const dirty = new Mesher();
  const dark = new Mesher();
  const steel = new Mesher();
  const cord = new Mesher();
  // Drawn at least a pixel wide, or they would sparkle from afar.
  const guys = new Shape([1, 1], null, true);
  for (const end of [-1, 1]) {
    const x = end * HALF_LENGTH;
    const at = (deep: number): number => x + end * deep;
    paint.pipe(
      [
        [x, 0, -WIDE],
        [x, HIGH, -WIDE],
        [x, HIGH, WIDE],
        [x, 0, WIDE],
      ],
      POST,
      24,
    );
    for (const side of [-1, 1]) {
      const z = side * WIDE;
      // Weld seam along the mitre.
      const seam: V3[] = [];
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * POST * 1.02, Math.sin(a) * POST * 1.02];
        seam.push([x + c, HIGH + s, z + side * s]);
      }
      paint.pipe(seam, 0.0035, 5);
      dark.lathe(
        [
          [0, 0.095],
          [0.018, 0.092],
          [0.028, POST + 0.008],
          [0.028, POST],
        ],
        20,
        [x, 0, z],
        "y",
      );
      // Mud and grass thrown up at the foot.
      dirty.lathe(
        [
          [0.028, POST + 0.0008],
          [0.09, POST + 0.0006],
          [0.14, POST + 0.0002],
        ],
        24,
        [x, 0, z],
        "y",
      );
      // Clips that hold the net to the post.
      for (let y = 0.25; y < HIGH - 0.1; y += 0.42) {
        ring([x, y, z], POST + 0.002, 0.003, cord);
        dark.box([at(POST + 0.006), y, z], [0.012, 0.018, 0.012], 0.004);
      }
      steel.pipe(
        [
          [at(STANCHION), 0, z],
          [at(STANCHION), HIGH + 0.26, z],
        ],
        0.036,
        14,
      );
      steel.lathe(
        [
          [HIGH + 0.26, 0.036],
          [HIGH + 0.29, 0.03],
          [HIGH + 0.3, 0],
        ],
        14,
        [at(STANCHION), 0, z],
        "y",
      );
      dark.lathe(
        [
          [0, 0.07],
          [0.02, 0.066],
          [0.025, 0.036],
        ],
        14,
        [at(STANCHION), 0, z],
        "y",
      );
      guys.line(
        [
          [at(STANCHION), HIGH + 0.24, z],
          [at(DEEP), HIGH, z],
        ],
        0.004,
      );
      // Ground bar along the side.
      steel.pipe(
        [
          [at(0.05), 0.025, z],
          [at(STANCHION), 0.025, z],
        ],
        0.022,
        8,
      );
    }
    steel.pipe(
      [
        [at(DEEP + SLACK + 0.03), 0.025, -WIDE],
        [at(DEEP + SLACK + 0.03), 0.025, WIDE],
      ],
      0.025,
      10,
    );
    for (let k = 0; k <= 8; k++) {
      const z = -WIDE + (k / 8) * 2 * WIDE;
      dark.box([at(DEEP + SLACK), 0.035, z], [0.012, 0.035, 0.018], 0.005);
    }
  }
  const one = engine.createTransforms(1);
  one.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const parts: [Mesher | Shape, Material][] = [
    [paint, { baseColor: [0.82, 0.83, 0.82], roughness: 0.28 }],
    [dirty, { baseColor: [0.36, 0.34, 0.24], roughness: 0.85 }],
    [dark, { baseColor: [0.06, 0.065, 0.07], roughness: 0.55 }],
    [steel, { baseColor: [0.42, 0.44, 0.45], metallic: 0.85, roughness: 0.38 }],
    [cord, { baseColor: [0.7, 0.71, 0.7], roughness: 0.8 }],
    [guys, { baseColor: [0.7, 0.71, 0.7], roughness: 0.8, lines: true }],
  ];
  for (const [mesher, material] of parts)
    engine.addBatch({
      mesh: engine.addMesh(mesher instanceof Shape ? mesher.build() : mesher.build(40)),
      material: engine.addMaterial(material),
      transforms: one,
      instances: new Uint32Array([0]),
    });
}

interface Goal {
  end: number;
  cloth: Cloth;
  nets: Net[];
  sheets: Sheet[];
}

function createGoal(engine: Engine, end: number, spacing: number): Goal {
  const shape = netShape(end, spacing);
  const cloth = createCloth({
    ...shape,
    tether: 70,
    floor: FOOT,
    contact: Math.max(BALL, spacing * 0.72) + 0.02,
  });
  const meshes = Math.max(1, Math.round(spacing / MESH));
  const nets = shape.sheets.map(({ columns, rows }) =>
    engine.addNet({
      columns,
      rows,
      cells: [meshes, meshes],
      cord: 0.004,
      size: MESH,
      color: [0.82, 0.83, 0.8],
      sway: 0.008,
    }),
  );
  const goal = { end, cloth, nets, sheets: shape.sheets };
  upload(goal);
  return goal;
}

function upload({ cloth, nets, sheets }: Goal): void {
  const { points } = cloth;
  for (let s = 0; s < sheets.length; s++) {
    const { index } = sheets[s]!;
    const net = nets[s]!;
    for (let i = 0; i < index.length; i++) {
      const p = index[i]! * 3;
      net.points[i * 3] = points[p]!;
      net.points[i * 3 + 1] = points[p + 1]!;
      net.points[i * 3 + 2] = points[p + 2]!;
    }
    net.changed = true;
  }
}

export function createGoals({ engine, sim, seen }: Stage): Part {
  frame(engine);
  const spacing = engine.context.quality.tier === "phone" ? 0.4 : 0.25;
  const goals = [-1, 1].map((end) => createGoal(engine, end, spacing));
  /** The ball last frame, and how fast it came: the sim stops it dead at the net. */
  const last = new Float32Array(3);
  const came = new Float32Array(3);
  let replay = false;
  return {
    update(_, __, cues) {
      const f = seen.floats;
      const x = f[Match.pos]!;
      const y = f[Match.pos + 1]!;
      const z = f[Match.pos + 2]!;
      const vx = f[Match.vel]!;
      const vy = f[Match.vel + 1]!;
      const vz = f[Match.vel + 2]!;
      const jumped =
        replay !== seen.replay || Math.hypot(x - last[0]!, y - last[1]!, z - last[2]!) > 3;
      replay = seen.replay;
      last[0] = x;
      last[1] = y;
      last[2] = z;
      const fade = Math.exp(-seen.dt * 14);
      if (jumped || Math.hypot(vx, vy, vz) >= Math.hypot(came[0]!, came[1]!, came[2]!) * fade) {
        came[0] = vx;
        came[1] = vy;
        came[2] = vz;
      } else for (let c = 0; c < 3; c++) came[c]! *= fade;
      // The sim says it outright; a replay has no cues, but the ball tells the same.
      let struck = 0;
      for (let i = 0; i < cues && !seen.replay; i++)
        if (sim.cues[i * CUE_STRIDE + Cue.kind] === CueKind.net)
          struck = sim.cues[i * CUE_STRIDE + Cue.strength]!;
      for (let g = 0; g < goals.length; g++) {
        const goal = goals[g]!;
        const deep = x * goal.end - HALF_LENGTH;
        const near = deep > -0.5 && deep < 3.5 && Math.abs(z) < WIDE + 1 && y < HIGH + 1;
        if (jumped) {
          goal.cloth.reset();
          upload(goal);
        }
        if (near) {
          const speed = Math.hypot(came[0]!, came[1]!, came[2]!);
          const more = struck > speed && speed > 0.1 ? struck / speed : 1;
          goal.cloth.hit(x, y, z, came[0]! * more, came[1]! * more, came[2]! * more);
        }
        if (goal.cloth.step(seen.dt)) upload(goal);
      }
    },
  };
}
