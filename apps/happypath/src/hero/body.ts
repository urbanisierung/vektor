/** Who lives here: a hare who carries letters, a dog, and the clerks. Modelled as clay, dressed, and covered with fur. */
import type { Engine, MaterialId, MeshData, SkinId } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { ball, turned } from "../look/forms";
import type { Kit } from "../look/kit";
import { rgb } from "../look/materials";
import { B, type Bone, BONES } from "./rig";
import {
  blob,
  both,
  type Clay,
  cone,
  cut,
  type Field,
  meet,
  sculpt,
  toMesh,
  within,
} from "./sculpt";

export type Kind = "hare" | "dog" | "fox" | "badger" | "bear";

interface Look {
  fur: number;
  /** Muzzle, throat, belly. */
  pale: number;
  /** Tips of the ears, hands and feet. */
  dark: number;
  coat: number | null;
  trim: number;
  scarf: number | null;
  ears: "long" | "hanging" | "pointed" | "round";
  /** How far the muzzle stands out. */
  snout: number;
  tail: "puff" | "brush" | "whip" | "stub";
  stripes?: boolean;
  /** What it wears and carries. */
  courier?: boolean;
  iris: number;
}
const LOOKS: Readonly<Record<Kind, Look>> = {
  hare: {
    fur: 0xb98d5f,
    pale: 0xf6ead6,
    dark: 0x6b4a33,
    coat: 0x1f5560,
    trim: 0xf0dfba,
    scarf: null,
    ears: "long",
    snout: 0.03,
    tail: "puff",
    courier: true,
    iris: 0x9a5a1e,
  },
  dog: {
    fur: 0xd39a55,
    pale: 0xfaf0dd,
    dark: 0x8a5a30,
    coat: null,
    trim: 0xb3311a,
    scarf: null,
    ears: "hanging",
    snout: 0.13,
    tail: "whip",
    iris: 0x5a3516,
  },
  fox: {
    fur: 0xd2692c,
    pale: 0xfbf2e4,
    dark: 0x2d211d,
    coat: 0x6d3145,
    trim: 0xe8cf9a,
    scarf: 0x2b3f55,
    ears: "pointed",
    snout: 0.12,
    tail: "brush",
    iris: 0x8a6a1c,
  },
  badger: {
    fur: 0x6d6a68,
    pale: 0xf6f2ea,
    dark: 0x242324,
    coat: 0x4c5b3a,
    trim: 0xd9b25e,
    scarf: 0x8c3a2a,
    ears: "round",
    snout: 0.1,
    tail: "stub",
    stripes: true,
    iris: 0x2f2016,
  },
  bear: {
    fur: 0x7a5238,
    pale: 0xd9b88f,
    dark: 0x4a3022,
    coat: 0x34506b,
    trim: 0xe8d8b0,
    scarf: 0xc09032,
    ears: "round",
    snout: 0.08,
    tail: "stub",
    iris: 0x3a2412,
  },
};

/** Shape and material of one piece of somebody. */
export interface Piece {
  mesh: MeshData;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
  material: MaterialId;
  /** Shells of fur only show from nearby. */
  shell: number;
}
export interface Body {
  skins: { skin: SkinId; material: MaterialId; shell: number; token: boolean }[];
}

