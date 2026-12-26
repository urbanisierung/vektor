/** The six passengers, and the other sock. Each is a few parts that move by formulas. */
import type { Passenger, Who } from "../core/passengers";
import type { World } from "../core/world";
import { Mesher, type V3 } from "@vektor/shell";
import { type Kit, Model } from "../look/kit";
import { ball, turned } from "./forms";

type Part = (dt: number, p: Passenger, t: number, own: Own) => void;
/** How a toy stands this frame, for all of its parts. */
interface Own {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Taller or flatter, volume stays. */
  squash: number;
  /** 0..1 how much it is glad, and how much it wants something. */
  joy: number;
  wish: number;
  tilt: number;
}

const eyes = (kit: Kit, model: Model, at: V3, apart: number, r: number): void => {
  for (const s of [-1, 1]) {
    ball(model.round(kit.m.eye), [at[0] + s * apart, at[1], at[2]], [r, r, r * 0.7], 14);
    ball(
      model.round(kit.m.white),
      [at[0] + s * apart + r * 0.3, at[1] + r * 0.35, at[2] + r * 0.55],
      [r * 0.28, r * 0.28, r * 0.2],
      8,
    );
  }
};

function bear(kit: Kit): Part {
  const { m } = kit;
  const body = new Model();
  const wool = body.round(m.bearWool);
  ball(wool, [0, 0.42, 0], [0.33, 0.4, 0.29], 26);
  ball(body.round(m.bearPale), [0, 0.42, 0.1], [0.22, 0.28, 0.21], 20);
  for (const s of [-1, 1]) {
    ball(wool, [s * 0.2, 0.13, 0.22], [0.14, 0.14, 0.24], 18);
    ball(body.round(m.bearPale), [s * 0.2, 0.14, 0.43], [0.1, 0.11, 0.04], 14);
  }
  // A scarf.
  const ringOf = Array.from({ length: 17 }, (_, i): V3 => {
    const a = (i / 16) * Math.PI * 2;
    return [Math.sin(a) * 0.2, 0.78 + 0.02 * Math.sin(a * 2), Math.cos(a) * 0.19];
  });
  body.round(m.sockRed).pipe(ringOf, 0.075, 10);
  body.round(m.sockRed).box([0.13, 0.62, 0.27], [0.07, 0.17, 0.03], 0.03, 0.3);
  const head = new Model();
  const h = head.round(m.bearWool);
  ball(h, [0, 0.22, 0], [0.31, 0.28, 0.27], 26);
  for (const s of [-1, 1]) {
    ball(h, [s * 0.23, 0.44, -0.02], [0.11, 0.11, 0.07], 16);
    ball(head.round(m.bearPale), [s * 0.23, 0.44, 0.03], [0.065, 0.065, 0.04], 12);
  }
  ball(head.round(m.bearPale), [0, 0.15, 0.22], [0.14, 0.11, 0.11], 18);
  ball(head.round(m.eye), [0, 0.2, 0.32], [0.05, 0.035, 0.03], 12);
  eyes(kit, head, [0, 0.27, 0.235], 0.12, 0.046);
  const arm = new Model();
  ball(arm.round(m.bearWool), [0, -0.17, 0.02], [0.095, 0.24, 0.095], 16);
  const [b, hd, arms] = [kit.mover(body), kit.mover(head), kit.mover(arm, 2)];
  return (_, __, t, o) => {
    kit.put(
      b,
      o.x,
      o.y,
      o.z,
      o.yaw,
      0,
      o.tilt,
      1 / Math.sqrt(o.squash),
      o.squash,
      1 / Math.sqrt(o.squash),
    );
    const y = o.y + 0.82 * o.squash;
    kit.put(
      hd,
      o.x,
      y,
      o.z,
      o.yaw + 0.25 * Math.sin(t * 0.7),
      0.06 * Math.sin(t * 1.1),
      0.12 * Math.sin(t * 0.9) + o.tilt + o.joy * 0.2 * Math.sin(t * 7),
    );
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const wave = o.wish * (i ? 1 : 0) + o.joy;
      const [c, sn] = [Math.cos(o.yaw), Math.sin(o.yaw)];
      const roll = s * (0.35 + wave * (2 + 0.35 * Math.sin(t * 8 + i)));
      kit.put(
        arms + i,
        o.x + c * s * 0.27,
        y - 0.14,
        o.z - sn * s * 0.27,
        o.yaw,
        -0.35 * (1 - wave),
        roll,
      );
    }
  };
}

