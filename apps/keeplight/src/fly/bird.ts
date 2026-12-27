/** A crane folded from lamp paper. What the card asks is written across its wings. */
import { addLight, type Engine, LightKind, type MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { createSlots } from "../world/slots";
import { Fly } from "./flight";

/** Metres from the middle to where the wing bends, and to its tip. */
const [ELBOW, TIP] = [0.78, 1.75];
const [FRONT, BACK] = [-0.62, 0.62];
const THICK = 0.006;

/** A sheet of paper through these points: both faces, a little apart. */
function leaf(m: Mesher, points: readonly V3[]): void {
  const [a, b, c] = points as [V3, V3, V3];
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const l = Math.hypot(...n) || 1;
  const off = (k: number): V3[] =>
    points.map(([x, y, z]) => [x + (n[0] / l) * k, y + (n[1] / l) * k, z + (n[2] / l) * k]);
  m.face(off(THICK), n);
  m.face(off(-THICK), [-n[0], -n[1], -n[2]]);
}

function body(): MeshData {
  const m = new Mesher();
  const front: V3 = [0, 0.02, -0.5];
  const back: V3 = [0, 0.02, 0.5];
  const top: V3 = [0, 0.36, 0];
  const keel: V3 = [0, -0.3, 0];
  for (const s of [-1, 1]) {
    const side: V3 = [s * 0.2, 0.06, 0];
    for (const end of [front, back]) {
      leaf(m, [top, side, end]);
      leaf(m, [keel, side, end]);
    }
    // Neck and tail are narrow folds that rise from the body.
    leaf(m, [
      [s * 0.005, 0.2, -0.24],
      [s * 0.1, -0.1, -0.22],
      [0, 0.72, -1.12],
    ]);
    leaf(m, [
      [0, -0.24, -0.16],
      [s * 0.1, -0.1, -0.22],
      [0, 0.72, -1.12],
    ]);
    leaf(m, [
      [s * 0.005, 0.2, 0.24],
      [s * 0.11, -0.1, 0.22],
      [0, 0.8, 1.3],
    ]);
    leaf(m, [
      [0, -0.24, 0.16],
      [s * 0.11, -0.1, 0.22],
      [0, 0.8, 1.3],
    ]);
    // The head, folded down.
    leaf(m, [
      [0, 0.73, -1.13],
      [s * 0.05, 0.58, -1.0],
      [0, 0.5, -1.42],
    ]);
  }
  return m.build(0);
}

const half = (x: number): number => 0.6 * (1 - 0.62 * ((x - 0.1) / (TIP - 0.1)) ** 1.25);

const sweep = (x: number): number => 0.2 * ((x - 0.1) / (TIP - 0.1)) ** 2;

/** One side of the wing between two distances from the body, `x` from its hinge. `page`: uv over both wings. */
function wing(side: -1 | 1, from: number, to: number, outer: boolean): MeshData {
  const m = new Mesher();
  const at = (x: number, t: number, y: number): V3 => [
    side * (x - from),
    y,
    sweep(x) + t * half(x),
  ];
  // A soft fold runs along the middle, two more across.
  const ridge = 0.045;
  const middle = (from + to) / 2;
  for (const [a, b] of [
    [from, middle],
    [middle, to],
  ] as const) {
    for (const t of [-1, 1]) {
      const end = outer && b === to ? 0.012 : ridge;
      leaf(m, [at(a, 0, ridge), at(b, 0, end), at(b, t, 0)]);
      leaf(m, [at(a, 0, ridge), at(b, t, 0), at(a, t, 0)]);
    }
  }
  const mesh = m.build(0);
  for (let o = 0; o < mesh.vertices.length; o += 8) {
    const x = mesh.vertices[o]! + side * from;
    mesh.vertices[o + 6] = 0.5 + x / (2 * TIP);
    mesh.vertices[o + 7] = (mesh.vertices[o + 2]! - FRONT) / (BACK - FRONT);
  }
  return mesh;
}

const [PAGE_W, PAGE_H] = [1024, 364];

/** Paper with its folds and, if there is a card, what it asks. */
function page(c: OffscreenCanvasRenderingContext2D, text: string): void {
  const shine = c.createRadialGradient(512, 182, 20, 512, 182, 560);
  shine.addColorStop(0, "#fff1cf");
  shine.addColorStop(0.5, "#f1cf95");
  shine.addColorStop(1, "#b98a55");
  c.fillStyle = shine;
  c.fillRect(0, 0, PAGE_W, PAGE_H);
  for (let i = 0; i < 900; i++) {
    const [x, y] = [(i * 397.3) % PAGE_W, (i * 211.7) % PAGE_H];
    c.strokeStyle = i % 2 ? "rgba(120,80,40,.07)" : "rgba(255,250,235,.09)";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(i) * 26, y + Math.cos(i * 1.7) * 26);
    c.stroke();
  }
  c.lineWidth = 2;
  for (const x of [0.13, 0.275, 0.42, 0.58, 0.725, 0.87]) {
    c.strokeStyle = "rgba(96,58,24,.35)";
    c.beginPath();
    c.moveTo(x * PAGE_W, 0);
    c.lineTo((x + (x < 0.5 ? 0.02 : -0.02)) * PAGE_W, PAGE_H);
    c.stroke();
  }
  if (!text) return;
  let size = 150;
  do c.font = `600 ${(size -= 6)}px Georgia, "Times New Roman", serif`;
  while (size > 36 && c.measureText(text).width > PAGE_W * 0.72);
  c.fillStyle = "rgba(52,26,8,.88)";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, PAGE_W / 2, PAGE_H * 0.55, PAGE_W * 0.8);
}