/** Lines that the flesh follows: from a joint to the next one. */
const FLESH: readonly (readonly [Bone, V3, V3, number])[] = [
  ["hips", [0, 0.5, 0], [0, 0.62, 0], 0.2],
  ["chest", [0, 0.76, 0], [0, 0.9, 0], 0.19],
  ["head", [0, 1.08, 0.02], [0, 1.36, 0.02], 0.22],
  ["earL", [0.1, 1.44, -0.02], [0.14, 1.66, -0.03], 0.05],
  ["tipL", [0.15, 1.76, -0.04], [0.2, 2.02, -0.06], 0.05],
  ["earR", [-0.1, 1.44, -0.02], [-0.14, 1.66, -0.03], 0.05],
  ["tipR", [-0.15, 1.76, -0.04], [-0.2, 2.02, -0.06], 0.05],
  ["armL", [0.23, 0.86, 0], [0.33, 0.745, 0], 0.06],
  ["foreL", [0.37, 0.7, 0.01], [0.44, 0.59, 0.04], 0.05],
  ["handL", [0.475, 0.53, 0.05], [0.5, 0.48, 0.07], 0.06],
  ["armR", [-0.23, 0.86, 0], [-0.33, 0.745, 0], 0.06],
  ["foreR", [-0.37, 0.7, 0.01], [-0.44, 0.59, 0.04], 0.05],
  ["handR", [-0.475, 0.53, 0.05], [-0.5, 0.48, 0.07], 0.06],
  ["legL", [0.115, 0.44, 0.01], [0.122, 0.33, 0.03], 0.08],
  ["shinL", [0.127, 0.26, 0.03], [0.13, 0.14, 0], 0.06],
  ["footL", [0.13, 0.05, 0], [0.14, 0.05, 0.2], 0.06],
  ["legR", [-0.115, 0.44, 0.01], [-0.122, 0.33, 0.03], 0.08],
  ["shinR", [-0.127, 0.26, 0.03], [-0.13, 0.14, 0], 0.06],
  ["footR", [-0.13, 0.05, 0], [-0.14, 0.05, 0.2], 0.06],
];

/** Bones of each point: those whose flesh is nearest, softly. */
function weigh(
  mesh: MeshData,
  only?: Bone | readonly Bone[],
): { joints: Uint8Array<ArrayBuffer>; weights: Uint8Array<ArrayBuffer> } {
  const n = mesh.vertices.length / 8;
  const joints = new Uint8Array(n * 4);
  const weights = new Uint8Array(n * 4);
  const names = typeof only === "string" ? [only] : only;
  const pieces = names ? FLESH.filter(([b]) => names.includes(b)) : FLESH;
  for (let i = 0; i < n; i++) {
    if (names?.length === 1) {
      joints[i * 4] = B[names[0]!];
      weights[i * 4] = 255;
      continue;
    }
    const [x, y, z] = [mesh.vertices[i * 8]!, mesh.vertices[i * 8 + 1]!, mesh.vertices[i * 8 + 2]!];
    const near = pieces
      .map(([bone, a, b, r]) => ({
        bone: B[bone],
        w: 1 / Math.max(0.004, cone(a, r * 0.6, b, r * 0.6)(x, y, z)) ** 3,
      }))
      .toSorted((p, q) => q.w - p.w)
      .slice(0, 4);
    const sum = near.reduce((s, v) => s + v.w, 0);
    let left = 255;
    near.forEach(({ bone, w }, k) => {
      const part = k === near.length - 1 ? left : Math.min(left, Math.round((w / sum) * 255));
      joints[i * 4 + k] = bone;
      weights[i * 4 + k] = part;
      left -= part;
    });
  }
  return { joints, weights };
}

const scaleOf =
  (f: Field, by: number): Field =>
  (x, y, z) =>
    f(x, y, z) - by;

const edge: Field = (x, y, z) => {
  // Trimming at the hem, at the cuffs and down the front.
  const hem = 0.022 - Math.abs(y - (0.425 + 0.05 * Math.max(0, z * 3)));
  const cuff =
    Math.abs(x) > 0.3 ? 0.02 - Math.abs(Math.hypot(Math.abs(x) - 0.19, y - 0.89) - 0.385) : -1;
  const front = z > 0.05 && Math.abs(x) < 0.3 ? 0.014 - Math.abs(Math.abs(x) - 0.075) : -1;
  return Math.max(hem, cuff, y > 0.4 && y < 0.96 ? front : -1);
};

const spine = (t: number): V3 => [-0.1 - t * 0.2, 0.02 + t * 0.32, -0.04 - t * 0.16 - t * t * 0.08];