function frog(kit: Kit): Part {
  const { m } = kit;
  const body = new Model();
  const tin = body.round(m.tin);
  ball(tin, [0, 0.3, -0.03], [0.34, 0.29, 0.38], 28, 1, ([x, y, z]) => [x, y + 0.18 * z, z]);
  ball(body.round(m.tinPale), [0, 0.25, 0.05], [0.29, 0.22, 0.33], 24);
  for (const s of [-1, 1]) {
    ball(tin, [s * 0.18, 0.58, 0.14], [0.13, 0.13, 0.12], 18);
    ball(body.round(m.white), [s * 0.18, 0.6, 0.2], [0.1, 0.1, 0.085], 16);
    ball(body.round(m.eye), [s * 0.185, 0.61, 0.27], [0.05, 0.06, 0.03], 12);
    ball(tin, [s * 0.33, 0.17, -0.16], [0.11, 0.17, 0.24], 16);
    ball(body.round(m.tinPale), [s * 0.36, 0.03, 0.1], [0.11, 0.03, 0.17], 12);
    ball(body.round(m.tinPale), [s * 0.2, 0.03, 0.33], [0.08, 0.03, 0.1], 12);
    tin.pipe(
      [
        [s * 0.24, 0.26, 0.22],
        [s * 0.22, 0.04, 0.3],
      ],
      0.05,
      10,
    );
  }
  // Where the two halves of tin meet, and a wide mouth.
  body.round(m.brass).pipe(
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = -1.1 + (i / 12) * 2.2;
      return [Math.sin(a) * 0.27, 0.37 - 0.05 * Math.cos(a * 1.4), 0.03 + Math.cos(a) * 0.305];
    }),
    0.014,
    6,
  );
  const key = new Model();
  key.round(m.brass).pipe(
    [
      [0, 0, 0],
      [0, 0, -0.22],
    ],
    0.025,
    8,
  );
  for (const s of [-1, 1])
    key.round(m.brass).lathe(
      [
        [-0.02, 0.05],
        [-0.02, 0.12],
        [0.02, 0.12],
        [0.02, 0.05],
        [-0.02, 0.05],
      ],
      18,
      [s * 0.1, 0, -0.27],
      "x",
    );
  const [b, k] = [kit.mover(body), kit.mover(key)];
  let turn = 0;
  return (dt, _, t, o) => {
    const leap = o.joy * Math.abs(Math.sin(t * 5)) * 0.5;
    kit.put(
      b,
      o.x,
      o.y + leap,
      o.z,
      o.yaw,
      -leap * 0.6,
      o.tilt,
      1 / Math.sqrt(o.squash),
      o.squash,
      1 / Math.sqrt(o.squash),
    );
    turn += dt * (0.6 + o.wish * 5 + o.joy * 12);
    const back = 0.38;
    kit.put(
      k,
      o.x - Math.sin(o.yaw) * back,
      o.y + leap + 0.36 * o.squash,
      o.z - Math.cos(o.yaw) * back,
      o.yaw,
      0,
      turn,
    );
  };
}

