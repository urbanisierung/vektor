/** The railway on screen: pieces of beech with two grooves, bent along the edges, and coloured blocks under what is raised. */
import type { MeshData, Transforms } from "@vektor/engine";
import type { Laid } from "../core/line";
import { type Edge, locate, type Network, type Node, type Place, place } from "../core/network";
import { groundAt } from "../core/room";
import { type Kit, Model } from "../look/kit";
import { repeatOf } from "../look/materials";

/** Height of the wood, and where the wheels run. */
export const THICK = 0.17;
export const GROOVE = 0.24;
export const RAIL = 0.115;
/** A piece is `SLICES` straight slices, so it can lie in any curve. `KINDS`: pieces with different grain. */
const SLICES = 8;
const KINDS = 3;
const LONG = 2;
const PIECES = 420;
const DRAWN = 150;
const BLOCKS = 640;
/** Seconds between two clicks, and of one fall. */
const NEXT = 0.055;
const FALL = 0.16;

const W = 0.36;
const [T, G, H] = [THICK, GROOVE, 0.058];
/** Across the piece from left to right over the top, then back below. */
const PROFILE: readonly (readonly [number, number])[] = [
  [-W, 0],
  [-W, T - 0.035],
  [-W + 0.03, T],
  [-G - H, T],
  [-G - H + 0.012, RAIL],
  [-G + H - 0.012, RAIL],
  [-G + H, T],
  [G - H, T],
  [G - H + 0.012, RAIL],
  [G + H - 0.012, RAIL],
  [G + H, T],
  [W - 0.03, T],
  [W, T - 0.035],
  [W, 0],
  [-W, 0],
];

const point = ([x, y]: readonly [number, number], inset: number): [number, number] => [
  x * (1 - inset / W),
  y > 0 ? y - inset : inset,
];

