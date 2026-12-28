/**
 * The props of the ceremony: three drivers on the steps of the control tower's stage, the trophy, three flags,
 * confetti, and the chequered flag at the line. All of it is drawn only while it is used.
 */
import {
  type Batch,
  type Character,
  type Engine,
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type MeshId,
  type Picture,
  type Rgb,
  type SkinId,
  type Transforms,
} from "@vektor/engine";
import { BONES, type Skinned } from "@vektor/people";
import { breathe, Mesher, type V3 } from "@vektor/shell";
import { ISLAND } from "../cars/atlas";
import { light, paintTeam } from "../cars/livery";
import { type Team, TEAMS } from "../cars/teams";
import { SURFACES } from "../surfaces";
import { LEVEL } from "../venue/models/pits-garage";
import { outOf, type Spot } from "../venue/plan";
import {
  AREAS,
  CARRIES,
  createDriver,
  type Driver,
  mouldDriver,
  type Moulded,
  PICTURE,
  type Role,
  ROLES,
  trophyAt,
} from "./drivers";
import type { Winner } from "./types";

type Ink = OffscreenCanvasRenderingContext2D;

export interface Podium {
  /** Winner first. Before the ceremony; may take a moment. */
  invite(winners: readonly Winner[]): void;
  /** The same while the game loads, in pieces. */
  prepare(winners: readonly Winner[]): Promise<void>;
  /** Seconds into the ceremony; negative: nobody and nothing is there. */
  update(t: number): void;
  /** The chequered flag waved at the line while on; time in seconds. */
  wave(on: boolean, time: number): void;
  /** Middle of the winner's step where the feet stand, and its spot's yaw. */
  readonly stand: Spot;
}

/** Of the stage in venue/models/pits-ends.ts, in the tower's own axes: the winner's x, and where one stands. */
const STAGE = 7;
const DEPTH = 1.9;
/** Winner, second, third: x from the winner's, height of the step, turn, breadth and height against the average. */
export const STEPS = [
  { dx: 0, high: 0.9, turn: 0, wide: 1, tall: 1 },
  { dx: 2.4, high: 0.6, turn: 0.14, wide: 0.965, tall: 1.022 },
  { dx: -2.4, high: 0.4, turn: -0.14, wide: 1.045, tall: 0.975 },
] as const;

export const CONFETTI = { from: 3.5, to: 13.8, full: 1200, lean: 300 } as const;
const GOLD = "#e8b23a";
/** Joints along a flag. */
const JOINTS = 12;
const FLAG = { wide: 1.3, high: 0.84 } as const;
const CHEQUERED = { wide: 1.1, high: 0.9 } as const;

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Column-major: the columns x, y, z and the place. */
function set(
  m: Float32Array,
  o: number,
  xx: number,
  xy: number,
  xz: number,
  yx: number,
  yy: number,
  yz: number,
  zx: number,
  zy: number,
  zz: number,
  px: number,
  py: number,
  pz: number,
): void {
  m[o] = xx;
  m[o + 1] = xy;
  m[o + 2] = xz;
  m[o + 4] = yx;
  m[o + 5] = yy;
  m[o + 6] = yz;
  m[o + 8] = zx;
  m[o + 9] = zy;
  m[o + 10] = zz;
  m[o + 12] = px;
  m[o + 13] = py;
  m[o + 14] = pz;
  m[o + 15] = 1;
}

/**
 * The part of a cloth of one by one metre that has colour `of`: x from the pole, both sides, hung on `JOINTS` bones along x.
 */
function cloth(pattern: (u: number, v: number) => number, of: number, nu = 60, nv = 40): Skinned {
  const vertices: number[] = [];
  const joints: number[] = [];
  const weights: number[] = [];
  const indices: number[] = [];
  for (const face of [1, -1]) {
    const from = vertices.length / 8;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const [u, v] = [i / nu, j / nv];
        vertices.push(u, v, face * 0.0015, 0, 0, face, u, 1 - v);
        const at = u * (JOINTS - 1);
        const k = Math.min(JOINTS - 2, Math.floor(at));
        const w = Math.round((at - k) * 255);
        joints.push(k, k + 1, 0, 0);
        weights.push(255 - w, w, 0, 0);
      }
    /** A triangle of the cell at (i, j), coloured by where its middle lies. */
    const add = (a: number, b: number, c: number, u: number, v: number): void => {
      if (pattern(u / nu, v / nv) !== of) return;
      if (face > 0) indices.push(a, b, c);
      else indices.push(a, c, b);
    };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = from + j * (nu + 1) + i;
        const [b, c, d] = [a + 1, a + nu + 2, a + nu + 1];
        add(a, b, c, i + 2 / 3, j + 1 / 3);
        add(a, c, d, i + 1 / 3, j + 2 / 3);
      }
  }
  return {
    mesh: { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) },
    joints: new Uint8Array(joints),
    weights: new Uint8Array(weights),
  };
}

