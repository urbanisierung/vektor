/** LED boards around the pitch: cabinets of a metre in a row, and one strip of picture that all of them show. */
import {
  addLight,
  type Engine,
  isLean,
  LIGHT_FLOATS,
  LightKind,
  type MeshData,
  type Picture,
} from "@vektor/engine";
import { Now, Phase } from "@vektor/football-wasm";
import { Shape, type V3 } from "@vektor/shell/shape";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { BRANDS, type Brand, type Ctx, fit, font } from "./brands";
import type { Ground } from "./ground";
import { line, paint, type Piece, type Stuff } from "./kit";

/** Puts one piece into the scene, with a picture if it shows one. */
export function addPiece(engine: Engine, piece: Piece, picture?: Picture): void {
  const { surface, repeat: _, ...stuff }: Stuff = piece.stuff;
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  engine.addBatch({
    mesh: engine.addMesh({ vertices: piece.vertices, indices: piece.indices }),
    material: engine.addMaterial({
      ...stuff,
      layer: surface ? SURFACES[surface]! : -1,
      ...(picture && { picture }),
    }),
    transforms,
    instances: new Uint32Array([0]),
    ...(piece.castsShadow !== undefined && { castsShadow: piece.castsShadow }),
  });
}

/** Seconds a brand has the boards, and of them the last ones change to the next. */
export const CYCLE = 8;
export const MOVE = 1.4;
export const CHANGES = ["slide", "wipe", "roll", "fade"] as const;
export interface BoardState {
  /** Brand shown, the one that comes, and 0..1 of the change. */
  now: number;
  next: number;
  progress: number;
  change: (typeof CHANGES)[number];
}

export function boardState(time: number, calm: boolean, out: BoardState): BoardState {
  const n = Math.floor(time / CYCLE);
  const into = time - n * CYCLE - (CYCLE - MOVE);
  out.now = n % BRANDS.length;
  out.next = (n + 1) % BRANDS.length;
  out.progress = into > 0 ? into / MOVE : 0;
  out.change = calm ? "fade" : CHANGES[n % 3]!;
  return out;
}

/** Cabinets are a metre wide; the far side leaves room for the tunnel, the officials and the benches. */
const WIDE = 1;
const GAPS: readonly (readonly [number, number])[] = [
  [-21, -10],
  [-3, 5],
  [10, 21],
];
interface Run {
  /** Left end as seen from the pitch, and the way to the right. */
  x: number;
  z: number;
  rx: number;
  rz: number;
  length: number;
  /** Metres that one repeat of the picture covers. */
  repeat: number;
  side: "far" | "end" | "near";
}
const RUNS: readonly Run[] = [
  { x: -50, z: -38.6, rx: 1, rz: 0, length: 100, repeat: 25, side: "far" },
  { x: 57, z: -36, rx: 0, rz: 1, length: 72, repeat: 24, side: "end" },
  { x: 50, z: 38.6, rx: -1, rz: 0, length: 100, repeat: 25, side: "near" },
  { x: -57, z: 36, rx: 0, rz: -1, length: 72, repeat: 24, side: "end" },
];
/** Behind the goal the boards stand farther out. */
const BULGE = 0.6;
const BEHIND_GOAL = 5;

const SHELL = paint([0.022, 0.024, 0.028], 0.45, 0.3);
const PAD = paint([0.012, 0.012, 0.014], 0.92);
const PANEL = paint([0.07, 0.075, 0.082], 0.55, 0.4);
const METAL = paint([0.42, 0.43, 0.45], 0.38, 0.85);
const CABLE = line([0.012, 0.012, 0.012]);

/** Cross sections: metres towards the pitch and up. The face leans back. */
const FOOT = 0.06;
const TOP = 0.925;
const BODY = [
  [0.045, FOOT],
  [-0.042, TOP],
  [-0.125, TOP],
  [-0.14, FOOT],
] as const;
const CAP = [
  [-0.03, TOP],
  [-0.048, 0.992],
  [-0.105, 0.992],
  [-0.128, TOP],
] as const;
const front = (y: number): number => 0.051 - ((y - FOOT) * 0.087) / (TOP - FOOT);
const back = (y: number): number => -0.14 + ((y - FOOT) * 0.015) / (TOP - FOOT);
const FACE = [0.095, 0.918] as const;