function flesh(look: Look): {
  head: Field;
  ears: Field;
  trunk: Field;
  arms: Field;
  legs: Field;
  tail: Field;
} {
  const s = look.snout;
  const head = meet(
    0.09,
    blob([0, 1.23, 0.0], [0.245, 0.24, 0.225]),
    both(blob([0.105, 1.13, 0.1], [0.125, 0.105, 0.12])),
    blob([0, 1.135, 0.2 + s * 0.6], [0.095, 0.07, 0.085 + s * 0.75]),
    blob([0, 1.09, 0.14 + s * 0.4], [0.08, 0.05, 0.08 + s * 0.5]),
    both(blob([0.1, 1.41, 0.09], [0.07, 0.03, 0.05])),
  );
  const ears =
    look.ears === "long"
      ? both(
          meet(
            0.05,
            blobTurned([0.12, 1.56, -0.03], [0.062, 0.2, 0.03], 0.16),
            blobTurned([0.17, 1.84, -0.05], [0.066, 0.23, 0.026], 0.18),
          ),
        )
      : look.ears === "hanging"
        ? both(
            meet(
              0.06,
              blobTurned([0.215, 1.31, -0.01], [0.055, 0.08, 0.075], -0.7),
              blobTurned([0.265, 1.17, 0.01], [0.035, 0.15, 0.085], 0.12),
            ),
          )
        : look.ears === "pointed"
          ? both(cone([0.15, 1.38, -0.02], 0.075, [0.2, 1.6, -0.04], 0.012))
          : both(blob([0.17, 1.42, -0.02], [0.075, 0.075, 0.035]));
  const trunk = meet(
    0.12,
    blob([0, 0.82, 0], [0.2, 0.2, 0.165]),
    blob([0, 0.58, 0.01], [0.215, 0.19, 0.19]),
    cone([0, 0.95, 0], 0.11, [0, 1.06, 0], 0.1),
  );
  const arms = both(
    meet(
      0.035,
      cone([0.18, 0.89, 0], 0.075, [0.35, 0.72, 0.01], 0.058),
      cone([0.35, 0.72, 0.01], 0.058, [0.46, 0.56, 0.05], 0.05),
      blob([0.485, 0.515, 0.06], [0.062, 0.075, 0.062]),
      cone([0.465, 0.53, 0.1], 0.026, [0.45, 0.49, 0.135], 0.024),
    ),
  );
  const legs = both(
    meet(
      0.05,
      cone([0.11, 0.48, 0], 0.115, [0.125, 0.29, 0.03], 0.075),
      cone([0.125, 0.29, 0.03], 0.075, [0.13, 0.1, -0.02], 0.055),
      cone([0.13, 0.062, -0.03], 0.062, [0.14, 0.055, look.ears === "long" ? 0.2 : 0.13], 0.066),
    ),
  );
  const tail =
    look.tail === "puff"
      ? blob([0, 0.56, -0.25], [0.095, 0.1, 0.09])
      : look.tail === "brush"
        ? meet(
            0.08,
            cone([0, 0.5, -0.18], 0.05, [0, 0.42, -0.4], 0.11),
            blob([0, 0.5, -0.56], [0.1, 0.1, 0.17]),
          )
        : look.tail === "whip"
          ? meet(
              0.05,
              cone([0, 0.56, -0.16], 0.05, [0, 0.72, -0.34], 0.038),
              cone([0, 0.72, -0.34], 0.038, [0, 0.95, -0.4], 0.026),
            )
          : blob([0, 0.54, -0.2], [0.07, 0.07, 0.07]);
  return { head, ears, trunk, arms, legs, tail };
}
/** A ball that leans outwards by an angle. */
function blobTurned(c: V3, r: V3, lean: number): Field {
  const [s, k] = [Math.sin(lean), Math.cos(lean)];
  const f = blob([0, 0, 0], r);
  return (x, y, z) => {
    const [dx, dy] = [x - c[0], y - c[1]];
    return f(dx * k - dy * s, dx * s + dy * k, z - c[2]);
  };
}

/** Above 0 where the fur is pale. */
const paleAt =
  (look: Look): Field =>
  (x, y, z) => {
    const ax = Math.abs(x);
    if (look.stripes && y > 1.0) {
      // White with two dark stripes over the eyes.
      const stripe = 0.05 - Math.abs(ax - 0.1 - (0.2 - z) * 0.05);
      return z < -0.1 ? -1 : -stripe;
    }
    const muzzle = 0.13 - Math.hypot(ax * 0.85, (y - 1.105) * 1.35, (z - 0.24 - look.snout) * 0.75);
    const throat = Math.min(0.15 - Math.hypot(ax, (y - 0.8) * 0.55), z);
    const ear =
      y > (look.ears === "long" ? 1.44 : 1.485) && look.ears !== "hanging"
        ? Math.min(0.036 - Math.abs(ax - 0.12 - (y - 1.56) * 0.2), z + 0.028, 1.98 - y)
        : -1;
    const tail =
      look.tail === "puff" ? 0.52 - y + (-0.25 - z) * 1.2 : look.tail === "brush" ? -0.55 - z : -1;
    return Math.max(muzzle, throat, ear, z < -0.12 && y < 0.8 ? tail : -1);
  };