/** Invented flags, one per step: which of the team's three colours at u from the pole and v from below. */
export const PATTERNS: readonly ((u: number, v: number) => number)[] = [
  // A wedge from the pole and two bars.
  (u, v) => {
    const wedge = u * 1.55 + Math.abs(v - 0.5) * 0.95;
    if (wedge < 0.6) return 1;
    if (wedge < 0.72) return 2;
    return u > 0.47 && Math.abs(Math.abs(v - 0.5) - 0.33) < 0.04 ? 1 : 0;
  },
  // Cut across, with a seam.
  (u, v) => (Math.abs(u - v) < 0.05 ? 2 : v < u ? 1 : 0),
  // Two posts and a diamond.
  (u, v) => {
    if (u > 0.22 && u < 0.37) return 1;
    if (u > 0.4 && u < 0.45) return 2;
    return Math.abs(u - 0.72) * 1.55 + Math.abs(v - 0.5) < 0.26 ? 1 : 0;
  },
];
const squares = (u: number, v: number): number => (Math.floor(u * 6) + Math.floor(v * 5)) % 2;

/** Ink that is read on a ground. */
const inkOn = (ground: string): string => (light(ground) > 0.35 ? "#141518" : "#ffffff");

/** The badges of one driver's overalls, and the helmet cut out of the team's picture. */
function paintDriver(ink: Ink, sheet: OffscreenCanvas, team: Team, seat: number): void {
  const [first, second] = team.colors;
  ink.fillStyle = first;
  ink.fillRect(0, 0, PICTURE[0], PICTURE[1]);
  const [u, v, w, h] = seat ? ISLAND.helmetB : ISLAND.helmetA;
  const [hx, hy, hw, hh] = AREAS.helmet;
  const [sw, sh] = [sheet.width, sheet.height];
  ink.drawImage(sheet, u * sw, v * sh, w * sw, h * sh, hx, hy, hw, hh);

  ink.textAlign = "center";
  ink.textBaseline = "middle";
  const word = (text: string, x: number, y: number, size: number, wide: number, color: string) => {
    ink.fillStyle = color;
    ink.font = `italic 800 ${size}px sans-serif`;
    ink.fillText(text, x, y, wide);
  };
  const [cx, cy, cw, ch] = AREAS.chest;
  ink.fillStyle = second;
  ink.fillRect(cx, cy, cw, ch);
  word(team.sponsors[0], cx + cw / 2, cy + ch / 2, 40, cw - 16, inkOn(second));
  const [bx, by, bw, bh] = AREAS.back;
  word(String(team.numbers[seat]), bx + bw / 2, by + bh * 0.4, 110, bw - 20, inkOn(first));
  word(team.sponsors[1], bx + bw / 2, by + bh * 0.84, 30, bw - 10, inkOn(first));
}

