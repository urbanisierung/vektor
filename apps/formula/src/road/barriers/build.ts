/** Everything beside the road as meshes and where their copies stand. No engine: tests look at this. */
import type { MeshData } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import { type Curve, edge, type Spot, wallCurve, wrap } from "./curve";
import { Mesh, type Point } from "./mesh";
import type { BarrierPlaces, BarrierSide, Span } from "./places";
import * as shape from "./shapes";

export type Look =
  | "steel"
  | "steelDull"
  | "bolt"
  | "concrete"
  | "limewash"
  | "hole"
  | "rubber"
  | "tyre"
  | "petrol"
  | "sand"
  | "gate"
  | "cable"
  | "wire"
  | "white"
  | "black";

export interface Piece {
  look: Look;
  /** For reports and tests. */
  kind: string;
  mesh: MeshData;
  /** Column-major, one per copy; null: once, where its vertices are. Pieces that share a list share the copies. */
  matrices: Float32Array<ArrayBuffer> | null;
  near: number;
  far: number;
  shadow: boolean;
}

/** Metres: a panel of rail, a bay of the fence, a block of concrete. */
const PANEL = 4;
/** The belt ends this far before the ends of its tyres. */
const BARE = 2;
const GAP = 1.6;
const OVERLAP = 1.5;
/** Over which the back barrier steps behind the tyres. */
const STEP_BACK = 0.7;
const TYRE_ROW = 0.62;
/** Top of the conveyor belt. */
const BELT = 0.87;

const inside = (s: number, span: Span, length: number): boolean =>
  wrap(s - span.from, length) < wrap(span.to - span.from, length);
const end = (span: Span, length: number): number =>
  span.to > span.from ? span.to : span.to + length;

/** A belt that hangs from bolts is not quite flat. */
const wave = (s: number): number => 0.008 + 0.005 * Math.sin(s * 3.9) + 0.003 * Math.sin(s * 11.3);

/** A profile of (z, y) along a line of rows. */
function sweep(
  mesh: Mesh,
  line: readonly Spot[],
  profile: readonly (readonly [number, number])[],
  lift = 0,
): void {
  const at = ({ p, n }: Spot, [z, y]: readonly [number, number]): Point => [
    p[0] + n[0] * z,
    p[1] + lift + y,
    p[2] + n[2] * z,
  ];
  for (let i = 1; i < line.length; i++)
    for (let k = 1; k < profile.length; k++) {
      const [a, b, p, q] = [line[i - 1]!, line[i]!, profile[k - 1]!, profile[k]!];
      mesh.face(at(b, p), at(a, p), at(a, q), at(b, q));
    }
}