const darkAt =
  (look: Look): Field =>
  (x, y) => {
    if (look.stripes && y > 1.0) return -1;
    const tips = look.ears === "long" ? y - 1.93 : look.ears === "pointed" ? y - 1.52 : -1;
    const socks =
      look.ears === "pointed" || look.stripes ? Math.max(0.16 - y, Math.abs(x) - 0.4) : -1;
    const patch = look.ears === "hanging" ? Math.min(Math.abs(x) - 0.235, y - 1.0) : -1;
    return Math.max(tips, socks, patch);
  };

function split(clay: Clay, look: Look): [Clay, number][] {
  const [pale, rest] = cut(clay, paleAt(look));
  const [dark, fur] = cut(rest, darkAt(look));
  return [
    [fur, look.fur],
    [pale, look.pale],
    [dark, look.dark],
  ];
}

/** Only those triangles that nothing else covers. */
function bare(clay: Clay, cover: Field): Clay {
  const { points, index } = clay;
  const kept: number[] = [];
  const hidden = (i: number): boolean =>
    cover(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!) < -0.012;
  for (let t = 0; t < index.length; t += 3)
    if (!(hidden(index[t]!) && hidden(index[t + 1]!) && hidden(index[t + 2]!)))
      kept.push(index[t]!, index[t + 1]!, index[t + 2]!);
  return { ...clay, index: kept };
}