export function boardMeshes(): { pieces: Piece[]; face: MeshData } {
  const shapes = new Map<Stuff, Shape>();
  const of = (stuff: Stuff): Shape => {
    let shape = shapes.get(stuff);
    if (!shape) shapes.set(stuff, (shape = new Shape(undefined, null, stuff.lines)));
    return shape;
  };
  const face = new Shape();
  for (const run of RUNS) {
    const { x, z, rx, rz, length, repeat, side } = run;
    /** `u` along the run, `d` towards the pitch. */
    const at = (u: number, y: number, d: number): V3 => [
      x + rx * u - rz * d,
      y,
      z + rz * u + rx * d,
    ];
    const stretch = (
      profile: readonly (readonly [number, number])[],
      u: number,
      v: number,
      stuff: Stuff,
      off: number,
    ) => {
      const shape = of(stuff);
      const mid = profile.reduce((s, [d, y]) => [s[0]! + d / 4, s[1]! + y / 4], [0, 0]);
      profile.forEach(([d, y], i) => {
        const [e, w] = profile[(i + 1) % profile.length]!;
        const [od, oy] = [(d + e) / 2 - mid[0]!, (y + w) / 2 - mid[1]!];
        shape.facing(
          [at(u, y, d + off), at(v, y, d + off), at(v, w, e + off), at(u, w, e + off)],
          [-rz * od, oy, rx * od],
        );
      });
      const cap = (end: number, sign: number): void =>
        shape.facing(
          profile.map(([d, y]) => at(end, y, d + off)),
          [rx * sign, 0, rz * sign],
        );
      cap(u, -1);
      cap(v, 1);
    };
    // Cabinets in one unbroken stretch share their shell.
    let from = -1;
    let offset = 0;
    for (let k = 0; k <= length / WIDE; k++) {
      const u = k * WIDE;
      const [px, pz] = [x + rx * (u + WIDE / 2), z + rz * (u + WIDE / 2)];
      const gone =
        k === length / WIDE || (side === "far" && GAPS.some(([a, b]) => px > a && px < b));
      const off = side === "end" && Math.abs(pz) < BEHIND_GOAL ? -BULGE : 0;
      if (from >= 0 && (gone || off !== offset)) {
        stretch(BODY, from, u, SHELL, offset);
        stretch(CAP, from, u, PAD, offset);
        from = -1;
      }
      if (gone) continue;
      if (from < 0) [from, offset] = [u, off];
      const [a, b] = [u + 0.004, u + WIDE - 0.004];
      const s = (k % Math.round(repeat / WIDE)) * (WIDE / repeat);
      const [p, q] = [s + 0.004 / repeat, s + (WIDE - 0.004) / repeat];
      const [low, high] = FACE;
      const proud = 0.006 + off;
      face.face(
        [
          at(a, low, front(low) + proud),
          at(b, low, front(low) + proud),
          at(b, high, front(high) + proud),
          at(a, high, front(high) + proud),
        ],
        [
          [p, 1],
          [q, 1],
          [q, 0],
          [p, 0],
        ],
      );
      const middle = u + WIDE / 2;
      if (side === "near") {
        // Seen from behind: a lid, a handle, the foot with its brace and the cable to the neighbour.
        of(PANEL).facing(
          [
            at(a + 0.07, 0.17, back(0.17) - 0.005 + off),
            at(b - 0.07, 0.17, back(0.17) - 0.005 + off),
            at(b - 0.07, 0.8, back(0.8) - 0.005 + off),
            at(a + 0.07, 0.8, back(0.8) - 0.005 + off),
          ],
          [rz, 0, -rx],
        );
        of(METAL).bar(
          at(u + 0.3, 0.68, back(0.68) - 0.025 + off),
          at(u + 0.7, 0.68, back(0.68) - 0.025 + off),
          0.045,
          0.035,
        );
        of(METAL).bar(at(middle, 0.025, -0.06), at(middle, 0.025, -0.52), 0.07, 0.045, true);
        of(METAL).bar(at(middle, 0.04, -0.48), at(middle, 0.55, back(0.55)), 0.025);
        if (k % 2 === 0)
          of(CABLE).line(
            [
              at(middle + 0.12, 0.34, back(0.34) - 0.01),
              at(middle + 0.5, 0.13, -0.24),
              at(middle + 0.95, 0.34, back(0.34) - 0.01),
            ],
            0.011,
          );
      } else if (k % 2 === 0)
        of(METAL).bar(
          at(middle, 0.025, 0.12 + off),
          at(middle, 0.025, -0.45 + off),
          0.07,
          0.05,
          true,
        );
    }
  }
  const pieces = [...shapes].map(([stuff, shape]): Piece => ({ stuff, ...shape.build() }));
  return { pieces, face: face.build() };
}