export function buildBarriers(road: Road, places: BarrierPlaces, lean: boolean): Piece[] {
  const { length } = road;
  const chunk = length / Math.ceil(length / 550);
  /** Meshes in place, one per look and stretch of road. */
  const fixed = new Map<string, { look: Look; kind: string; mesh: Mesh }>();
  const still = (look: Look, kind: string, s: number): Mesh => {
    const key = `${look} ${kind} ${Math.floor(wrap(s, length) / chunk)}`;
    let entry = fixed.get(key);
    if (!entry) fixed.set(key, (entry = { look, kind, mesh: new Mesh() }));
    return entry.mesh;
  };
  /** Copies by name. */
  const copies = new Map<string, number[]>();
  const put = (name: string, p: Point, x: Point, z: Point): void => {
    let list = copies.get(name);
    if (!list) copies.set(name, (list = []));
    list.push(x[0], x[1], x[2], 0, 0, 1, 0, 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1);
  };
  /** A copy in the frame of the barrier: x along it. */
  const stand = (name: string, { p, n }: Spot, turn = 0): void => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const x: Point = [n[2], 0, -n[0]];
    put(
      name,
      p,
      [x[0] * c + n[0] * s, 0, x[2] * c + n[2] * s],
      [n[0] * c - x[0] * s, 0, n[2] * c - x[2] * s],
    );
  };

  const stray = lean ? 0.03 : 0.01;
  for (const right of [false, true]) {
    const side: BarrierSide = right ? places.right : places.left;
    const curve: Curve = wallCurve(road, right);
    /** How far the back barrier stands behind the line. */
    const back = (s: number): number => {
      let off = 0;
      for (const zone of side.tyres) {
        if (!inside(s, zone, length)) continue;
        const into = Math.min(wrap(s - zone.from, length), wrap(zone.to - s, length));
        off = Math.max(off, (zone.rows * TYRE_ROW + 0.05) * Math.min(1, into / STEP_BACK));
      }
      return off;
    };

    /** Rows of the line from a to b (a < b) as few as stay within `stray` metres, in the order of x. */
    const rows = (a: number, b: number, off: (s: number) => number): Spot[] => {
      const knots = [a, b];
      for (const zone of side.tyres)
        for (const k of [zone.from, zone.from + STEP_BACK, zone.to - STEP_BACK, zone.to]) {
          const s = a + wrap(k - a, length);
          if (s < b) knots.push(s);
        }
      for (let s = a + 0.5; s < b - 0.05; s += 0.5) knots.push(s);
      knots.sort((p, q) => p - q);
      const all = knots.map((s) => curve.at(s, off(s)));
      // Where the line comes to a point, rows would lie on each other.
      const spots = [all[0]!];
      for (const spot of all.slice(1, -1)) {
        const last = spots[spots.length - 1]!.p;
        if (Math.hypot(spot.p[0] - last[0], spot.p[2] - last[2]) > 0.12) spots.push(spot);
      }
      spots.push(all[all.length - 1]!);
      const kept = [spots[0]!];
      let from = 0;
      const strays = (to: number): boolean => {
        const [p, q] = [spots[from]!.p, spots[to]!.p];
        const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
        const square = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
        for (let i = from + 1; i < to; i++) {
          const r = spots[i]!.p;
          const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]] as const;
          const t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / square;
          if (Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) > stray) return true;
        }
        return false;
      };
      for (let i = 2; i < spots.length; i++)
        if (strays(i)) {
          from = i - 1;
          kept.push(spots[from]!);
        }
      kept.push(spots[spots.length - 1]!);
      return right ? kept : kept.toReversed();
    };

    /** A guard rail from a to b, `behind` metres further back than the back barrier, in panels with joints and posts. */
    const rail = (a: number, b: number, behind: number): void => {
      const off = (s: number): number => back(s) + behind;
      const [from, to] = [curve.arc(a), curve.arc(b)];
      const profile = shape.profile(lean);
      for (let at = from; at < to - 0.01;) {
        // On phones six panels in one: a sixth of the rows on the straights.
        const long = lean ? PANEL * 6 : PANEL;
        const panel = Math.floor(at / long + 1e-6);
        const next = Math.min(to, (panel + 1) * long);
        const [s, t] = [curve.along(at), curve.along(next)];
        // Panels of a rail are not of one batch of zinc.
        const look: Look =
          Math.imul(panel + (right ? 977 : 0), 2654435761) >>> 30 ? "steel" : "steelDull";
        const line = rows(s, t, off);
        for (const y of shape.RAILS) sweep(still(look, "rail", s), line, profile, y);
        if (at > from) stand("joint", curve.at(s, off(s)));
        at = next;
      }
      for (let at = from + 0.3; at < to - 0.2; at += lean ? 4 : 2) {
        const s = curve.along(at);
        stand("post", curve.at(s, off(s)));
      }
    };
    const noses = (a: number, b: number, behind: number): void => {
      const [first, last] = right ? [a, b] : [b, a];
      stand("noseLow", curve.at(first, back(first) + behind));
      stand("noseHigh", curve.at(last, back(last) + behind));
    };

    for (const span of side.base) {
      const [a, b] = [span.from, end(span, length)];
      if (span.kind === "none") continue;
      if (span.kind === "rail") {
        const gaps = side.openings
          .filter((o) => inside(o, span, length))
          .map((o) => a + wrap(o - a, length))
          .toSorted((p, q) => p - q);
        let from = a;
        for (const gap of gaps) {
          rail(from, gap, 0);
          // The ends at the gap, and the second piece behind it.
          stand(right ? "noseHigh" : "noseLow", curve.at(gap, back(gap)));
          stand(right ? "noseLow" : "noseHigh", curve.at(gap + GAP, back(gap + GAP)));
          rail(gap - OVERLAP, gap + GAP + OVERLAP, 1);
          noses(gap - OVERLAP, gap + GAP + OVERLAP, 1);
          stand("gate", curve.at(gap + GAP / 2, back(gap + GAP / 2)));
          from = gap + GAP;
        }
        rail(from, b, 0);
        continue;
      }
      if (span.kind === "fenced") rail(a, b, 0);
      const [from, to] = [curve.arc(a), curve.arc(b)];
      const count = Math.max(1, Math.round((to - from) / PANEL));
      /** A block from arc c to d, as two shorter ones where one would stray from the line. */
      const lay = (c: number, d: number): void => {
        const [s, t] = [curve.along(c), curve.along(d)];
        const [p, q] = [curve.at(s, back(s)).p, curve.at(t, back(t)).p];
        const middle = curve.along((c + d) / 2);
        const m = curve.at(middle, back(middle)).p;
        if (d - c > 1 && Math.hypot(m[0] - (p[0] + q[0]) / 2, m[2] - (p[2] + q[2]) / 2) > 0.012) {
          lay(c, (c + d) / 2);
          lay((c + d) / 2, d);
          return;
        }
        const [low, high] = right ? [p, q] : [q, p];
        const x: Point = [
          (high[0] - low[0]) / PANEL,
          (high[1] - low[1]) / PANEL,
          (high[2] - low[2]) / PANEL,
        ];
        const flat = Math.hypot(x[0], x[2]);
        const name =
          span.kind === "fenced"
            ? "netting"
            : side.white?.some((w) => inside(middle, w, length))
              ? "blockWhite"
              : "block";
        put(name, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], x, [
          -x[2] / flat,
          0,
          x[0] / flat,
        ]);
      };
      for (let i = 0; i < count; i++)
        lay(from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count);
    }

    for (const zone of side.tyres) {
      const [a, b] = [zone.from, end(zone, length)];
      const [from, to] = [curve.arc(a), curve.arc(b)];
      const [first, last] = [curve.arc(a + BARE), curve.arc(b - BARE)];
      for (let row = 0; row < zone.rows; row++) {
        if (lean && row > 0) continue;
        let i = 0;
        for (let at = from + 0.33 + (row % 2) * 0.32; at < to - 0.3; at += 0.65, i++) {
          const s = curve.along(at);
          const belted = at > first && at < last;
          const z = (belted ? 0.03 : 0) + shape.TYRE.radius + row * TYRE_ROW;
          // No two lie the same way round.
          const turn = ((Math.imul(i + row * 131, 40503) >>> 7) % 14) * ((Math.PI * 2) / 14);
          stand(belted || row > 0 ? "stack" : "stackOpen", curve.at(s, z), turn);
        }
      }
      const [s0, s1] = [a + BARE, b - BARE];
      const fine: Spot[] = [];
      const [c0, c1] = [curve.arc(s0), curve.arc(s1)];
      const count = Math.ceil((c1 - c0) / (lean ? 2.4 : 0.8));
      for (let i = 0; i <= count; i++) {
        const s = curve.along(c0 + ((c1 - c0) * i) / count);
        fine.push(curve.at(s, wave(s)));
      }
      const belt = right ? fine : fine.toReversed();
      // Lower than the stacks: their top tyres look over it.
      const strips: [Look, (readonly [number, number])[]][] = [
        [
          "rubber",
          [
            [0, 0.03],
            [0, 0.47],
          ],
        ],
        [
          "sand",
          [
            [0, 0.47],
            [0, 0.55],
          ],
        ],
        [
          "petrol",
          [
            [0, 0.55],
            [0, 0.74],
          ],
        ],
        [
          "rubber",
          [
            [0, 0.74],
            [0, BELT],
            [0.035, BELT + 0.012],
            [0.035, 0.03],
            [0, 0.03],
          ],
        ],
      ];
      // In stretches, so that what is out of sight can be left out.
      for (let i = 0; i < belt.length - 1; i += 40) {
        const part = belt.slice(i, i + 41);
        for (const [look, profile] of strips) sweep(still(look, "belt", s0), part, profile);
      }
      // The cut ends of the belt.
      for (const [spot, way] of [
        [belt[0]!, -1],
        [belt[belt.length - 1]!, 1],
      ] as const) {
        const { p, n } = spot;
        const at = (z: number, y: number): Point => [p[0] + n[0] * z, p[1] + y, p[2] + n[2] * z];
        const quad = [at(0.035, 0.03), at(0, 0.03), at(0, BELT), at(0.035, BELT + 0.012)];
        still("rubber", "belt", s0).face(...(way > 0 ? quad.toReversed() : quad));
      }
      if (lean) continue;
      for (let at = first + 0.15; at < last; at += 1) {
        const s = curve.along(at);
        stand("beltBolts", curve.at(s, wave(s)));
      }
    }
  }

  // Boards, facing who comes.
  for (const { s: braking, side } of places.braking) {
    const right = side === "right";
    for (const metres of places.boards) {
      const s = wrap(braking - metres, length);
      // A wall far off behind gravel would take the board out of sight.
      const d =
        Math.min(edge(road, s, right, "wall") - 1, edge(road, s, right, "width") + 12) *
        (right ? 1 : -1);
      const found = road.at([s, d, s + 1, d]);
      const p: Point = [found[0]!, found[1]!, found[2]!];
      const [fx, fz] = [found[8]! - found[0]!, found[10]! - found[2]!];
      const size = Math.hypot(fx, fz);
      const x: Point = [-fz / size, 0, fx / size];
      const z: Point = [-fx / size, 0, -fz / size];
      put("board", p, x, z);
      put(`board${metres}`, p, x, z);
    }
  }

  const pieces: Piece[] = [];
  for (const { look, kind, mesh } of fixed.values())
    pieces.push({
      look,
      kind,
      mesh: mesh.data(),
      matrices: null,
      near: 0,
      far: 0,
      shadow: true,
    });
  const matrices = new Map([...copies].map(([name, list]) => [name, new Float32Array(list)]));
  const copy = (name: string, look: Look, mesh: Mesh, far = 0, near = 0, shadow = true): void => {
    const list = matrices.get(name);
    if (list)
      pieces.push({ look, kind: name, mesh: mesh.data(), matrices: list, near, far, shadow });
  };
  if (lean) {
    copy("joint", "steelDull", shape.joint(true), 50, 0, false);
    copy("post", "steelDull", shape.post(false), 60);
    copy("stack", "tyre", shape.stack(0, false), 110, 0, false);
    copy("stackOpen", "tyre", shape.stack(1, true), 30);
    copy("stackOpen", "tyre", shape.stack(0, true), 110, 30, false);
  } else {
    copy("joint", "steel", shape.joint(false), 40, 0, false);
    copy("joint", "bolt", shape.jointBolts(), 30, 0, false);
    copy("post", "bolt", shape.postBolts(), 30, 0, false);
    copy("post", "steelDull", shape.post(true), 35);
    copy("post", "steelDull", shape.post(false), 75, 35, false);
    copy("stack", "tyre", shape.stack(2, false), 22);
    copy("stack", "tyre", shape.stack(1, false), 70, 22);
    copy("stack", "tyre", shape.stack(0, false), 220, 70, false);
    copy("stackOpen", "tyre", shape.stack(2, true), 22);
    copy("stackOpen", "tyre", shape.stack(1, true), 70, 22);
    copy("stackOpen", "tyre", shape.stack(0, true), 220, 70, false);
    copy("beltBolts", "steel", shape.beltBolts(), 45, 0, false);
  }
  copy("noseLow", "steel", shape.nose(-1, lean), 250);
  copy("noseHigh", "steel", shape.nose(1, lean), 250);
  copy("gate", "gate", shape.gate(), 300);
  copy("block", "concrete", shape.block(PANEL));
  copy("block", "hole", shape.drains(), 90, 0, false);
  copy("blockWhite", "limewash", shape.block(PANEL));
  copy("blockWhite", "hole", shape.drains(), 90, 0, false);
  // The fence stands on the blocks.
  const under = ["block", "blockWhite", "netting"].flatMap((name) => copies.get(name) ?? []);
  if (under.length) matrices.set("fence", new Float32Array(under));
  copy("fence", "steelDull", shape.fencePost(), 350);
  copy("fence", "cable", shape.cables(), lean ? 120 : 220, 0, false);
  if (!lean) copy("fence", "wire", shape.netting(), 55, 0, false);
  copy("board", "white", shape.boardFront(), 450);
  copy("board", "steelDull", shape.boardBack(), 450);
  for (const metres of places.boards)
    copy(`board${metres}`, "black", shape.boardDigits(metres), 450, 0, false);
  return pieces;
}