/** The Lantern Cup: a silver storm lamp on a dark foot; its grips are the two side tubes. Feet at y 0. */
function lantern(): Record<"silver" | "gold" | "stone" | "glass" | "flame", Mesher> {
  const parts = {
    silver: new Mesher(),
    gold: new Mesher(),
    stone: new Mesher(),
    glass: new Mesher(),
    flame: new Mesher(),
  };
  const { silver, gold, stone, glass, flame } = parts;
  const o: V3 = [0, 0, 0];
  stone.lathe(
    [
      [0, 0.001],
      [0, 0.108],
      [0.008, 0.112],
      [0.05, 0.096],
      [0.058, 0.086],
      [0.06, 0.001],
    ],
    40,
    o,
    "y",
  );
  const ring = (to: Mesher, y: number, r: number, fat: number): void =>
    to.lathe(
      [
        [y - fat, r - fat],
        [y - fat * 0.5, r + fat * 0.5],
        [y, r + fat],
        [y + fat * 0.5, r + fat * 0.5],
        [y + fat, r - fat],
      ],
      40,
      o,
      "y",
    );
  // The oil's vessel.
  silver.lathe(
    [
      [0.058, 0.07],
      [0.072, 0.062],
      [0.082, 0.08],
      [0.098, 0.09],
      [0.118, 0.088],
      [0.138, 0.072],
      [0.15, 0.046],
      [0.165, 0.038],
      [0.168, 0.001],
    ],
    48,
    o,
    "y",
  );
  ring(gold, 0.105, 0.089, 0.005);
  gold.lathe(
    [
      [0.162, 0.036],
      [0.18, 0.052],
      [0.196, 0.05],
      [0.2, 0.02],
      [0.2, 0.001],
    ],
    32,
    o,
    "y",
  );
  glass.lathe(
    [
      [0.196, 0.044],
      [0.225, 0.068],
      [0.265, 0.078],
      [0.31, 0.068],
      [0.35, 0.047],
      [0.37, 0.043],
    ],
    40,
    o,
    "y",
  );
  flame.lathe(
    [
      [0.2, 0.001],
      [0.212, 0.013],
      [0.232, 0.018],
      [0.258, 0.01],
      [0.29, 0.001],
    ],
    20,
    o,
    "y",
  );
  for (const [y, r] of [
    [0.245, 0.081],
    [0.318, 0.072],
  ] as const)
    ring(silver, y, r, 0.0028);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const at = (y: number, r: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    silver.pipe([at(0.192, 0.052), at(0.245, 0.083), at(0.318, 0.074), at(0.372, 0.05)], 0.0028, 6);
  }
  // Cap, vent and finial.
  silver.lathe(
    [
      [0.366, 0.001],
      [0.368, 0.062],
      [0.38, 0.066],
      [0.392, 0.045],
      [0.415, 0.04],
      [0.42, 0.056],
      [0.428, 0.056],
      [0.455, 0.022],
      [0.462, 0.001],
    ],
    40,
    o,
    "y",
  );
  ring(gold, 0.378, 0.063, 0.005);
  gold.lathe(
    [
      [0.46, 0.008],
      [0.47, 0.016],
      [0.484, 0.012],
      [0.494, 0.001],
    ],
    20,
    o,
    "y",
  );
  for (const s of [-1, 1]) {
    silver.pipe(
      [
        [s * 0.07, 0.1, 0],
        [s * 0.118, 0.092, 0],
        [s * 0.14, 0.118, 0],
        [s * 0.14, 0.33, 0],
        [s * 0.128, 0.375, 0],
        [s * 0.095, 0.398, 0],
        [s * 0.038, 0.402, 0],
      ],
      0.0125,
      14,
    );
    gold.pipe(
      [
        [s * 0.14, 0.3, 0],
        [s * 0.14, 0.318, 0],
      ],
      0.0165,
      16,
    );
  }
  // The bail it is hung by.
  silver.pipe(
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = (i / 12) * Math.PI;
      return [-Math.cos(a) * 0.092, 0.405 + Math.sin(a) * 0.14, -0.012 * Math.sin(a)];
    }),
    0.0045,
    8,
  );
  return parts;
}

/** Shows or hides. */
const show = (batches: readonly Batch[], visible: boolean): void => {
  for (let i = 0; i < batches.length; i++) batches[i]!.visible = visible;
};
const metal = (color: Rgb, roughness: number): Material => ({
  baseColor: color,
  metallic: 1,
  roughness,
});
interface Flag {
  /** All that was ever made, by colour. */
  made: Map<string, Character>;
  worn: Character[];
}
const createFlag = (): Flag => ({ made: new Map(), worn: [] });
const fly = (flag: Flag, visible: boolean): void => {
  for (let i = 0; i < flag.worn.length; i++) flag.worn[i]!.visible = visible;
};