export function createBody(engine: Engine, kit: Kit, kind: Kind, lean: boolean): Body {
  const look = LOOKS[kind];
  const { of, plain, brass, glow } = kit.stuff;
  const cell = lean ? 0.03 : 0.02;
  const skins: Body["skins"] = [];
  const add = (
    mesh: MeshData,
    material: MaterialId,
    only?: Bone | readonly Bone[],
    shell = 0,
    token = false,
  ): void => {
    if (!mesh.indices.length) return;
    skins.push({
      skin: engine.addSkin({ mesh, ...weigh(mesh, only), bones: BONES.length }),
      material,
      shell,
      token,
    });
  };
  const parts = flesh(look);

  const coat = look.coat === null ? null : coatOf(parts);
  const cover: Field = coat ?? (() => 1);
  const shells = lean ? [0.5] : [0.16, 0.34, 0.52, 0.7, 0.86];
  const long = kind === "hare" ? 0.024 : 0.028;
  const fur = (clay: Clay, only?: Bone | readonly Bone[], length = long): void => {
    for (const [piece, colour] of split(clay, look)) {
      if (!piece.index.length) continue;
      const base = { baseColor: rgb(colour), roughness: 1, layer: kit.stuff.layer("fur") };
      add(toMesh(piece, 0, 0.42).mesh, plain(base), only);
      shells.forEach((t, i) => {
        // Lighter towards the tips.
        const k = 0.86 + 0.3 * t;
        const [r, g, b] = rgb(colour);
        add(
          toMesh(piece, length * t, 0.42).mesh,
          plain({ ...base, baseColor: [r * k, g * k, b * k], cutout: t * 0.92 }),
          only,
          i + 1,
        );
      });
    }
  };
  fur(sculpt(parts.head, [-0.34, 0.98, -0.3], [0.34, 1.5, 0.5], cell), "head");
  const earBones: Bone[] =
    look.ears === "long" ? ["earL", "tipL", "earR", "tipR", "head"] : ["head"];
  fur(sculpt(parts.ears, [-0.42, 1, -0.16], [0.42, 2.14, 0.14], cell * 0.8), earBones, long * 0.55);
  fur(
    sculpt(parts.tail, [-0.16, 0.36, -0.8], [0.16, 1.02, -0.08], cell),
    "tail",
    long * (look.tail === "puff" ? 2.4 : 1.4),
  );
  if (coat) {
    fur(
      bare(sculpt(parts.legs, [-0.28, -0.02, -0.16], [0.28, 0.62, 0.34], cell), cover),
      LEGS,
      long * 0.8,
    );
    fur(
      bare(sculpt(parts.arms, [-0.6, 0.4, -0.14], [0.6, 1, 0.22], cell), cover),
      ARMS,
      long * 0.7,
    );
  } else {
    fur(
      sculpt(
        meet(0.07, parts.trunk, parts.arms, parts.legs),
        [-0.62, -0.02, -0.28],
        [0.62, 1.16, 0.34],
        cell,
      ),
    );
  }

  // Cloth.
  if (coat) {
    const cloth = of("cloth", look.coat!, { tiling: 0, translucency: 0 });
    const clay = sculpt(coat, [-0.6, 0.3, -0.34], [0.6, 1.08, 0.34], cell);
    const [trim, main] = cut(clay, edge);
    add(toMesh(main, 0, 0.6).mesh, cloth, BODY);
    add(toMesh(trim, 0.003, 0.6).mesh, of("cloth", look.trim, { tiling: 0 }), BODY);
    const buttons = new Mesher();
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        const y = 0.6 + i * 0.09;
        ball(
          buttons,
          [s * 0.112, y, surfaceZ(coat, s * 0.112, y) + 0.008],
          [0.025, 0.025, 0.016],
          12,
        );
      }
    add(buttons.build(60), brass, ["hips", "chest"]);
  }
  const wool = new Mesher();
  wool.pipe(
    Array.from({ length: 25 }, (_, i): V3 => {
      const a = (i / 24) * Math.PI * 2;
      return [
        Math.sin(a) * 0.15,
        0.985 + 0.012 * Math.sin(a * 5) - 0.025 * Math.cos(a),
        0.01 + Math.cos(a) * 0.152,
      ];
    }),
    0.06,
    14,
  );
  const scarfColour = look.scarf ?? 0xe0482c;
  const knit = of("cloth", scarfColour, { tiling: 6 });
  if (look.courier || look.scarf) {
    add(wool.build(70), knit, "chest", 0, !!look.courier);
    // Its two ends in the wind.
    for (const [bone, y0, y1] of [
      ["scarf", 0.99, 0.77],
      ["end", 0.79, 0.52],
    ] as const) {
      const end = new Mesher();
      for (const dx of [-0.045, 0.06]) end.append(strip(dx, y0, y1), { at: [0.04, 0, 0], yaw: 0 });
      add(end.build(60), knit, bone, 0, !!look.courier);
    }
  }
  face(add, look, plain, of);
  if (look.courier) {
    outfit(add, kit, coat!);
    const medal = new Mesher();
    const [mx, my] = [0, 0.85];
    const mz = surfaceZ(coat!, mx, my) + 0.012;
    medal.append(coin(0.062, 0.02), { at: [mx, my, mz], yaw: 0 });
    add(medal.build(30), brass, "chest");
    const light = new Mesher();
    light.append(coin(0.043, 0.032), { at: [mx, my, mz], yaw: 0 });
    add(light.build(30), glow(5, 3, 0.9), "chest", 0, true);
  }
  if (kind === "dog") {
    const collar = new Mesher();
    collar.pipe(
      Array.from({ length: 25 }, (_, i): V3 => {
        const a = (i / 24) * Math.PI * 2;
        return [Math.sin(a) * 0.142, 1.0 - 0.02 * Math.cos(a), 0.005 + Math.cos(a) * 0.14];
      }),
      0.024,
      10,
    );
    add(collar.build(70), of("lacquer", look.trim, { clearcoat: 0.5 }), "chest");
    const tag = new Mesher();
    tag.append(coin(0.045, 0.012), { at: [0, 0.93, 0.185], yaw: 0 });
    add(tag.build(30), brass, "chest");
  }
  return { skins };
}

const LEGS: readonly Bone[] = ["hips", "legL", "shinL", "footL", "legR", "shinR", "footR"];
const ARMS: readonly Bone[] = ["armL", "foreL", "handL", "armR", "foreR", "handR"];
const BODY: readonly Bone[] = ["hips", "chest", "armL", "foreL", "armR", "foreR"];

