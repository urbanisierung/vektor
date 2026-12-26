/** All track that lies: ends and switches, and the stretches between them. */
import { type Joint, type Laid, lay } from "./line";
import type { P3 } from "./room";

export interface Edge {
  id: number;
  a: Node;
  b: Node;
  /** x y z of the surface it lies on, at `along`. */
  points: Float32Array;
  along: Float32Array;
  length: number;
}
export interface Link {
  edge: Edge;
  /** 0: the edge begins here, 1: it ends here. */
  end: 0 | 1;
}
export interface Node {
  id: number;
  at: P3;
  links: Link[];
  /** Turns the switch: which of several ways is taken next. */
  turn: number;
}
/** A place on the track. */
export interface Spot {
  edge: Edge;
  index: number;
  distance: number;
}
export interface Place {
  pos: Float64Array;
  /** Unit, in space. */
  way: Float64Array;
}
export const place = (): Place => ({ pos: new Float64Array(3), way: new Float64Array(3) });

const measure = (points: Float32Array): Float32Array => {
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
  return along;
};

/** Level direction in which an edge leaves its node. */
export function leaving({ edge, end }: Link): [number, number] {
  const { points: p } = edge;
  const [i, k] = end === 0 ? [0, 3] : [p.length - 3, p.length - 6];
  const [x, z] = [p[k]! - p[i]!, p[k + 2]! - p[i + 2]!];
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/** Position and direction `s` from the start of an edge. */
export function locate(edge: Edge, s: number, out: Place, flip = false): void {
  const { points: p, along } = edge;
  let [low, high] = [0, along.length - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (along[mid]! <= s) low = mid;
    else high = mid;
  }
  const span = along[high]! - along[low]! || 1;
  const t = Math.min(1, Math.max(0, (s - along[low]!) / span));
  for (let k = 0; k < 3; k++) {
    const [a, b] = [p[low * 3 + k]!, p[high * 3 + k]!];
    out.pos[k] = a + (b - a) * t;
    // Between the directions of the neighbours, or wagons would turn in jerks.
    const before = p[Math.max(0, low - 1) * 3 + k]!;
    const after = p[Math.min(along.length - 1, high + 1) * 3 + k]!;
    out.way[k] = (b - before) * (1 - t) + (after - a) * t;
  }
  const l = (Math.hypot(...(out.way as unknown as number[])) || 1) * (flip ? -1 : 1);
  for (let k = 0; k < 3; k++) out.way[k]! /= l;
}

export interface Change {
  added: Edge[];
  removed: Edge[];
}
/** What stood on `old` now stands on `first`, or `second` from `length` of the first on. */
export type OnSplit = (old: Edge, first: Edge, second: Edge) => void;

export class Network {
  readonly edges: Edge[] = [];
  readonly nodes: Node[] = [];
  private ids = 1;

  constructor(private readonly onSplit: OnSplit = () => {}) {}

  private node(at: P3): Node {
    const node: Node = { id: this.ids++, at, links: [], turn: 0 };
    this.nodes.push(node);
    return node;
  }
  /** Lies down between two nodes. */
  private edge(points: Float32Array, a: Node, b: Node): Edge {
    const along = measure(points);
    const edge: Edge = { id: this.ids++, a, b, points, along, length: along.at(-1)! };
    this.edges.push(edge);
    a.links.push({ edge, end: 0 });
    b.links.push({ edge, end: 1 });
    return edge;
  }
  private drop(edge: Edge): void {
    this.edges.splice(this.edges.indexOf(edge), 1);
    for (const node of new Set([edge.a, edge.b])) {
      node.links = node.links.filter((l) => l.edge !== edge);
      if (node.links.length === 0) this.nodes.splice(this.nodes.indexOf(node), 1);
    }
  }

  /** The nearest track to a point, within `reach` in the level and `high` upwards. */
  near(x: number, y: number, z: number, reach: number, high = 1): Spot | null {
    let best: Spot | null = null;
    for (const edge of this.edges)
      for (let k = 0; k < edge.points.length; k += 3) {
        const d = Math.hypot(edge.points[k]! - x, edge.points[k + 2]! - z);
        if (d < (best?.distance ?? reach) && Math.abs(edge.points[k + 1]! - y) < high)
          best = { edge, index: k / 3, distance: d };
      }
    return best;
  }
  /** The nearest track to a ray from the camera. */
  nearRay(o: ArrayLike<number>, d: ArrayLike<number>, reach: number): Spot | null {
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    let best: Spot | null = null;
    for (const edge of this.edges)
      for (let k = 0; k < edge.points.length; k += 3) {
        const [x, y, z] = [
          edge.points[k]! - o[0]!,
          edge.points[k + 1]! - o[1]!,
          edge.points[k + 2]! - o[2]!,
        ];
        const t = (x * d[0]! + y * d[1]! + z * d[2]!) / l;
        if (t < 0) continue;
        const away = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t));
        if (away < (best?.distance ?? reach)) best = { edge, index: k / 3, distance: away };
      }
    return best;
  }

  /** The way new track takes from a spot: along what lies there, whichever way the finger went. */
  joint({ edge, index }: Spot, towards: readonly [number, number]): Joint {
    const node = this.nodeNear(edge, index);
    const ways: [number, number, number][] = [];
    let at: P3;
    if (node) {
      at = node.at;
      for (const link of node.links) {
        const [x, z] = leaving(link);
        // Straight on from an end is what is meant, if in doubt.
        ways.push([-x, -z, node.links.length === 1 ? 0.6 : 0.1], [x, z, 0]);
      }
    } else {
      const p = edge.points;
      const k = index * 3;
      at = [p[k]!, p[k + 1]!, p[k + 2]!];
      const [x, z] = [p[k + 3]! - p[k - 3]!, p[k + 5]! - p[k - 1]!];
      const l = Math.hypot(x, z);
      ways.push([x / l, z / l, 0], [-x / l, -z / l, 0]);
    }
    let best = ways[0]!;
    let most = -Infinity;
    for (const way of ways) {
      const good = way[0] * towards[0] + way[1] * towards[1] + way[2];
      if (good > most) [best, most] = [way, good];
    }
    return { at, way: [best[0], best[1]] };
  }
  /** An end or a switch so near to a point of an edge that it is meant instead. */
  private nodeNear(edge: Edge, index: number): Node | null {
    const s = edge.along[index]!;
    if (s < 1.3 && s <= edge.length / 2) return edge.a;
    if (edge.length - s < 1.3) return edge.b;
    if (index < 2) return edge.a;
    return index > edge.along.length - 3 ? edge.b : null;
  }

  /** Cuts an edge in two where new track joins it. */
  private nodeAt(at: P3, change: Change): Node {
    const spot = this.near(at[0], at[1], at[2], 0.4, 0.3);
    if (!spot) return this.node(at);
    const { edge, index } = spot;
    const node = this.nodeNear(edge, index);
    if (node) return node;
    const made = this.node([
      edge.points[index * 3]!,
      edge.points[index * 3 + 1]!,
      edge.points[index * 3 + 2]!,
    ]);
    const { a, b, points } = edge;
    const first = this.edge(points.slice(0, (index + 1) * 3), a, made);
    const second = this.edge(points.slice(index * 3), made, b);
    this.drop(edge);
    this.onSplit(edge, first, second);
    const known = change.added.indexOf(edge);
    if (known >= 0) change.added.splice(known, 1);
    else change.removed.push(edge);
    change.added.push(first, second);
    return made;
  }

  /** How a stroke would lie. */
  plan(raw: readonly number[], from: Spot | null, to: Spot | null, closed: boolean): Laid | null {
    const n = raw.length;
    const head = Math.min(n - 3, 12);
    const start = from && this.joint(from, unit(raw[head]! - raw[0]!, raw[head + 2]! - raw[2]!));
    // An end is met against the way one would leave it.
    const back =
      to &&
      this.joint(to, unit(raw[n - 3 - head]! - raw[n - 3]!, raw[n - 1 - head]! - raw[n - 1]!));
    const end = back && { at: back.at, way: [-back.way[0], -back.way[1]] as const };
    return lay(raw, start, end, this.edges, closed && !start && !end);
  }

  /** Lays it. `from` and `to`: as given to `plan`. */
  add(laid: Laid, from: boolean, to: boolean): Change {
    const change: Change = { added: [], removed: [] };
    const p = laid.points;
    const [first, last]: [P3, P3] = [
      [p[0]!, p[1]!, p[2]!],
      [p.at(-3)!, p.at(-2)!, p.at(-1)!],
    ];
    const a = from ? this.nodeAt(first, change) : this.node(first);
    const b = laid.closed ? a : to ? this.nodeAt(last, change) : this.node(last);
    p.set(a.at, 0);
    p.set(b.at, p.length - 3);
    change.added.push(this.edge(p, a, b));
    return change;
  }

  remove(edge: Edge): Change {
    this.drop(edge);
    return { added: [], removed: [edge] };
  }

  /** Where a train that arrives by `link` can go on, without turning on the spot. */
  onward(node: Node, link: Link): Link[] {
    const [x, z] = leaving(link);
    return node.links.filter((other) => {
      if (other.edge === link.edge && other.end === link.end) return false;
      const [u, v] = leaving(other);
      return -(x * u + z * v) > 0.55;
    });
  }
  /** Whether trains can take different ways here. */
  isSwitch(node: Node): boolean {
    return node.links.some((link) => this.onward(node, link).length > 1);
  }

  /** For saving: only what cannot be worked out again. */
  save(): number[][] {
    return this.edges.map(({ points }) => Array.from(points, (v) => Math.round(v * 100) / 100));
  }
  load(saved: readonly (readonly number[])[]): void {
    const nodes = new Map<string, Node>();
    const at = (p: readonly number[]): Node => {
      const key = p.map((v) => v.toFixed(2)).join();
      let node = nodes.get(key);
      if (!node) nodes.set(key, (node = this.node([p[0]!, p[1]!, p[2]!])));
      return node;
    };
    for (const points of saved)
      if (points.length >= 6 && points.every(Number.isFinite))
        this.edge(new Float32Array(points), at(points.slice(0, 3)), at(points.slice(-3)));
  }
}

const unit = (x: number, z: number): [number, number] => {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
};