/** Folded from one sheet. */
function bird(kit: Kit): Part {
  const { m } = kit;
  const body = new Model();
  const fold = (material: number, ...p: V3[]): void => {
    const f = body.flat(material as typeof m.paper);
    f.face(p, [0, 1, 0]);
    f.face(p, [0, -1, 0]);
  };
  for (const s of [-1, 1]) {
    fold(m.paperBlue, [0, 0.12, 0.42], [s * 0.13, 0.3, 0.02], [0, 0.1, -0.05]);
    fold(m.paperBlue, [0, 0.1, -0.05], [s * 0.13, 0.3, 0.02], [0, 0.18, -0.4]);
    fold(m.paper, [0, 0.12, 0.42], [s * 0.05, 0.66, 0.42], [s * 0.13, 0.3, 0.02]);
    fold(m.paperBlue, [s * 0.05, 0.66, 0.42], [0, 0.72, 0.4], [0, 0.12, 0.42]);
    fold(m.paperRed, [0, 0.72, 0.4], [s * 0.05, 0.64, 0.44], [0, 0.56, 0.66]);
    fold(m.paper, [s * 0.12, 0.3, 0], [0, 0.18, -0.4], [s * 0.03, 0.62, -0.62]);
    ball(body.round(m.eye), [s * 0.045, 0.66, 0.46], [0.018, 0.024, 0.024], 8);
  }
  const wing = (s: number): Model => {
    const w = new Model();
    const face = (material: typeof m.paper, ...p: V3[]): void => {
      w.flat(material).face(p, [0, 1, 0]);
      w.flat(material).face(p, [0, -1, 0]);
    };
    face(m.paperBlue, [0, 0, 0.26], [s * 0.42, 0.06, 0.12], [0, 0, -0.26]);
    face(m.paper, [s * 0.42, 0.06, 0.12], [s * 0.85, 0.02, -0.18], [0, 0, -0.26]);
    return w;
  };
  const slots = [kit.mover(body), kit.mover(wing(-1)), kit.mover(wing(1))];
  return (_, p, t, o) => {
    const flies = p.mood === "happy" ? 1 : 0;
    const beat = flies
      ? Math.sin(t * 13) * 0.75
      : -0.25 + (0.12 + 0.6 * o.wish * Math.max(0, Math.sin(t * 1.3))) * Math.sin(t * 9);
    kit.put(slots[0]!, o.x, o.y, o.z, o.yaw, 0, o.tilt);
    const [c, sn] = [Math.cos(o.yaw), Math.sin(o.yaw)];
    for (const s of [-1, 1]) {
      const [ox, oy] = [s * 0.12 * Math.cos(o.tilt), 0.3 + s * 0.12 * Math.sin(o.tilt)];
      kit.put(
        slots[s < 0 ? 1 : 2]!,
        o.x + c * ox,
        o.y + oy,
        o.z - sn * ox,
        o.yaw,
        0,
        o.tilt + s * beat,
      );
    }
  };
}

/** A sock that stands on its own foot. */
function sockModel(kit: Kit, mirror: boolean): Model {
  const { m } = kit;
  const model = new Model();
  const path: [number, number, number, number][] = [];
  // y, z, radius, tilt of the ring: up the leg from the toe.
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    if (t < 0.42) {
      const u = t / 0.42;
      path.push([
        0.15 + 0.01 * u,
        0.36 - 0.42 * u,
        0.15 * Math.sqrt(1 - (1 - Math.min(1, u * 2.6)) ** 2),
        Math.PI / 2,
      ]);
    } else if (t < 0.62) {
      const u = (t - 0.42) / 0.2;
      const a = (u * Math.PI) / 2;
      path.push([
        0.36 - 0.2 * Math.cos(a),
        -0.06 - 0.1 * Math.sin(a) * 0.4,
        0.165,
        Math.PI / 2 - a,
      ]);
    } else {
      const u = (t - 0.62) / 0.38;
      path.push([0.36 + 0.68 * u, -0.1 + 0.05 * u, 0.165 + 0.02 * u, 0]);
    }
  }
  const sides = 22;
  const ringAt = (i: number): V3[] => {
    const [y, z, r, a] = path[i]!;
    return Array.from({ length: sides }, (_, k): V3 => {
      const b = (k / sides) * Math.PI * 2;
      const [x, d] = [Math.sin(b) * r, Math.cos(b) * r];
      return [x, y + d * Math.sin(a), z + d * Math.cos(a)];
    });
  };
  for (let i = 0; i < 30; i++) {
    const toe = i < 4;
    const heel = i >= 12 && i < 17;
    const stripe = i > 18 && i < 28 && Math.floor((i - 19) / 2) % 2 === 0;
    const material = toe || heel || stripe ? m.sockRed : m.sockCream;
    model.round(material).grid([ringAt(i), ringAt(i + 1)], true);
  }
  // The cuff.
  const [y, z, r] = path[30]!;
  turned(
    model.round(m.sockRed),
    [0, y - 0.1, z],
    [
      [0, r + 0.005],
      [0.01, r + 0.03],
      [0.14, r + 0.035],
      [0.17, r],
      [0.12, r - 0.03],
      [0, 0.02],
    ],
    22,
  );
  eyes(kit, model, [0, 0.72, z + r + 0.005], 0.07, 0.035);
  model.round(m.sockRed).pipe(
    [
      [-0.05, 0.6, z + r + 0.01],
      [0, 0.575, z + r + 0.015],
      [0.05, 0.6, z + r + 0.01],
    ],
    0.012,
    6,
  );
  if (!mirror) return model;
  const other = new Model();
  for (const [material, { flat, round }] of model.parts) {
    if (flat.triangles) other.flat(material).append(flat, undefined, true);
    if (round.triangles) other.round(material).append(round, undefined, true);
  }
  return other;
}
function sock(kit: Kit): Part {
  const [a, b] = [kit.mover(sockModel(kit, false)), kit.mover(sockModel(kit, true))];
  // The partner has always been behind the curtain; once found it stays with the other.
  const partner = { x: 10.5, y: 0, z: -15.35, yaw: 0.2 };
  return (dt, p, t, o) => {
    const dance = o.joy * (p.wish === "curtain" || p.trips > 0 ? 1 : 0);
    const spin = dance * t * 2.6;
    const sway = 0.12 * Math.sin(t * 2) * (0.3 + o.wish) + 0.3 * dance * Math.sin(t * 6);
    kit.put(
      a,
      o.x,
      o.y + dance * 0.22 * Math.abs(Math.sin(t * 6)),
      o.z,
      o.yaw + spin,
      0,
      o.tilt + sway,
      1 / Math.sqrt(o.squash),
      o.squash,
      1 / Math.sqrt(o.squash),
    );
    if (p.trips > 0) {
      // Beside the first one, in front of it when dancing.
      const at = p.mood === "happy" ? spin : 1.57 + o.yaw;
      const near = p.mood === "happy" ? 0.75 : 0.55;
      const k = 1 - Math.exp(-dt * (p.mood === "happy" ? 3.5 : 6));
      partner.x += (o.x + Math.sin(at) * near - partner.x) * k;
      partner.y += (o.y - partner.y) * k;
      partner.z += (o.z + Math.cos(at) * near - partner.z) * k;
      partner.yaw = p.mood === "happy" ? spin + Math.PI : o.yaw;
      // Two do not fit into one wagon seat side by side: it rides behind.
      if (p.mood === "riding") {
        partner.x = o.x - Math.sin(o.yaw) * 0.42;
        partner.y = o.y;
        partner.z = o.z - Math.cos(o.yaw) * 0.42;
      }
    }
    kit.put(
      b,
      partner.x,
      partner.y + dance * 0.22 * Math.abs(Math.cos(t * 6)),
      partner.z,
      partner.yaw,
      0,
      -sway,
    );
  };
}