/** The coat: a little wider than the body, open skirts, sleeves to the wrists. */
function coatOf(parts: ReturnType<typeof flesh>): Field {
  const trunk = scaleOf(parts.trunk, 0.018);
  const skirt = cone([0, 0.62, 0.01], 0.215, [0, 0.38, 0.005], 0.25);
  const sleeve = both(
    meet(
      0.03,
      cone([0.17, 0.89, 0], 0.1, [0.35, 0.72, 0.01], 0.077),
      cone([0.35, 0.72, 0.01], 0.077, [0.44, 0.59, 0.042], 0.074),
    ),
  );
  const whole = meet(0.06, trunk, skirt, sleeve);
  // Cut off at the hem, at the collar and at the wrists.
  return within(whole, (x, y, z) =>
    Math.max(
      0.42 + 0.05 * Math.max(0, z * 3) - y,
      y - 0.985,
      Math.abs(x) > 0.3 ? Math.hypot(Math.abs(x) - 0.19, y - 0.89) - 0.395 : -1,
    ),
  );
}

/** Where a line towards +z leaves a field. */
function surfaceZ(f: Field, x: number, y: number): number {
  let z = 0.6;
  for (let i = 0; i < 40; i++) z -= Math.max(0.0005, f(x, y, z) * 0.8);
  return z;
}