export interface Panels {
  width: number;
  height: number;
}
/** One brand across the strip, shifted: two panels of it side by side. */
function show(
  ctx: Ctx,
  { width, height }: Panels,
  brand: Brand,
  time: number,
  x: number,
  y: number,
) {
  const half = width / 2;
  brand.draw(ctx, x, y, half, height, time);
  brand.draw(ctx, x + half, y, half, height, time);
}

/** The strip between two brands, or standing on one. */
export function drawBrands(ctx: Ctx, size: Panels, state: BoardState, time: number): void {
  const { width: w, height: h } = size;
  const [from, to] = [BRANDS[state.now]!, BRANDS[state.next]!];
  const t = state.progress;
  if (t <= 0) return show(ctx, size, from, time, 0, 0);
  const eased = t * t * (3 - 2 * t);
  if (state.change === "slide") {
    const by = Math.round(eased * (w / 2));
    show(ctx, size, from, time, -by, 0);
    // A third panel, so that nothing is left bare.
    from.draw(ctx, w - by, 0, w / 2, h, time);
    ctx.save();
    ctx.beginPath();
    ctx.rect(w - by * 2, 0, by * 2, h);
    ctx.clip();
    show(ctx, size, to, time, w / 2 - by, 0);
    to.draw(ctx, -by - w / 2, 0, w / 2, h, time);
    ctx.restore();
  } else if (state.change === "roll") {
    const by = Math.round(eased * h);
    show(ctx, size, from, time, 0, -by);
    show(ctx, size, to, time, 0, h - by);
  } else if (state.change === "wipe") {
    show(ctx, size, from, time, 0, 0);
    const edge = eased * (w / 2 + h);
    ctx.save();
    ctx.beginPath();
    for (const x of [0, w / 2]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.min(edge, w / 2), 0);
      ctx.lineTo(x + Math.min(Math.max(0, edge - h), w / 2), h);
      ctx.lineTo(x, h);
      ctx.closePath();
    }
    ctx.clip();
    show(ctx, size, to, time, 0, 0);
    ctx.restore();
  } else {
    show(ctx, size, from, time, 0, 0);
    ctx.globalAlpha = eased;
    show(ctx, size, to, time, 0, 0);
    ctx.globalAlpha = 1;
  }
}

/** The scorer's colours run along the boards. */
export function drawGoal(
  ctx: Ctx,
  { width: w, height: h }: Panels,
  [shirt, second]: readonly [string, string],
  since: number,
  calm: boolean,
): void {
  const run = calm ? 0 : since;
  ctx.fillStyle = shirt;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = second;
  const stripe = w / 32;
  const shift = (run * w * 0.11) % (stripe * 2);
  for (let x = -stripe * 3 + shift; x < w + h; x += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripe * 0.7, 0);
    ctx.lineTo(x + stripe * 0.7 - h, h);
    ctx.lineTo(x - h, h);
    ctx.fill();
  }
  const word = w / 4;
  const at = (run * w * 0.16) % word;
  ctx.font = font(h * 0.95, 900, "italic");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = h * 0.14;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#101216";
  ctx.fillStyle = "#ffffff";
  for (let i = -1; i <= 4; i++) {
    const x = i * word + at;
    ctx.strokeText("GOAL", x, h * 0.55);
    fit(ctx, "GOAL", x, h * 0.55, word);
  }
}