function owl(kit: Kit): Part {
  const { m } = kit;
  const body = new Model();
  const wood = body.round(m.walnut);
  turned(
    wood,
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.2],
      [0.05, 0.25],
      [0.3, 0.33],
      [0.5, 0.32],
      [0.68, 0.26],
      [0.74, 0],
    ],
    30,
  );
  // The painted breast, in rows of feathers.
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 5 - (r % 2); i++) {
      const a = (i - (4 - (r % 2)) / 2) * 0.27;
      const y = 0.2 + r * 0.115;
      const out = [0.31, 0.335, 0.33, 0.3][r]!;
      ball(
        body.round((r + i) % 2 ? m.birch : m.cream),
        [Math.sin(a) * out, y, Math.cos(a) * out],
        [0.055, 0.06, 0.02],
        10,
      );
    }
  for (const s of [-1, 1])
    ball(body.round(m.yellow), [s * 0.11, 0.03, 0.24], [0.085, 0.035, 0.1], 12);
  const head = new Model();
  const h = head.round(m.walnut);
  turned(
    h,
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.24],
      [0.06, 0.3],
      [0.2, 0.31],
      [0.34, 0.24],
      [0.42, 0.1],
      [0.43, 0],
    ],
    30,
  );
  for (const s of [-1, 1]) {
    h.prism(
      [
        [-0.09, 0],
        [0.09, 0],
        [s * 0.05, 0.2],
      ],
      [s * 0.17, 0.32, 0.02],
      [1, 0, 0],
      [0, 1, 0],
      0.045,
    );
    ball(head.round(m.cream), [s * 0.115, 0.2, 0.25], [0.125, 0.125, 0.05], 20);
    ball(head.round(m.yellow), [s * 0.115, 0.2, 0.285], [0.085, 0.085, 0.035], 18);
  }
  eyes(kit, head, [0, 0.2, 0.312], 0.115, 0.05);
  head.round(m.yellow).prism(
    [
      [-0.045, 0.05],
      [0.045, 0.05],
      [0, -0.07],
    ],
    [0, 0.13, 0.32],
    [1, 0, 0],
    [0, 1, 0],
    0.035,
  );
  const wing = new Model();
  ball(wing.round(m.walnut), [0, -0.22, 0], [0.05, 0.26, 0.17], 18);
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1])
      ball(
        wing.round(m.birch),
        [s * 0.04, -0.12 - i * 0.11, 0.02],
        [0.02, 0.05, 0.1 - i * 0.015],
        10,
      );
  const [b, hd, wings] = [kit.mover(body), kit.mover(head), kit.mover(wing, 2)];
  return (_, __, t, o) => {
    kit.put(
      b,
      o.x,
      o.y,
      o.z,
      o.yaw,
      0,
      o.tilt,
      1 / Math.sqrt(o.squash),
      o.squash,
      1 / Math.sqrt(o.squash),
    );
    // It turns its head as only owls do.
    const look =
      Math.max(-1, Math.min(1, 2.2 * Math.sin(t * 0.6))) * (0.8 + 0.5 * o.wish) + o.joy * t * 3;
    const y = o.y + 0.72 * o.squash;
    kit.put(hd, o.x, y, o.z, o.yaw + look, 0, o.tilt);
    const [c, sn] = [Math.cos(o.yaw), Math.sin(o.yaw)];
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const lift =
        0.12 + o.joy * (1.1 + 0.7 * Math.sin(t * 11)) + o.wish * 0.2 * Math.max(0, Math.sin(t * 2));
      kit.put(
        wings + i,
        o.x + c * s * 0.31,
        y - 0.12,
        o.z - sn * s * 0.31,
        o.yaw,
        0,
        o.tilt + s * lift,
      );
    }
  };
}