/** One slice, a unit long, centred. The first and the last one of a piece have rounded ends. */
function slice(kind: number, k: number): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const over = 0.05;
  const rows: [number, number][] = [
    [-0.5 - over, 0],
    [0.5 + over, 0],
  ];
  if (k === 0) rows.splice(0, 1, [-0.475, 0.02], [-0.4, 0]);
  if (k === SLICES - 1) rows.splice(-1, 1, [0.4, 0], [0.475, 0.02]);
  const repeat = repeatOf("beech");
  const scale = LONG / SLICES / repeat;
  let across = kind * 1.37;
  for (let i = 1; i < PROFILE.length; i++) {
    const [a, b] = [PROFILE[i - 1]!, PROFILE[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as const;
    const first = vertices.length / 8;
    for (const [z, inset] of rows)
      for (const [p, v] of [
        [a, across],
        [b, across + l],
      ] as const) {
        const [x, y] = point(p, inset);
        vertices.push(x, y, z, n[0], n[1], 0, (k + z + kind * 5.3) * scale, v / repeat);
      }
    for (let r = 0; r + 1 < rows.length; r++) {
      const o = first + r * 2;
      indices.push(o, o + 2, o + 3, o, o + 3, o + 1);
    }
    across += l;
  }
  // The ends, sawn across.
  for (const [end, row] of [
    [-1, k === 0 ? rows[0]! : null],
    [1, k === SLICES - 1 ? rows.at(-1)! : null],
  ] as const) {
    if (!row) continue;
    const quads = [
      [0, 1, 2, 3],
      [3, 4, 5, 6],
      [6, 7],
      [7, 8, 9, 10],
      [10, 11, 12, 13],
    ];
    const at = (p: readonly [number, number]): number => {
      const [x, y] = point(p, row[1]);
      vertices.push(x, y, row[0], 0, 0, end, x / repeat, y / repeat);
      return vertices.length / 8 - 1;
    };
    for (const q of quads) {
      const top = q.map((i) => at(PROFILE[i]!));
      const base = q.map((i) => at([PROFILE[i]![0], 0]));
      for (let i = 1; i < q.length; i++) {
        const f = [base[i - 1]!, base[i]!, top[i]!, base[i - 1]!, top[i]!, top[i - 1]!];
        indices.push(...(end > 0 ? f : f.toReversed()));
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

interface Piece {
  slot: number;
  /** Seconds until it falls; below -FALL it lies. */
  wait: number;
  edge: Edge;
  from: number;
  to: number;
  lift: number;
}

export interface TrackView {
  /** After every change of the network. */
  lay(edges: readonly Edge[], fresh: boolean): void;
  /** `laid` for each finger that draws. */
  draw(all: Iterable<Laid | null>): void;
  /** Calls `click` for every piece that comes to lie. Does not allocate while nothing falls. */
  update(dt: number, click: (x: number, y: number, z: number, i: number) => void): void;
}

export function createTrack(kit: Kit, net: Network): TrackView {
  const { engine, m } = kit;
  const total = PIECES + DRAWN;
  const own = engine.createTransforms(total * SLICES);
  const data = new Float32Array(total * SLICES * 16);
  for (let kind = 0; kind < KINDS; kind++)
    for (let k = 0; k < SLICES; k++) {
      const instances: number[] = [];
      for (let p = kind; p < total; p += KINDS) instances.push(p * SLICES + k);
      engine.addBatch({
        mesh: engine.addMesh(slice(kind, k)),
        material: m.track,
        transforms: own,
        instances: Uint32Array.from(instances),
      });
    }
  const free = Array.from({ length: PIECES }, (_, i) => PIECES - 1 - i);
  const pieces: Piece[] = [];
  const spot: Place = place();

  const write = (
    piece: { slot: number; from: number; to: number; lift: number },
    edge: Edge,
  ): void => {
    const step = (piece.to - piece.from) / SLICES;
    // Newer pieces lie a hair higher: two tops at the same height would flicker.
    const y = piece.lift + (piece.slot % 7) * 0.0012;
    for (let k = 0; k < SLICES; k++) {
      locate(edge, piece.from + (k + 0.5) * step, spot);
      const o = (piece.slot * SLICES + k) * 16;
      const [x, h, z] = spot.way as unknown as [number, number, number];
      const flat = Math.hypot(x, z) || 1;
      const [rx, rz] = [z / flat, -x / flat];
      data[o] = rx;
      data[o + 1] = 0;
      data[o + 2] = rz;
      data[o + 4] = (-h * x) / flat;
      data[o + 5] = flat;
      data[o + 6] = (-h * z) / flat;
      data[o + 8] = x * step;
      data[o + 9] = h * step;
      data[o + 10] = z * step;
      data[o + 12] = spot.pos[0]!;
      data[o + 13] = spot.pos[1]! + y;
      data[o + 14] = spot.pos[2]!;
      data[o + 15] = 1;
    }
  };
  const wipe = (slot: number): void => {
    data.fill(0, slot * SLICES * 16, (slot + 1) * SLICES * 16);
  };

  const blocks = createBlocks(kit, net);
  const arrows = createArrows(kit, net);
  let dirty = true;
  let drawn = 0;
  let falling = false;
  const known = new Set<Edge>();
  return {
    lay(edges, fresh) {
      for (let i = pieces.length - 1; i >= 0; i--) {
        const { edge, slot } = pieces[i]!;
        if (net.edges.includes(edge)) continue;
        known.delete(edge);
        wipe(slot);
        free.push(slot);
        pieces.splice(i, 1);
      }
      let n = 0;
      for (const edge of net.edges) {
        if (known.has(edge)) continue;
        known.add(edge);
        const count = Math.max(1, Math.round(edge.length / LONG));
        const falls = fresh && edges.includes(edge);
        for (let i = 0; i < count; i++) {
          const slot = free.pop();
          if (slot === undefined) break;
          const piece: Piece = {
            slot,
            edge,
            from: (edge.length * i) / count,
            to: (edge.length * (i + 1)) / count,
            wait: falls ? n++ * NEXT : -FALL,
            lift: falls ? 0.35 : 0,
          };
          falling ||= falls;
          pieces.push(piece);
          write(piece, edge);
        }
      }
      blocks.build();
      arrows.build();
      dirty = true;
    },
    draw(all) {
      let n = 0;
      for (const laid of all) {
        if (!laid) continue;
        const edge = asEdge(laid);
        const count = Math.max(1, Math.round(edge.length / LONG));
        for (let i = 0; i < count && n < DRAWN; i++, n++)
          write(
            {
              slot: PIECES + n,
              from: (edge.length * i) / count,
              to: (edge.length * (i + 1)) / count,
              lift: 0.35,
            },
            edge,
          );
      }
      for (let i = n; i < drawn; i++) wipe(PIECES + i);
      if (n > 0 || drawn > 0) dirty = true;
      drawn = n;
    },
    update(dt, click) {
      arrows.update();
      if (falling) {
        falling = false;
        for (const [i, piece] of pieces.entries()) {
          if (piece.wait <= -FALL) continue;
          piece.wait -= dt;
          if (piece.wait > 0) {
            falling = true;
            continue;
          }
          const t = Math.min(1, -piece.wait / FALL);
          piece.lift = 0.35 * (1 - t * t);
          if (t >= 1) {
            piece.wait = -FALL;
            locate(piece.edge, (piece.from + piece.to) / 2, spot);
            click(spot.pos[0]!, spot.pos[1]!, spot.pos[2]!, i);
          } else falling = true;
          write(piece, piece.edge);
        }
        dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      own.write(data);
    },
  };
}

/** A line that only lies in the air yet, as an edge. */
function asEdge({ points }: Laid): Edge {
  const along = new Float32Array(points.length / 3);
  for (let i = 1; i < along.length; i++) {
    const k = i * 3;
    along[i] =
      along[i - 1]! +
      Math.hypot(
        points[k]! - points[k - 3]!,
        points[k + 1]! - points[k - 2]!,
        points[k + 2]! - points[k - 1]!,
      );
  }
  const node: Node = { id: 0, at: [0, 0, 0], links: [], turn: 0 };
  return { id: 0, a: node, b: node, points, along, length: along.at(-1)! };
}

/** Building blocks, stacked under bridges and ramps. */
function createBlocks(kit: Kit, net: Network): { build(): void } {
  const { engine, m } = kit;
  const own: Transforms = engine.createTransforms(BLOCKS);
  const data = new Float32Array(BLOCKS * 16);
  const colours = [m.blue, m.yellow, m.birch, m.red, m.green];
  for (const [i, material] of colours.entries()) {
    const model = new Model();
    model.round(material).box([0, 0.5, 0], [0.31, 0.495, 0.26], 0.045);
    for (const [, mesh] of model.meshes())
      engine.addBatch({
        mesh: engine.addMesh(mesh),
        material,
        transforms: own,
        instances: Uint32Array.from({ length: Math.ceil((BLOCKS - i) / 5) }, (_, k) => k * 5 + i),
      });
  }
  const spot: Place = place();
  /** Whether a train passes here below `y`. */
  const passes = (x: number, y: number, z: number): boolean => {
    for (const { points: p } of net.edges)
      for (let k = 0; k < p.length; k += 3)
        if (
          Math.abs(p[k]! - x) < 0.85 &&
          Math.abs(p[k + 2]! - z) < 0.85 &&
          p[k + 1]! < y - 1 &&
          Math.hypot(p[k]! - x, p[k + 2]! - z) < 0.85
        )
          return true;
    return false;
  };
  return {
    build() {
      data.fill(0);
      let n = 0;
      let stack = 0;
      for (const edge of net.edges) {
        const count = Math.max(1, Math.round(edge.length / LONG));
        for (let i = 0; i <= count; i++) {
          // Half a piece from an end the neighbour has none.
          const s = Math.min(edge.length - 0.2, Math.max(0.2, (edge.length * i) / count));
          locate(edge, s, spot);
          const [x, y, z] = spot.pos as unknown as [number, number, number];
          const ground = groundAt(x, z, y - 0.1, -0.1);
          const h = y - ground;
          if (h < 0.2 || passes(x, y, z)) continue;
          const high = Math.max(1, Math.round(h / 0.85));
          const [wx, , wz] = spot.way as unknown as [number, number, number];
          const l = Math.hypot(wx, wz) || 1;
          stack++;
          for (let b = 0; b < high && n < BLOCKS; b++) {
            const slot = n;
            const turn = high > 1 && b < high - 1 ? 0.05 * Math.sin(stack * 7 + b * 3) : 0;
            const [c, d] = [Math.cos(turn), Math.sin(turn)];
            const [ax, az] = [(wx / l) * c + (wz / l) * d, (wz / l) * c - (wx / l) * d];
            const o = slot * 16;
            data[o] = az;
            data[o + 2] = -ax;
            data[o + 5] = h / high;
            data[o + 8] = ax;
            data[o + 10] = az;
            data[o + 12] = x;
            data[o + 13] = ground + (b * h) / high;
            data[o + 14] = z;
            data[o + 15] = 1;
            n++;
          }
        }
      }
      own.write(data);
    },
  };
}

/** A little arrow at each switch shows where the next train goes. */
const ARROWS = 14;
function createArrows(kit: Kit, net: Network): { build(): void; update(): void } {
  const model = new Model();
  model.round(kit.m.red).prism(
    [
      [-0.05, -0.2],
      [0.05, -0.2],
      [0.05, 0.04],
      [0.13, 0.04],
      [0, 0.22],
      [-0.13, 0.04],
      [-0.05, 0.04],
    ],
    [0, 0, 0],
    [1, 0, 0],
    [0, 0, 1],
    0.018,
  );
  const first = kit.mover(model, ARROWS, false);
  const switches: { node: Node; ways: { edge: Edge; end: 0 | 1 }[] }[] = [];
  const spot: Place = place();
  return {
    build() {
      switches.length = 0;
      for (const node of net.nodes) {
        const link = node.links.find((l) => net.onward(node, l).length > 1);
        if (link && switches.length < ARROWS) switches.push({ node, ways: net.onward(node, link) });
      }
    },
    update() {
      for (let i = 0; i < ARROWS; i++) {
        const s = switches[i];
        if (!s) {
          kit.hide(first + i);
          continue;
        }
        const { edge, end } = s.ways[s.node.turn % s.ways.length]!;
        const d = Math.min(1.5, edge.length / 2);
        locate(edge, end === 0 ? d : edge.length - d, spot, end === 1);
        kit.put(
          first + i,
          spot.pos[0]!,
          spot.pos[1]! + THICK + 0.022,
          spot.pos[2]!,
          Math.atan2(spot.way[0]!, spot.way[2]!),
          -Math.asin(spot.way[1]!),
        );
      }
    },
  };
}