export function createPodium(
  engine: Engine,
  places: { tower: Spot; line: Spot },
  lean: boolean,
): Podium {
  const { tower, line } = places;
  const fine = lean || isLean(engine.context.quality.tier);
  const [cos, sin] = [Math.cos(tower.yaw), Math.sin(tower.yaw)];
  /** Of each step: the middle of it, and where it turns. */
  const steps = STEPS.map((step) => {
    const [x, z] = outOf(tower, STAGE + step.dx, DEPTH);
    const yaw = tower.yaw + step.turn;
    return { ...step, x, y: tower.y + LEVEL.lounge + step.high, z, yaw };
  });
  const first = steps[0]!;
  const stand: Spot = { x: first.x, y: first.y, z: first.z, yaw: tower.yaw };

  /** Everything that is shown or hidden with the ceremony. */
  const stage: Batch[] = [];
  const flame: Batch[] = [];
  const still = (mesh: MeshData, material: Material, matrix: Float32Array<ArrayBuffer>) => {
    const transforms = engine.createTransforms(1);
    transforms.write(matrix);
    const batch = engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial(material),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: material.opacity === undefined && !material.emissive,
    });
    batch.visible = false;
    return { batch, transforms };
  };
  /** In the tower's axes, as a matrix. */
  const placed = (x: number, y: number, z: number): Float32Array<ArrayBuffer> => {
    const m = new Float32Array(16);
    const [wx, wz] = outOf(tower, x, z);
    set(m, 0, cos, 0, -sin, 0, 1, 0, sin, 0, cos, wx, tower.y + y, wz);
    return m;
  };

  // The trophy moves as a whole.
  const cupMatrix = placed(0, 0, 0);
  const parts = lantern();
  const cupLooks: Record<keyof typeof parts, Material> = {
    silver: metal([0.86, 0.87, 0.9], 0.2),
    gold: metal([1, 0.68, 0.26], 0.24),
    stone: { baseColor: [0.012, 0.016, 0.022], roughness: 0.22, clearcoat: 1 },
    glass: { baseColor: [0.8, 0.9, 0.95], roughness: 0.05, opacity: 0.2 },
    flame: { baseColor: [1, 0.6, 0.2], emissive: [14, 6.5, 1.4] },
  };
  const cup = (Object.keys(parts) as (keyof typeof parts)[]).map((name) => {
    const made = still(parts[name].build(40), cupLooks[name], cupMatrix);
    (name === "flame" ? flame : stage).push(made.batch);
    return made.transforms;
  });

  // Three poles on the canopy over the stage.
  const poles = new Mesher();
  const knobs = new Mesher();
  const CANOPY = LEVEL.lounge + 3.75;
  const POLE = { z: 1.1, high: 2.05 };
  for (const { dx } of STEPS) {
    poles.pipe(
      [
        [dx, 0, 0],
        [dx, POLE.high, 0],
      ],
      0.024,
      10,
    );
    poles.lathe(
      [
        [0, 0.001],
        [0, 0.09],
        [0.05, 0.075],
        [0.09, 0.03],
      ],
      16,
      [dx, 0, 0],
      "y",
    );
    knobs.lathe(
      [
        [-0.04, 0.001],
        [-0.028, 0.032],
        [0, 0.045],
        [0.028, 0.032],
        [0.04, 0.001],
      ],
      16,
      [dx, POLE.high + 0.03, 0],
      "y",
    );
  }
  const onCanopy = placed(STAGE, CANOPY, POLE.z);
  stage.push(still(poles.build(40), metal([0.55, 0.57, 0.6], 0.35), onCanopy).batch);
  stage.push(still(knobs.build(40), metal([1, 0.68, 0.26], 0.25), onCanopy).batch);

  // Cloth: a character per colour, all on the same bones.
  const skinned = new Map<string, SkinId>();
  const materials = new Map<string, MaterialId>();
  const material = (key: string, make: () => Material): MaterialId => {
    let id = materials.get(key);
    if (id === undefined) {
      id = engine.addMaterial(make());
      materials.set(key, id);
    }
    return id;
  };
  const colour = (
    flag: Flag,
    name: string,
    pattern: (u: number, v: number) => number,
    hexes: readonly string[],
  ): void => {
    for (let i = 0; i < flag.worn.length; i++) flag.worn[i]!.visible = false;
    flag.worn = hexes.map((hex, of) => {
      const key = `${of} ${hex}`;
      let character = flag.made.get(key);
      if (!character) {
        let skin = skinned.get(`${name} ${of}`);
        if (skin === undefined) {
          skin = engine.addSkin({ ...cloth(pattern, of), bones: JOINTS });
          skinned.set(`${name} ${of}`, skin);
        }
        const [like] = flag.made.values();
        const stuff = material(`cloth ${hex}`, () => ({
          baseColor: linear(hex),
          roughness: 0.65,
        }));
        character = engine.addCharacter(skin, stuff, like);
        character.visible = false;
        flag.made.set(key, character);
      }
      return character;
    });
  };

  const points = new Float32Array(JOINTS * 3);
  const ups = new Float32Array(JOINTS * 3);
  /** Bones of a flag from the places of its lower edge in `points` and the ways up it in `ups`. */
  const hang = (out: Float32Array, wide: number, high: number): void => {
    for (let k = 0; k < JOINTS; k++) {
      const a = Math.max(0, k - 1) * 3;
      const b = Math.min(JOINTS - 1, k + 1) * 3;
      let xx = points[b]! - points[a]!;
      let xy = points[b + 1]! - points[a + 1]!;
      let xz = points[b + 2]! - points[a + 2]!;
      const l = Math.hypot(xx, xy, xz) || 1;
      xx /= l;
      xy /= l;
      xz /= l;
      const o = k * 3;
      const [yx, yy, yz] = [ups[o]!, ups[o + 1]!, ups[o + 2]!];
      let zx = xy * yz - xz * yy;
      let zy = xz * yx - xx * yz;
      let zz = xx * yy - xy * yx;
      const n = Math.hypot(zx, zy, zz) || 1;
      zx /= n;
      zy /= n;
      zz /= n;
      const back = (k / (JOINTS - 1)) * wide;
      set(
        out,
        k * 16,
        xx * wide,
        xy * wide,
        xz * wide,
        yx * high,
        yy * high,
        yz * high,
        zx,
        zy,
        zz,
        points[o]! - xx * back,
        points[o + 1]! - xy * back,
        points[o + 2]! - xz * back,
      );
    }
  };

  /** Where the poles stand: x and z each. */
  const poleAt = STEPS.map(({ dx }) => outOf(tower, STAGE + dx + 0.02, POLE.z));
  /** A flag on its pole flutters to the tower's right. */
  const flutter = (flag: Flag, place: number, t: number): void => {
    const px = poleAt[place]![0];
    const pz = poleAt[place]![1];
    const top = tower.y + CANOPY + POLE.high - FLAG.high - 0.04;
    for (let k = 0; k < JOINTS; k++) {
      const u = k / (JOINTS - 1);
      const phase = t * 6.2 + place * 2.1;
      const out =
        u * (0.16 * Math.sin(u * 8.5 - phase) + 0.05 * Math.sin(u * 15 - phase * 1.7)) +
        0.14 * u * Math.sin(t * 0.9 + place);
      const x = u * FLAG.wide * 0.95;
      points[k * 3] = px + cos * x + sin * out;
      points[k * 3 + 1] = top - 0.2 * u * u + 0.025 * u * Math.sin(u * 7 - phase * 1.2);
      points[k * 3 + 2] = pz - sin * x + cos * out;
      ups[k * 3] = 0;
      ups[k * 3 + 1] = 1;
      ups[k * 3 + 2] = 0;
    }
    hang(flag.worn[0]!.matrices, FLAG.wide, FLAG.high);
  };

  // The chequered flag and its stick.
  const stickMesh = new Mesher();
  stickMesh.pipe(
    [
      [0, -0.22, 0],
      [0, 1.38, 0],
    ],
    0.016,
    10,
  );
  stickMesh.pipe(
    [
      [0, -0.2, 0],
      [0, 0.12, 0],
    ],
    0.022,
    10,
  );
  const stickMatrix = new Float32Array(16);
  const stick = still(stickMesh.build(40), metal([0.75, 0.76, 0.78], 0.3), stickMatrix);
  let chequered: Flag | null = null;
  const WAVE = 4.4;
  /** The hand and the stick's direction at a time, in the line's axes. */
  const hand = new Float32Array(6);
  const swing = (time: number): void => {
    const a = time * WAVE;
    const roll = 0.8 * Math.sin(a);
    const pitch = 0.3 * Math.sin(2 * a);
    hand[0] = 0.14 * Math.sin(a);
    hand[1] = 0.06 * Math.sin(2 * a);
    hand[2] = 0;
    hand[3] = Math.sin(roll);
    hand[4] = Math.cos(roll) * Math.cos(pitch);
    hand[5] = Math.cos(roll) * Math.sin(pitch);
  };
  const [lc, ls] = [Math.cos(line.yaw), Math.sin(line.yaw)];
  /** A direction in the line's axes into a matrix, turned to the world. */
  const turned = (m: Float32Array, o: number, x: number, y: number, z: number): void => {
    m[o] = lc * x + ls * z;
    m[o + 1] = y;
    m[o + 2] = -ls * x + lc * z;
  };
  const flourish = (flag: Flag, time: number): void => {
    for (let k = 0; k < JOINTS; k++) {
      const u = k / (JOINTS - 1);
      // The free end is where the hand was a moment ago.
      const then = time - 0.26 * u;
      swing(then);
      const dx = hand[3]!;
      const dy = hand[4]!;
      const dz = hand[5]!;
      // The cloth trails behind the way of the stick.
      const c = Math.tanh(2.4 * Math.cos(then * WAVE - 0.3));
      let tx = -c;
      let ty = -0.12;
      let tz = Math.sqrt(Math.max(0, 1 - c * c));
      const along = tx * dx + ty * dy + tz * dz;
      tx -= along * dx;
      ty -= along * dy;
      tz -= along * dz;
      const l = Math.hypot(tx, ty, tz) || 1;
      const reach = (u * CHEQUERED.wide * 0.96) / l;
      const ripple = 0.12 * u * Math.sin(u * 9.5 - time * 12);
      const x = hand[0]! + dx * 0.45 + tx * reach;
      const y = hand[1]! + dy * 0.45 + ty * reach - 0.12 * u * u;
      const z = hand[2]! + dz * 0.45 + tz * reach + ripple;
      points[k * 3] = line.x + lc * x + ls * z;
      points[k * 3 + 1] = line.y + y;
      points[k * 3 + 2] = line.z - ls * x + lc * z;
      ups[k * 3] = lc * dx + ls * dz;
      ups[k * 3 + 1] = dy;
      ups[k * 3 + 2] = -ls * dx + lc * dz;
    }
    hang(flag.worn[0]!.matrices, CHEQUERED.wide, CHEQUERED.high);
    swing(time);
    const dx = hand[3]!;
    const dy = hand[4]!;
    const dz = hand[5]!;
    // Any two directions square to the stick.
    const n = Math.hypot(dy, dx);
    const ax = dy / n;
    const ay = -dx / n;
    turned(stickMatrix, 0, ax, ay, 0);
    turned(stickMatrix, 4, dx, dy, dz);
    turned(stickMatrix, 8, -ay * dz, ax * dz, ay * dx - ax * dy);
    turned(stickMatrix, 12, hand[0]!, hand[1]!, hand[2]!);
    stickMatrix[12]! += line.x;
    stickMatrix[13]! += line.y;
    stickMatrix[14]! += line.z;
    stickMatrix[15] = 1;
    stick.transforms.write(stickMatrix);
  };

  // Confetti: one set of matrices, a batch per colour that takes every fourth.
  const pieces = fine ? CONFETTI.lean : CONFETTI.full;
  const paper = engine.createTransforms(pieces);
  const flakes = new Float32Array(pieces * 16);
  const scrap = new Mesher();
  const corners: V3[] = [
    [-0.024, 0, -0.014],
    [0.024, 0, -0.014],
    [0.024, 0, 0.014],
    [-0.024, 0, 0.014],
  ];
  scrap.face(corners, [0, 1, 0]);
  scrap.face(corners, [0, -1, 0]);
  const scrapMesh = engine.addMesh(scrap.build());
  const colored = new Map<string, Batch>();
  let confetti: Batch[] = [];
  const colorsOf = (team: Team): Batch[] =>
    [team.colors[0], team.colors[1], team.colors[2], GOLD].map((hex, k) => {
      const key = `${k} ${hex}`;
      let batch = colored.get(key);
      if (!batch) {
        const c = linear(hex);
        batch = engine.addBatch({
          mesh: scrapMesh,
          material: engine.addMaterial({
            baseColor: c,
            emissive: [c[0] * 0.2, c[1] * 0.2, c[2] * 0.2],
            roughness: 0.3,
            metallic: hex === GOLD ? 0.9 : 0.2,
          }),
          transforms: paper,
          instances: Uint32Array.from({ length: pieces / 4 }, (_, i) => i * 4 + k),
          castsShadow: false,
        });
        batch.visible = false;
        colored.set(key, batch);
      }
      return batch;
    });
  /** Six numbers between 0 and 1 for each piece. */
  const dice = new Float32Array(pieces * 6);
  for (let i = 0, s = 9; i < dice.length; i++) {
    s = (s * 48271) % 2147483647;
    dice[i] = s / 2147483647;
  }
  const floor = tower.y + LEVEL.lounge + 0.02;
  const fall = (t: number): void => {
    const since = t - CONFETTI.from;
    // The last ones melt away.
    const left = smooth(CONFETTI.to, CONFETTI.to - 1, t);
    for (let i = 0; i < pieces; i++) {
      const d = i * 6;
      const a = dice[d]!;
      const b = dice[d + 1]!;
      const c = dice[d + 2]!;
      const e = dice[d + 3]!;
      const f = dice[d + 4]!;
      const g = dice[d + 5]!;
      // Two of five are shot up from the stage's front corners, the others drop from the canopy.
      const shot = i % 5 < 2;
      const age = since - (shot ? a * 0.5 : a * a * 6);
      const o = i * 16;
      if (age < 0) {
        flakes.fill(0, o, o + 16);
        continue;
      }
      const sink = 0.5 + 0.45 * b;
      let x: number;
      let y: number;
      let z: number;
      if (shot) {
        const side = i % 2 ? 1 : -1;
        const drag = 2.2;
        const way = (1 - Math.exp(-drag * age)) / drag;
        x = STAGE + side * 3.4 - side * (0.5 + 6 * c) * way;
        y = 0.3 - sink * age + (3 + 3.6 * e + sink) * way;
        z = -0.2 + (3.2 * f - 0.9) * way;
      } else {
        x = STAGE + (c - 0.5) * 7.6;
        y = 3.45 - sink * (age - 0.35 * (1 - Math.exp(-age * 3)));
        z = 0.5 + f * 2.6;
      }
      const flutterBy = Math.min(1, age);
      const beat = 3 + 5 * g;
      x += 0.16 * flutterBy * Math.sin(age * beat * 0.6 + i);
      z += 0.14 * flutterBy * Math.cos(age * beat * 0.5 + i);
      const rest = tower.y + LEVEL.lounge + y;
      const lying = rest < floor;
      // What has landed stays where it fell.
      const spin = lying ? 0 : age * beat;
      const yaw = i + (lying ? 0 : age * 1.7);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(spin);
      const sp = Math.sin(spin);
      const wx = tower.x + cos * x + sin * z;
      const wz = tower.z - sin * x + cos * z;
      set(
        flakes,
        o,
        cy * left,
        0,
        -sy * left,
        sy * sp * left,
        cp * left,
        cy * sp * left,
        sy * cp * left,
        -sp * left,
        cy * cp * left,
        wx,
        Math.max(floor, rest),
        wz,
      );
    }
    paper.write(flakes);
  };

  // The drivers.
  interface Person {
    driver: Driver;
    /** All that was ever made for this step, by role and material. */
    made: Map<string, Character>;
    worn: Character[];
    canvas: OffscreenCanvas;
    ink: Ink;
    picture: Picture;
    /** Rigid on the head and the chest, as only batches can show a picture. */
    helmet: Rigid;
    badges: Rigid;
    flag: Flag;
    there: boolean;
  }
  interface Rigid {
    batch: Batch;
    transforms: Transforms;
    matrix: Float32Array<ArrayBuffer>;
    bone: number;
  }
  const people: Person[] = [];
  let moulded: Moulded | null = null;
  let skins: Record<Role, SkinId> | null = null;
  let painted: { helmet: MeshId; badges: MeshId } | null = null;
  let sheet: OffscreenCanvas | null = null;
  /** Woven, in a colour of the team. */
  const fabric = (hex: string, roughness = 1): MaterialId =>
    material(`${hex} ${roughness}`, () => {
      // The weave darkens what it lies on.
      const [r, g, b] = linear(hex);
      return {
        baseColor: [r * 1.15, g * 1.15, b * 1.15],
        roughness,
        layer: SURFACES["car-cloth"]!,
      };
    });
  const dress = (team: Team): Record<Role, MaterialId> => ({
    main: fabric(team.colors[0]),
    side: fabric(team.colors[1]),
    trim: fabric(team.colors[2], 0.7),
    dark: fabric("#17181c"),
    glove: fabric(light(team.colors[1]) > 0.6 ? "#202228" : team.colors[1], 0.8),
    shoe: fabric("#1b1c20", 0.6),
    sole: material("sole", () => ({ baseColor: [0.35, 0.34, 0.32], roughness: 0.7 })),
    visor: material("visor", () => ({
      baseColor: [0.06, 0.075, 0.11],
      metallic: 0.85,
      roughness: 0.07,
      clearcoat: 1,
    })),
  });

  const createPerson = (place: number): Person => {
    const canvas = new OffscreenCanvas(PICTURE[0], PICTURE[1]);
    const picture = engine.createPicture(PICTURE[0], PICTURE[1]);
    const paint = engine.addMaterial({
      baseColor: [1, 1, 1],
      roughness: 0.36,
      clearcoat: 0.6,
      picture,
    });
    const rigid = (part: "helmet" | "badges"): Rigid => {
      const transforms = engine.createTransforms(1);
      const matrix = new Float32Array(16);
      transforms.write(matrix);
      const batch = engine.addBatch({
        mesh: painted![part],
        material: paint,
        transforms,
        instances: new Uint32Array([0]),
      });
      batch.visible = false;
      return { batch, transforms, matrix, bone: CARRIES[part] };
    };
    return {
      driver: createDriver(place as 0 | 1 | 2),
      made: new Map(),
      worn: [],
      canvas,
      ink: canvas.getContext("2d", { willReadFrequently: true })!,
      picture,
      helmet: rigid("helmet"),
      badges: rigid("badges"),
      flag: createFlag(),
      there: false,
    };
  };

  const appear = (person: Person, on: boolean): void => {
    person.helmet.batch.visible = person.badges.batch.visible = on;
    for (let k = 0; k < person.worn.length; k++) person.worn[k]!.visible = on;
    fly(person.flag, on);
  };
  /** A rigid part goes where its bone is. */
  const follow = (part: Rigid, bones: Float32Array): void => {
    const from = part.bone * 16;
    for (let i = 0; i < 16; i++) part.matrix[i] = bones[from + i]!;
    part.transforms.write(part.matrix);
  };

  let invited = false;
  /** Whether the ceremony's things are drawn. */
  let on = false;
  let lit = false;
  let falling = false;
  let waving = false;

  const hide = (): void => {
    show(stage, false);
    show(flame, false);
    show(confetti, false);
    for (let i = 0; i < people.length; i++) appear(people[i]!, false);
    on = lit = falling = false;
  };

  /** The bones of a driver in the world. */
  const place = (out: Float32Array, m: Float32Array, step: (typeof steps)[number]): void => {
    const c = Math.cos(step.yaw);
    const s = Math.sin(step.yaw);
    const wide = step.wide;
    const tall = step.tall;
    for (let o = 0; o < BONES * 16; o += 4) {
      const x = m[o]! * wide;
      const z = m[o + 2]! * wide;
      const last = m[o + 3]!;
      out[o] = c * x + s * z + last * step.x;
      out[o + 1] = m[o + 1]! * tall + last * step.y;
      out[o + 2] = c * z - s * x + last * step.z;
      out[o + 3] = last;
    }
  };

  const trophy = new Float32Array(3);
  const moveCup = (t: number): void => {
    trophyAt(t, trophy);
    const x = trophy[0]!;
    const y = trophy[1]!;
    const z = trophy[2]!;
    const c = Math.cos(first.yaw);
    const s = Math.sin(first.yaw);
    cupMatrix[12] = first.x + c * x + s * z;
    cupMatrix[13] = first.y + y;
    cupMatrix[14] = first.z - s * x + c * z;
    for (let i = 0; i < cup.length; i++) cup[i]!.write(cupMatrix);
  };

  /** Yields between its longer steps. */
  function* invite(winners: readonly Winner[]): Generator<undefined, void> {
    hide();
    if (!moulded) {
      const made = mouldDriver(fine ? 0.5 : 1);
      moulded = made;
      skins = Object.fromEntries(
        ROLES.map((role) => [role, engine.addSkin({ ...made.skins[role], bones: BONES })]),
      ) as Record<Role, SkinId>;
      painted = { helmet: engine.addMesh(made.helmet), badges: engine.addMesh(made.badges) };
    }
    yield;
    const size = fine ? 1016 : 2032;
    sheet ??= new OffscreenCanvas(size, size / 2);
    const whole = sheet.getContext("2d", { willReadFrequently: true })!;
    for (let i = 0; i < STEPS.length; i++) {
      const winner = winners[i];
      if (!winner) {
        if (people[i]) people[i]!.there = false;
        continue;
      }
      yield;
      const person = (people[i] ??= createPerson(i));
      const team = winner.look ?? TEAMS[winner.team]!;
      paintTeam(whole, sheet.width, sheet.height, team);
      yield;
      paintDriver(person.ink, sheet, team, winner.seat);
      person.picture.update(person.canvas);
      colour(person.flag, `step ${i}`, PATTERNS[i]!, team.colors);
      const look = dress(team);
      person.worn = ROLES.map((role) => {
        const key = `${role} ${look[role]}`;
        let character = person.made.get(key);
        if (!character) {
          // The same shape in another colour costs nothing, another shape shares at least the bones.
          const twin = [...person.made.keys()].find((it) => it.startsWith(`${role} `));
          const like = twin ? person.made.get(twin) : person.made.values().next().value;
          character = engine.addCharacter(skins![role], look[role], like);
          character.visible = false;
          person.made.set(key, character);
        }
        return character;
      });
      person.there = true;
    }
    if (winners[0]) confetti = colorsOf(TEAMS[winners[0].team]!);
    invited = true;
  }

  return {
    stand,
    invite(winners) {
      for (const _ of invite(winners));
    },
    async prepare(winners) {
      for (const _ of invite(winners)) await breathe();
    },
    update(t) {
      if (!invited || !(t >= 0)) {
        if (on) hide();
        return;
      }
      if (!on) {
        on = true;
        show(stage, true);
        for (let i = 0; i < people.length; i++) {
          const person = people[i]!;
          appear(person, person.there);
        }
      }
      for (let i = 0; i < people.length; i++) {
        const person = people[i]!;
        if (!person.there) continue;
        person.driver.update(t);
        // All of one person's characters share their bones.
        const bones = person.worn[0]!.matrices;
        place(bones, person.driver.matrices, steps[i]!);
        follow(person.helmet, bones);
        follow(person.badges, bones);
        flutter(person.flag, i, t);
      }
      moveCup(t);
      // The winner lights it.
      if (lit !== t > 4.6) show(flame, (lit = t > 4.6));
      const falls = t >= CONFETTI.from && t < CONFETTI.to;
      if (falls) fall(t);
      if (falls !== falling) show(confetti, (falling = falls));
    },
    wave(go, time) {
      if (go !== waving) {
        waving = go;
        if (go && !chequered) {
          chequered = createFlag();
          colour(chequered, "line", squares, ["#0c0c0e", "#f4f4f0"]);
        }
        if (chequered) fly(chequered, go);
        stick.batch.visible = go;
      }
      if (go) flourish(chequered!, time);
    },
  };
}