function coin(r: number, thick: number): Mesher {
  const m = new Mesher();
  m.prism(
    Array.from({ length: 28 }, (_, i): [number, number] => {
      const a = (i / 28) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    thick / 2,
  );
  return m;
}

/** A length of scarf down the back, soft at its edges. */
function strip(dx: number, y0: number, y1: number): Mesher {
  const m = new Mesher();
  const rows: V3[][] = [];
  for (let j = 0; j <= 6; j++) {
    const y = y0 + (y1 - y0) * (j / 6);
    const z = -0.14 - (0.99 - y) * 0.3;
    rows.push(
      Array.from({ length: 12 }, (_, i): V3 => {
        const a = (-i / 12) * Math.PI * 2;
        return [dx + Math.cos(a) * 0.052, y, z + Math.sin(a) * 0.017];
      }),
    );
  }
  m.grid(rows.toReversed(), true);
  m.face(rows[6]!, [0, -1, 0]);
  m.face(rows[0]!, [0, 1, 0]);
  return m;
}

type Add = (
  mesh: MeshData,
  material: MaterialId,
  only?: Bone | readonly Bone[],
  shell?: number,
  token?: boolean,
) => void;

/** Eyes, lids, nose, whiskers, teeth. */
function face(add: Add, look: Look, plain: Kit["stuff"]["plain"], of: Kit["stuff"]["of"]): void {
  const s = look.snout;
  const parts = {
    white: new Mesher(),
    iris: new Mesher(),
    black: new Mesher(),
    spark: new Mesher(),
    lids: new Mesher(),
    nose: new Mesher(),
  };
  const small = look.stripes || look.ears === "round" ? 0.82 : 1;
  for (const k of [-1, 1]) {
    const [x, y, z] = [k * 0.108, 1.285, 0.163];
    const [rx, ry, rz] = [0.076 * small, 0.102 * small, 0.09];
    // Each eye looks a little to its side.
    const out = k * 0.3;
    const at = (dx: number, dy: number, dz: number): V3 => [
      x + dx * Math.cos(out) + dz * Math.sin(out),
      y + dy,
      z + dz * Math.cos(out) - dx * Math.sin(out),
    ];
    ball(parts.white, at(0, 0, 0), [rx, ry, rz], 26);
    ball(parts.iris, at(-k * 0.006, -0.004, 0.033), [rx * 0.76, ry * 0.76, rz * 0.7], 26);
    ball(parts.black, at(-k * 0.007, -0.004, 0.0525), [rx * 0.5, ry * 0.54, rz * 0.52], 22);
    ball(parts.spark, at(0.021, 0.034, 0.0895), [0.0155, 0.019, 0.008], 12);
    ball(parts.spark, at(-0.017, -0.028, 0.092), [0.008, 0.009, 0.005], 8);
    // The upper lid is a bowl around the eye that turns down over it.
    const lid: V3[][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.5 - (i / 8) * Math.PI * 0.52;
      lid.push(
        Array.from({ length: 15 }, (_, j): V3 => {
          const b = (j / 14 - 0.5) * Math.PI * 1.1;
          return at(
            Math.sin(b) * Math.cos(a) * (rx + 0.008),
            Math.sin(a) * (ry + 0.009),
            Math.cos(b) * Math.cos(a) * (ry + 0.009),
          );
        }),
      );
    }
    parts.lids.grid(lid.toReversed().map((r) => r));
    parts.lids.grid(lid);
  }
  const wet = { roughness: 0.08, clearcoat: 1 };
  add(parts.white.build(80), plain({ baseColor: [0.86, 0.83, 0.78], ...wet }), "head");
  add(parts.iris.build(80), plain({ baseColor: rgb(look.iris), ...wet }), "head");
  add(parts.black.build(80), plain({ baseColor: [0.006, 0.005, 0.005], ...wet }), "head");
  add(
    parts.spark.build(80),
    plain({ baseColor: [1, 1, 1], roughness: 0.3, emissive: [0.9, 0.9, 0.9] }),
    "head",
  );
  add(
    parts.lids.build(80),
    plain({ baseColor: rgb(look.stripes ? look.dark : look.fur), roughness: 0.9 }),
    "lids",
  );
  const tip = 0.279 + s * 1.33;
  ball(parts.nose, [0, 1.165, tip], [look.ears === "long" ? 0.032 : 0.042, 0.024, 0.024], 18, 0.85);
  add(
    parts.nose.build(80),
    plain({
      baseColor: look.ears === "long" ? rgb(0xc77a72) : [0.02, 0.017, 0.016],
      roughness: 0.3,
      clearcoat: 0.6,
    }),
    "head",
  );
  const whisk = new Mesher();
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const y = 1.142 - i * 0.017;
      whisk.pipe(
        [
          [k * 0.06, y, tip - 0.05],
          [k * 0.17, y + 0.02 - i * 0.014, tip - 0.04],
          [k * 0.27, y - 0.005 - i * 0.035, tip - 0.09],
        ],
        0.0022,
        4,
      );
    }
  add(whisk.build(60), plain({ baseColor: [0.75, 0.7, 0.62], roughness: 0.6 }), "head");
  const mouth = new Mesher();
  mouth.pipe(
    [
      [0, 1.143, tip + 0.008],
      [0, 1.115, tip - 0.002],
    ],
    0.004,
    5,
  );
  for (const k of [-1, 1])
    mouth.pipe(
      [
        [0, 1.115, tip - 0.002],
        [k * 0.025, 1.101, tip - 0.012],
        [k * 0.055, 1.112, tip - 0.045],
      ],
      0.0042,
      5,
    );
  add(mouth.build(60), plain({ baseColor: [0.12, 0.05, 0.04], roughness: 0.8 }), "head");
  if (look.ears === "long") {
    const teeth = new Mesher();
    for (const k of [-1, 1])
      teeth.box([k * 0.0135, 1.086, tip - 0.012], [0.0125, 0.019, 0.006], 0.004);
    add(teeth.build(30), of("lacquer", 0xfffaf0, { clearcoat: 0.8, tiling: 0 }), "head");
  }
}

/** Cap with a quill, satchel with its strap. */
function outfit(add: Add, kit: Kit, coat: Field): void {
  const { of, brass } = kit.stuff;
  const felt = new Mesher();
  const [cx, cy, cz] = [0, 1.44, 0.035];
  // It sits between the ears and tips forward.
  const tilt = (m: Mesher, more = 0): MeshData => {
    const mesh = m.build(50);
    const [s, c] = [Math.sin(0.2), Math.cos(0.2)];
    const { vertices: v } = mesh;
    for (let i = 0; i < v.length; i += 8) {
      for (const o of [0, 3]) {
        const [y, z] = [v[i + o + 1]!, v[i + o + 2]!];
        v[i + o + 1] = y * c - z * s;
        v[i + o + 2] = y * s + z * c;
      }
      v[i]! += cx;
      v[i + 1]! += cy + more;
      v[i + 2]! += cz;
    }
    return mesh;
  };
  turned(
    felt,
    [0, 0, 0],
    [
      [-0.02, 0.11],
      [0.035, 0.112],
      [0.075, 0.125],
      [0.092, 0.12],
      [0.1, 0.085],
      [0.1, 0],
    ],
    30,
  );
  add(tilt(felt), of("cloth", 0x1f5560, { tiling: 5 }), "head");
  const band = new Mesher();
  turned(
    band,
    [0, 0, 0],
    [
      [-0.022, 0.113],
      [-0.02, 0.117],
      [0.022, 0.118],
      [0.024, 0.113],
    ],
    30,
  );
  add(tilt(band), of("cloth", 0xe0482c, { tiling: 5 }), "head", 0, true);
  const badge = new Mesher();
  badge.append(coin(0.026, 0.012), { at: [0, 0.03, 0.121], yaw: 0 });
  add(tilt(badge), brass, "head");
  const visor: V3[][] = [];
  for (let i = 0; i <= 5; i++)
    visor.push(
      Array.from({ length: 13 }, (_, j): V3 => {
        const a = (j / 12 - 0.5) * 2.1;
        const r = 0.108 + (i / 5) * 0.06 * Math.cos(a * 0.75);
        return [Math.sin(a) * r, -0.018 - (i / 5) * 0.022, Math.cos(a) * r];
      }),
    );
  const peak = new Mesher();
  peak.grid(visor);
  peak.grid(visor.toReversed());
  add(
    tilt(peak),
    kit.stuff.plain({ baseColor: [0.02, 0.022, 0.024], roughness: 0.2, clearcoat: 1 }),
    "head",
  );
  // A white quill, stuck behind the band.
  const quill = new Mesher();
  for (const side of [-1, 1]) {
    const rows: V3[][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = 0.12 + (i / 14) * 0.88;
      const [x, y, z] = spine(t);
      const w =
        0.05 * Math.sin(Math.min(1, (t - 0.1) * 1.25) * Math.PI) ** 0.55 * (i % 4 === 3 ? 0.72 : 1);
      rows.push([
        [x, y, z],
        [x + side * w * 0.25, y + 0.01, z + side * w * 0.95],
      ]);
    }
    quill.grid(rows);
    quill.grid(rows.toReversed());
  }
  quill.pipe([spine(0), spine(0.3), spine(0.6), spine(0.98)], 0.0045, 6);
  add(tilt(quill), of("cloth", 0xfaf6ec, { translucency: 0.5, tiling: 8 }), "head");

  const leather = of("lacquer", 0x8a4f28, { clearcoat: 0.25, tiling: 2 });
  const bag = new Mesher();
  bag.box([-0.315, 0.53, -0.03], [0.055, 0.105, 0.14], 0.022);
  bag.box([-0.378, 0.565, -0.03], [0.012, 0.075, 0.146], 0.01);
  add(bag.build(30), leather, "bag");
  const buckle = new Mesher();
  buckle.box([-0.392, 0.505, -0.03], [0.006, 0.022, 0.018], 0.004);
  add(buckle.build(30), brass, "bag");
  const letters = new Mesher();
  letters.box([-0.32, 0.645, -0.055], [0.012, 0.045, 0.085], 0.002, 0.08);
  letters.box([-0.3, 0.635, 0.0], [0.012, 0.05, 0.075], 0.002, -0.06);
  add(letters.build(20), of("cloth", 0xf3e8cd, { tiling: 5 }), "bag");
  // The strap runs over the left shoulder, on the coat.
  const strap = new Mesher();
  const line: V3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    // A loop that leans: high at the left, low at the right.
    const lean = Math.cos(a);
    const x = lean * 0.24 - 0.04;
    const y = 0.8 + lean * 0.19;
    const front = Math.sin(a) >= 0 ? 1 : -1;
    let z = front * 0.5;
    for (let k = 0; k < 40; k++) z -= front * Math.max(0.0005, coat(x, y, z) * 0.7);
    line.push([
      x,
      y + (lean > 0.9 ? 0.02 : 0),
      Math.abs(lean) > 0.985 ? 0 : Math.abs(z) > 0.45 ? 0 : z + front * 0.006,
    ]);
  }
  strap.pipe(line, 0.016, 8);
  add(strap.build(60), leather, ["hips", "chest"]);
}