function snail(kit: Kit): Part {
  const { m } = kit;
  const body = new Model();
  const foot = body.round(m.snailWool);
  ball(foot, [0, 0.09, 0], [0.13, 0.09, 0.36], 20, 1, ([x, y, z]) => [
    x * (1 - 0.35 * Math.max(0, -z / 0.36)),
    y,
    z,
  ]);
  ball(foot, [0, 0.26, 0.3], [0.1, 0.19, 0.1], 16);
  ball(foot, [0, 0.42, 0.34], [0.115, 0.1, 0.11], 16);
  for (const s of [-1, 1]) {
    foot.pipe(
      [
        [s * 0.05, 0.48, 0.36],
        [s * 0.1, 0.66, 0.42],
      ],
      0.02,
      8,
    );
    ball(body.round(m.eye), [s * 0.1, 0.68, 0.43], [0.038, 0.038, 0.038], 12);
  }
  foot.pipe(
    [
      [-0.035, 0.39, 0.445],
      [0, 0.375, 0.452],
      [0.035, 0.39, 0.445],
    ],
    0.008,
    6,
  );
  // The house: a roll of wool, larger from turn to turn.
  const shell = new Model();
  const rows: V3[][] = [];
  const turns = 2.6;
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    const a = t * turns * Math.PI * 2;
    const r = 0.02 + 0.2 * t;
    const tube = 0.03 + 0.075 * t;
    const c: V3 = [0, 0.25 + Math.cos(a) * r * 0.95, Math.sin(a) * r];
    rows.push(
      Array.from({ length: 12 }, (_, k): V3 => {
        const b = (k / 12) * Math.PI * 2;
        const [out, side] = [Math.cos(b) * tube, Math.sin(b) * (tube * 1.25 + 0.05 * (1 - t))];
        return [c[0] + side, c[1] + Math.cos(a) * out, c[2] + Math.sin(a) * out];
      }),
    );
  }
  const wind = new Mesher();
  wind.grid(rows, true);
  wind.grid(rows.toReversed(), true);
  shell.round(m.shellWool).append(wind);
  const [b, sh] = [kit.mover(body), kit.mover(shell)];
  return (_, __, t, o) => {
    const creep = 1 + 0.08 * Math.sin(t * 2.4);
    kit.put(b, o.x, o.y, o.z, o.yaw, 0, o.tilt, 1, o.squash, creep);
    kit.put(
      sh,
      o.x - Math.sin(o.yaw) * 0.08,
      o.y + 0.03,
      o.z - Math.cos(o.yaw) * 0.08,
      o.yaw,
      0.05 * Math.sin(t * 2.4) + o.joy * 0.5 * Math.sin(t * 6),
      o.tilt,
      1,
      o.squash,
    );
  };
}

const MAKE: Readonly<Record<Who, (kit: Kit) => Part>> = { bear, frog, bird, sock, owl, snail };

export interface Toys {
  /** Where somebody is seen, which for the bird in the air is not where the rules have it. */
  readonly seen: Readonly<Record<Who, Float32Array>>;
  /** Somebody was tapped. */
  giggle(who: Who): void;
  update(dt: number): void;
}