export interface Bird {
  /** Writes on the wings; "" for a blank page. */
  write(text: string): void;
  update(floats: Float32Array, dt: number): void;
}

const part = new Float32Array(16);

export function createBird(engine: Engine): Bird {
  const slots = createSlots(engine, 5);
  const picture = engine.createPicture(PAGE_W, PAGE_H);
  const canvas = new OffscreenCanvas(PAGE_W, PAGE_H);
  const context = canvas.getContext("2d")!;
  const paper = engine.addMaterial({
    baseColor: [0.6, 0.5, 0.36],
    roughness: 0.85,
    picture,
    emissive: [1.15, 0.86, 0.5],
  });
  const folds = engine.addMaterial({
    baseColor: [0.8, 0.68, 0.5],
    roughness: 0.85,
    emissive: [1.25, 0.72, 0.28],
  });
  const add = (mesh: MeshData, material: typeof paper, slot: number): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material,
      transforms: slots.transforms,
      instances: new Uint32Array([slot]),
    });
  };
  add(body(), folds, 0);
  add(wing(-1, 0.1, ELBOW, false), paper, 1);
  add(wing(1, 0.1, ELBOW, false), paper, 2);
  add(wing(-1, ELBOW, TIP, true), paper, 3);
  add(wing(1, ELBOW, TIP, true), paper, 4);
  let written: string | null = null;
  const light = {
    kind: LightKind.point,
    position: [0, 0, 0] as [number, number, number],
    direction: [0, -1, 0] as const,
    color: [7, 4.4, 2] as const,
    range: 11,
    noAir: true,
  };
  const { matrices } = slots;
  const base = new Float32Array(16);
  const wings = { up: 0, bend: 0 };
  /** base * (move to x, y; turn about z by `angle`), into slot `s`. */
  const hinge = (from: Float32Array, s: number, x: number, y: number, angle: number): void => {
    const [c, n] = [Math.cos(angle), Math.sin(angle)];
    for (let r = 0; r < 3; r++) {
      const [a, b] = [from[r]!, from[4 + r]!];
      part[r] = a * c + b * n;
      part[4 + r] = b * c - a * n;
      part[8 + r] = from[8 + r]!;
      part[12 + r] = from[12 + r]! + a * x + b * y;
    }
    part[15] = 1;
    matrices.set(part, s * 16);
  };
  const bird: Bird = {
    write(text) {
      if (text === written) return;
      written = text;
      page(context, text);
      picture.update(canvas);
    },
    update(floats, dt) {
      const [yaw, pitch, bank] = [floats[Fly.yaw]!, floats[Fly.pitch]!, -floats[Fly.bank]!];
      const [sy, cy] = [Math.sin(yaw), Math.cos(yaw)];
      const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)];
      const [sb, cb] = [Math.sin(bank), Math.cos(bank)];
      // Yaw, then pitch, then bank; -z is ahead.
      base[0] = cy * cb + sy * sp * sb;
      base[1] = cp * sb;
      base[2] = -sy * cb + cy * sp * sb;
      base[4] = -cy * sb + sy * sp * cb;
      base[5] = cp * cb;
      base[6] = sy * sb + cy * sp * cb;
      base[8] = sy * cp;
      base[9] = -sp;
      base[10] = cy * cp;
      base[12] = floats[0]!;
      base[13] = floats[1]!;
      base[14] = floats[2]!;
      base[15] = 1;
      matrices.set(base, 0);
      const beat = floats[Fly.beat]!;
      const phase = floats[Fly.flap]!;
      const fast = Math.min(1, Math.max(0, (floats[Fly.speed]! - 17) / 12)) * (1 - beat);
      // Gliding: a shallow V that trembles; fast: drawn in.
      const up = 0.2 - 0.12 * fast + 0.02 * Math.sin(phase * 2.3) + beat * 0.62 * Math.sin(phase);
      const bend = -0.1 - 0.35 * fast + beat * 0.5 * Math.sin(phase - 1.1);
      const follow = Math.min(1, dt * 22);
      wings.up += (up - wings.up) * follow;
      wings.bend += (bend - wings.bend) * follow;
      const inner = ELBOW - 0.1;
      for (const s of [-1, 1] as const) {
        const i = s < 0 ? 1 : 2;
        hinge(base, i, s * 0.1, 0.12, s * wings.up);
        hinge(matrices.subarray(i * 16, i * 16 + 16), i + 2, s * inner, 0, s * wings.bend);
      }
      slots.transforms.write(matrices);
      light.position[0] = floats[0]!;
      light.position[1] = floats[1]! - 0.7;
      light.position[2] = floats[2]!;
      addLight(engine.lights, light);
    },
  };
  bird.write("");
  return bird;
}