/** Metres of board that share a light, and how far it reaches over the grass. */
const STRETCH = 12;
const REACH = 7;
/** From dusk on the boards colour the grass before them. Returns what gives them another colour, 0..1 each. */
function shine({ lights }: Engine, power: number): (r: number, g: number, b: number) => void {
  const first = lights.count;
  for (const { x, z, rx, rz, length } of RUNS)
    for (let u = STRETCH / 2; u < length; u += STRETCH)
      addLight(lights, {
        kind: LightKind.tube,
        position: [x + rx * u - rz * 0.35, 0.55, z + rz * u + rx * 0.35],
        direction: [rx, 0, rz],
        color: [0, 0, 0],
        range: REACH,
        halfLength: STRETCH / 2,
        noAir: true,
      });
  const { count } = lights;
  return (r, g, b) => {
    for (let i = first; i < count; i++) {
      const at = i * LIGHT_FLOATS + 4;
      lights.data[at] = r * r * power;
      lights.data[at + 1] = g * g * power;
      lights.data[at + 2] = b * b * power;
    }
  };
}

export function createBoards({ engine, fixture, seen, view }: Stage, _ground: Ground): Part {
  const lean = isLean(engine.context.quality.tier);
  // With the engine's gutter, no wider than a page of pictures.
  const size = lean ? { width: 1024, height: 32 } : { width: 2040, height: 64 };
  const hz = lean ? 12 : 25;
  const picture = engine.createPicture(size.width, size.height);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d")!;
  // The dark between the diodes: every other line of texels, which melts to an even shade from afar.
  const grid = new OffscreenCanvas(size.width, size.height);
  const pen = grid.getContext("2d")!;
  pen.fillStyle = "#00000050";
  for (let x = 1; x < size.width; x += 2) pen.fillRect(x, 0, 1, size.height);
  for (let y = 1; y < size.height; y += 2) pen.fillRect(0, y, size.width, 1);

  const { pieces, face } = boardMeshes();
  for (const piece of pieces) addPiece(engine, piece);
  // Bright enough against the noon sun, mild under the floodlights.
  const glow = fixture.hour >= 19.5 ? 1 : 1.35;
  addPiece(
    engine,
    {
      stuff: { baseColor: [0.012, 0.012, 0.015], roughness: 0.3, emissive: [glow, glow, glow] },
      castsShadow: false,
      ...face,
    },
    picture,
  );

  const dusk = fixture.hour >= 18;
  const tint = dusk && !lean ? shine(engine, 3) : null;
  const drop = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
  drop.imageSmoothingQuality = "high";
  let lit = Number.NaN;

  const colours = fixture.kits.map((kit) => [kit.shirt, kit.second] as const);
  const state: BoardState = { now: 0, next: 1, progress: 0, change: "slide" };
  let shown = Number.NaN;
  return {
    update(_, time) {
      const goal = seen.words[Now.phase] === Phase.goal;
      let key: number;
      let since = 0;
      if (goal) {
        since = seen.words[Now.since]! / 60;
        key = -2 * Math.floor(since * hz) - 1000;
      } else {
        boardState(time, view.calm, state);
        // Standing still it has one key, on the move a new one every frame of its own.
        key = state.progress > 0 ? Math.floor(time * hz) * 2 : -2 * state.now - 1;
      }
      if (key === shown) return;
      shown = key;
      if (goal) drawGoal(ctx, size, colours[1 - seen.words[Now.taking]!]!, since, view.calm);
      else drawBrands(ctx, size, state, time);
      // Once for every brand and every goal: reading back is slow.
      const whose = goal ? -1 : state.progress > 0.5 ? state.next : state.now;
      if (tint && whose !== lit) {
        lit = whose;
        drop.drawImage(canvas, 0, 0, 1, 1);
        const [r = 0, g = 0, b = 0] = drop.getImageData(0, 0, 1, 1).data;
        tint(r / 255, g / 255, b / 255);
      }
      ctx.drawImage(grid, 0, 0);
      picture.update(canvas);
    },
  };
}