export function createToys(kit: Kit, world: World): Toys {
  const all = world.riders.map(({ who }) => ({
    who,
    part: MAKE[who](kit),
    own: { x: 0, y: 0, z: 0, yaw: 0, squash: 1, joy: 0, wish: 0, tilt: 0 } satisfies Own,
    laugh: 0,
    shift: who.length * 1.7 + who.charCodeAt(1),
  }));
  const seen = Object.fromEntries(all.map(({ who }) => [who, new Float32Array(3)])) as Record<
    Who,
    Float32Array
  >;
  let time = 0;
  return {
    seen,
    giggle(who) {
      all.find((a) => a.who === who)!.laugh = 1;
    },
    update(dt) {
      time += dt;
      for (let i = 0; i < all.length; i++) {
        const a = all[i]!;
        const p = world.riders[i]!;
        const { own: o } = a;
        const t = time + a.shift;
        const ease = 1 - Math.exp(-6 * dt);
        a.laugh = Math.max(0, a.laugh - dt * 0.8);
        const happy = p.mood === "happy" ? 1 : 0;
        o.joy += (Math.max(happy, a.laugh * 0.8) - o.joy) * ease;
        o.wish += ((p.mood === "wishing" ? 1 : 0) - o.wish) * ease;
        o.x = p.pos[0]!;
        o.y = p.pos[1]!;
        o.z = p.pos[2]!;
        let turn = p.yaw - o.yaw;
        turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
        o.yaw += turn * (1 - Math.exp(-9 * dt));
        o.tilt = 0;
        // A breath; a stretch in the air; a hop on the spot for who waits.
        o.squash = 1 + 0.015 * Math.sin(t * 2.1);
        if (p.mood === "boarding" || p.mood === "leaving")
          o.squash += 0.16 * Math.sin(Math.min(1, p.time / 0.75) * Math.PI);
        else if (p.mood === "wishing") {
          const beat = (t * 0.55) % 1;
          if (beat < 0.22) {
            const u = beat / 0.22;
            o.y += 0.32 * Math.sin(u * Math.PI);
            o.squash += 0.12 * Math.sin(u * Math.PI);
          } else if (beat < 0.3) o.squash -= 0.14 * Math.sin(((beat - 0.22) / 0.08) * Math.PI);
        } else if (p.mood === "riding") o.tilt = 0.03 * Math.sin(t * 5);
        if (a.laugh > 0) o.tilt += 0.2 * a.laugh * Math.sin(t * 22);
        if (p.who === "frog" && p.mood !== "riding" && p.mood !== "boarding" && p.pos[1]! > 6) {
          // It floats.
          o.y += -0.1 + 0.06 * Math.sin(t * 1.7);
          o.tilt += 0.08 * Math.sin(t * 1.3);
        }
        if (p.who === "bird" && p.mood === "happy") fly(world, p, o);
        a.part(dt, p, t, o);
        const s = seen[a.who];
        s[0] = o.x;
        s[1] = o.y;
        s[2] = o.z;
      }
    },
  };
}

/** From its high place down to the train, beside its window for a while, and back up. */
function fly(world: World, p: Passenger, o: Own): void {
  const nose = world.trains[0]?.bodies[0];
  if (!nose) return;
  const t = p.time;
  const near = Math.min(1, t / 2.2) * Math.min(1, Math.max(0, (9 - t) / 2));
  const k = near * near * (3 - 2 * near);
  const [x, z] = [
    nose.pos[0]! + nose.way[2]! * 1.7 + nose.way[0]! * 0.9,
    nose.pos[2]! - nose.way[0]! * 1.7 + nose.way[2]! * 0.9,
  ];
  const y = nose.pos[1]! + 1.5 + 0.3 * Math.sin(t * 2.4);
  o.x += (x - o.x) * k;
  o.y += (y - o.y) * k + 3 * 4 * k * (1 - k) * 0.4;
  o.z += (z - o.z) * k;
  if (k > 0.05 && k < 0.95)
    o.yaw =
      t < 4 ? Math.atan2(x - p.pos[0]!, z - p.pos[2]!) : Math.atan2(p.pos[0]! - x, p.pos[2]! - z);
  else if (k >= 0.95) o.yaw = Math.atan2(nose.way[0]!, nose.way[2]!);
  o.tilt = 0.25 * Math.sin(t * 1.8) * k;
}
