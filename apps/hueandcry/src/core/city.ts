/** Builds Palmouth out of `map.ts`: streets as a graph, what lies where, houses, trees. The same city every time. */
import { Chance, clamp, smooth } from "./chance";
import { on, stopsOf, tracks } from "./tram";
import { CLASSES, type DistrictId, HILLS, LAND, MURALS, OPEN, type P2, PLACES, type PlaceKind, POND, RAMPS, spread, type StreetClass, STREETS, THUMB_BRIDGE } from "./map"; // prettier-ignore

/** The square metres that the city knows about. */
export const X0 = -340;
export const Z0 = -440;
export const WIDE = 800;
export const DEEP = 880;
export const Ground = { water: 0, yard: 1, pave: 2, road: 3, grass: 4 } as const;
/** How high a kerbless quay lies over the water. */
export const WATER = -1.7;

export interface Node {
  id: number;
  x: number;
  z: number;
  edges: number[];
  /** Metres from the middle to where the junction ends. */
  size: number;
  /** Has traffic lights; which seconds are its own. */
  lit: boolean;
  offset: number;
}
export interface Edge {
  id: number;
  a: number;
  b: number;
  name: string;
  cls: StreetClass;
  long: number;
  /** From a to b, unit. */
  dx: number;
  dz: number;
  half: number;
  pave: number;
  speed: number;
  /** Which of the two phases of the lights at each end: 0 or 1. */
  phaseA: number;
  phaseB: number;
  tunnel: readonly [number, number] | null;
  district: DistrictId;
  bridge: boolean;
}
export type Style = "warehouse" | "gable" | "town" | "deco" | "office" | "villa" | "cottage" | "booth" | "place"; // prettier-ignore
export interface Building {
  x: number;
  z: number;
  /** Half along its front and half its depth; `yaw` turns the front's outside from +z. */
  hw: number;
  hd: number;
  yaw: number;
  high: number;
  floors: number;
  style: Style;
  seed: number;
  /** Id of the place that it is. */
  place: string | null;
}
/** Something that stops a car: a box turned by `c`, `s`. */
export interface Solid {
  x: number;
  z: number;
  hw: number;
  hd: number;
  c: number;
  s: number;
  high: number;
}
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  /** The middle of what is built, and before its door on the pavement. */
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  /** On the carriageway, in the lane beside it. */
  roadX: number;
  roadZ: number;
  yaw: number;
  hw: number;
  hd: number;
  edge: number;
  /** Which cover one is under inside, 0 none. */
  cover: number;
}
export interface Bridge {
  ax: number;
  az: number;
  dx: number;
  dz: number;
  long: number;
  half: number;
  rise: number;
}
export interface Ramp {
  x: number;
  z: number;
  dx: number;
  dz: number;
  name: string;
}
export interface Tree {
  x: number;
  z: number;
  size: number;
  kind: 0 | 1 | 2;
}
export interface Lamp {
  x: number;
  z: number;
  /** Towards the street. */
  dx: number;
  dz: number;
  /** 0 a mast over an avenue, 1 an old lantern. */
  kind: 0 | 1;
}
/** A place to park along a street. */
export interface Bay {
  x: number;
  z: number;
  yaw: number;
  edge: number;
  taken: boolean;
  rank: boolean;
}
/** Heaps on the quays, stalls on the square, what stands at the kerb: all of it stands fast. */
export type PropKind = "fountain" | "stall" | "crates" | "barrels" | "nets" | "pipes" | "kiosk" | "column" | "stop"; // prettier-ignore
export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  yaw: number;
  seed: number;
}
/** Light things that a car sends flying: nobody is hurt but the oranges. */
export const BITS = ["oranges", "table", "bin", "flowers", "boxes", "sign", "bench", "bikes", "planter"] as const; // prettier-ignore
export interface Bit {
  kind: number;
  x: number;
  z: number;
  yaw: number;
}
export interface Mural {
  name: string;
  x: number;
  z: number;
  yaw: number;
}
export const RAMP = { long: 7, half: 2.4, high: 1.9 } as const;
export const COVERS: { name: string }[] = [{ name: "" }];

const at = (x: number, z: number): number => {
  const i = Math.floor(x - X0);
  const j = Math.floor(z - Z0);
  return i < 0 || j < 0 || i >= WIDE || j >= DEEP ? -1 : j * WIDE + i;
};

/** Where somebody stays for a while: at a table, on a bench, at a stop, on the quay. Each of them has eyes. */
export interface Spot {
  x: number;
  z: number;
  yaw: number;
  sit: boolean;
  /** As the police write them down. */
  name: string;
}
/** Whether one of them is within `r` metres. */
const near = (list: readonly { x: number; z: number }[], x: number, z: number, r: number): boolean => list.some((o) => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r); // prettier-ignore
export class City {
  readonly nodes: Node[] = [];
  readonly edges: Edge[] = [];
  readonly buildings: Building[] = [];
  readonly solids: Solid[] = [];
  readonly places = new Map<string, Place>();
  readonly bridges: Bridge[] = [];
  readonly ramps: Ramp[] = [];
  readonly trees: Tree[] = [];
  readonly lamps: Lamp[] = [];
  readonly bays: Bay[] = [];
  readonly murals: Mural[] = [];
  readonly props: Prop[] = [];
  readonly bits: Bit[] = [];
  readonly spots: Spot[] = [];
  private readonly bitCells = new Map<number, number[]>();
  /** What the ground is, `Ground`. */
  readonly ground = new Uint8Array(WIDE * DEEP);
  /** How high something stands there that nobody sees through, metres. */
  readonly tall = new Uint8Array(WIDE * DEEP);
  /** Under which roof one is there, 0 the open sky. */
  readonly cover = new Uint8Array(WIDE * DEEP);
  /** Taken: nothing more may be built there. */
  private readonly used = new Uint8Array(WIDE * DEEP);
  /** Open to the sky: no houses, but trees and what people put there. */
  private readonly free = new Uint8Array(WIDE * DEEP);
  private readonly deck = new Uint8Array(WIDE * DEEP);
  private readonly board = new Uint8Array(WIDE * DEEP);
  private readonly cells = new Map<number, number[]>();
  private readonly lampCells = new Map<number, number[]>();

  constructor() {
    for (const shape of LAND) this.fill(shape, this.ground, Ground.yard);
    this.streets();
    this.paint();
    this.put();
    this.clearings();
    this.houses();
    this.heaps();
    this.green();
    this.street();
    this.litter();
    this.life();
    this.solids.forEach((s, i) => this.index(this.cells, s.x, s.z, Math.hypot(s.hw, s.hd), i));
    this.bits.forEach((b, i) => this.index(this.bitCells, b.x, b.z, 0, i));
    this.lamps.forEach((l, i) => this.index(this.lampCells, l.x, l.z, 0, i));
  }

  // ---------------------------------------------------------------- asking

  groundAt(x: number, z: number): number {
    const i = at(x, z);
    return i < 0 ? Ground.yard : this.ground[i]!;
  }
  coverAt(x: number, z: number): number {
    const i = at(x, z);
    return i < 0 ? 0 : this.cover[i]!;
  }
  /** Height of the land without what is built. */
  land(x: number, z: number): number {
    let y = 0;
    for (const [hx, hz, rx, rz, high] of HILLS) {
      const d = Math.hypot((x - hx) / rx, (z - hz) / rz);
      if (d < 1) y += high * (1 - smooth(0, 1, d));
    }
    return y;
  }
  /** Where wheels and feet stand; the water where there is nothing. */
  high(x: number, z: number): number {
    const i = at(x, z);
    if (i < 0) return 0;
    const b = this.deck[i]!;
    if (b > 0) {
      const o = this.bridges[b - 1]!;
      const t = clamp(((x - o.ax) * o.dx + (z - o.az) * o.dz) / o.long, 0, 1);
      return this.land(x, z) + o.rise * Math.sin(t * Math.PI) ** 2;
    }
    const r = this.board[i]!;
    if (r > 0) {
      const o = this.ramps[r - 1]!;
      const t = ((x - o.x) * o.dx + (z - o.z) * o.dz) / RAMP.long + 0.5;
      if (t >= 0 && t <= 1) return this.land(x, z) + RAMP.high * t;
    }
    return this.ground[i] === Ground.water ? WATER : this.land(x, z);
  }
  /** Whether nothing tall stands between two points. Roofs over streets do not count here, see `sight.ts`. */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const far = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(far / 0.9);
    for (let k = 1; k < n; k++) {
      const i = at(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
      if (i >= 0 && this.tall[i]! > 0) return false;
    }
    return true;
  }
  near(x: number, z: number): readonly number[] {
    return this.cells.get(this.key(x, z)) ?? [];
  }
  /** Calls for every light thing within some metres. */
  bitsNear(x: number, z: number, r: number, call: (i: number) => void): void {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const k of this.bitCells.get(this.key(x + i * 16, z + j * 16)) ?? []) if (Math.hypot(this.bits[k]!.x - x, this.bits[k]!.z - z) < r) call(k); // prettier-ignore
  }
  /** Light of the street lamps there, 0..1. */
  lamplight(x: number, z: number): number {
    let sum = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const k of this.lampCells.get(this.key(x + i * 16, z + j * 16)) ?? []) {
          const l = this.lamps[k]!;
          const d = Math.hypot(l.x + l.dx * 2.5 - x, l.z + l.dz * 2.5 - z);
          if (d < 15) sum += (1 - d / 15) ** 1.2;
        }
    return Math.min(1, sum);
  }
  district(x: number, z: number): DistrictId {
    if (x > 275) return "thumb";
    if (z < -74) return "fingers";
    if (z > 306) return "cuff";
    if (x > 100 && z > 66) return "mount";
    if (x < -112 && z > 168) return "moon";
    if (z > 236) return "cuff";
    return "lines";
  }
  place(id: string): Place {
    const p = this.places.get(id);
    if (!p) throw new Error(`no place ${id}`);
    return p;
  }
  /** The nearest street and where on it: writes into `spot`. */
  readonly spot = { edge: 0, s: 0, side: 0, away: 0 };
  streetAt(x: number, z: number): typeof this.spot {
    let best = Infinity;
    const { spot } = this;
    for (const e of this.edges) {
      const a = this.nodes[e.a]!;
      const s = clamp((x - a.x) * e.dx + (z - a.z) * e.dz, 0, e.long);
      const px = x - a.x - e.dx * s;
      const pz = z - a.z - e.dz * s;
      const d = px * px + pz * pz;
      if (d < best) {
        best = d;
        spot.edge = e.id;
        spot.s = s;
        // Positive: to the right on the way from a to b.
        spot.side = -px * e.dz + pz * e.dx;
        spot.away = Math.sqrt(d);
      }
    }
    return spot;
  }
  nameAt(x: number, z: number): string {
    const { edge, away } = this.streetAt(x, z);
    return away < 30 ? this.edges[edge]!.name : "the water";
  }

  // ---------------------------------------------------------------- building

  private key(x: number, z: number): number {
    return Math.floor((x - X0) / 16) * 1000 + Math.floor((z - Z0) / 16);
  }
  private index(cells: Map<number, number[]>, x: number, z: number, r: number, i: number): void {
    // Wide enough for a bus that asks at its middle.
    const wide = r > 0 ? r + 7 : 0;
    for (let cx = Math.floor((x - wide - X0) / 16); cx <= Math.floor((x + wide - X0) / 16); cx++)
      for (
        let cz = Math.floor((z - wide - Z0) / 16);
        cz <= Math.floor((z + wide - Z0) / 16);
        cz++
      ) {
        const k = cx * 1000 + cz;
        const list = cells.get(k);
        if (list) list.push(i);
        else cells.set(k, [i]);
      }
  }
  private fill(shape: readonly P2[], out: Uint8Array, value: number): void {
    for (let j = 0; j < DEEP; j++) {
      const z = Z0 + j + 0.5;
      const cuts: number[] = [];
      shape.forEach(([ax, az], k) => {
        const [bx, bz] = shape[(k + 1) % shape.length]!;
        if (az > z !== bz > z) cuts.push(ax + ((z - az) / (bz - az)) * (bx - ax));
      });
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2)
        for (let i = Math.max(0, Math.ceil(cuts[k]! - X0 - 0.5)); i < Math.min(WIDE, cuts[k + 1]! - X0 - 0.5); i++) out[j * WIDE + i] = value; // prettier-ignore
    }
  }
  /** All cells of a turned box; stops when `each` says false. */
  private box(
    x: number,
    z: number,
    hw: number,
    hd: number,
    yaw: number,
    each: (i: number) => boolean | void,
  ): boolean {
    // prettier-ignore
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const r = Math.hypot(hw, hd);
    for (let j = Math.floor(z - r - Z0); j <= z + r - Z0; j++)
      for (let i = Math.floor(x - r - X0); i <= x + r - X0; i++) {
        const [px, pz] = [X0 + i + 0.5 - x, Z0 + j + 0.5 - z];
        if (Math.abs(px * c - pz * s) > hw || Math.abs(px * s + pz * c) > hd) continue;
        if (i < 0 || j < 0 || i >= WIDE || j >= DEEP) return false;
        if (each(j * WIDE + i) === false) return false;
      }
    return true;
  }
  private streets(): void {
    const { nodes, edges } = this;
    const node = (x: number, z: number): number => {
      const known = nodes.find((n) => Math.hypot(n.x - x, n.z - z) < 1.5);
      if (known) return known.id;
      nodes.push({ id: nodes.length, x, z, edges: [], size: 0, lit: false, offset: 0 });
      return nodes.length - 1;
    };
    // Every piece is cut where another street touches or crosses it.
    const pieces = STREETS.flatMap((street) => {
      const points = street.points.map(spread);
      return points.slice(1).map((b, i) => ({ street, a: points[i]!, b }));
    });
    const seen = new Set<string>();
    for (const { street, a, b } of pieces) {
      const cuts = [0, 1];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const long2 = dx * dx + dz * dz;
      for (const o of pieces) {
        if (o.street === street && o.a === a) continue;
        for (const p of [o.a, o.b]) {
          const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / long2;
          if (t > 0.01 && t < 0.99 && Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < 1.6) cuts.push(t); // prettier-ignore
        }
        const [ex, ez] = [o.b[0] - o.a[0], o.b[1] - o.a[1]];
        const det = dx * ez - dz * ex;
        if (Math.abs(det) < 1e-6) continue;
        const t = ((o.a[0] - a[0]) * ez - (o.a[1] - a[1]) * ex) / det;
        const u = ((o.a[0] - a[0]) * dz - (o.a[1] - a[1]) * dx) / det;
        if (t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99) cuts.push(t);
      }
      cuts.sort((p, q) => p - q);
      const { half, pave, speed } = CLASSES[street.cls];
      for (let k = 1; k < cuts.length; k++) {
        const [t, u] = [cuts[k - 1]!, cuts[k]!];
        if ((u - t) * Math.sqrt(long2) < 1.6) continue;
        const [na, nb] = [node(a[0] + dx * t, a[1] + dz * t), node(a[0] + dx * u, a[1] + dz * u)];
        const name = `${Math.min(na, nb)}-${Math.max(na, nb)}`;
        if (na === nb || seen.has(name)) continue;
        seen.add(name);
        const [p, q] = [nodes[na]!, nodes[nb]!];
        const long = Math.hypot(q.x - p.x, q.z - p.z);
        const mid: P2 = [(p.x + q.x) / 2, (p.z + q.z) / 2];
        const e: Edge = { id: edges.length, a: na, b: nb, name: street.name, cls: street.cls, long, dx: (q.x - p.x) / long, dz: (q.z - p.z) / long, half, pave, speed, phaseA: 0, phaseB: 0, tunnel: street.tunnel ?? null, district: this.district(...mid), bridge: false }; // prettier-ignore
        edges.push(e);
        p.edges.push(e.id);
        q.edges.push(e.id);
      }
    }
    const chance = new Chance(4);
    for (const n of nodes) {
      const mine = n.edges.map((i) => edges[i]!);
      n.size = Math.max(...mine.map((e) => e.half)) + (n.edges.length > 2 ? 1.6 : -1.5);
      n.lit = n.edges.length > 2 && mine.some((e) => e.cls === "avenue");
      n.offset = chance.below(1080);
      // The two that lie most in one line go together.
      const ways = mine.map((e) => Math.atan2(e.a === n.id ? e.dz : -e.dz, e.a === n.id ? e.dx : -e.dx)); // prettier-ignore
      let line = 0;
      let straight = Infinity;
      for (let i = 0; i < ways.length; i++)
        for (let j = i + 1; j < ways.length; j++) {
          const off = Math.abs(Math.cos((ways[i]! - ways[j]!) / 2));
          const broad = mine[i]!.half + mine[j]!.half;
          if (off - broad * 0.02 < straight) [straight, line] = [off - broad * 0.02, ways[i]!];
        }
      mine.forEach((e, i) => {
        const phase = Math.abs(Math.cos(ways[i]! - line)) > 0.75 ? 0 : 1;
        if (e.a === n.id) e.phaseA = phase;
        else e.phaseB = phase;
      });
    }
  }
  private strip(e: Edge, wide: number, value: number, out = this.ground, from = 0, to = 1): void {
    const a = this.nodes[e.a]!;
    const m = ((from + to) / 2) * e.long;
    this.box(a.x + e.dx * m, a.z + e.dz * m, ((to - from) * e.long) / 2 + (from === 0 ? 0.5 : 0), wide, -Math.atan2(e.dz, e.dx), (i) => void (out[i] = value)); // prettier-ignore
  }
  private round(x: number, z: number, r: number, value: number): void {
    this.box(x, z, r, r, 0, (i) => {
      const [px, pz] = [X0 + (i % WIDE) + 0.5 - x, Z0 + Math.floor(i / WIDE) + 0.5 - z];
      if (px * px + pz * pz <= r * r) this.ground[i] = value;
    });
  }
  private paint(): void {
    const { edges, nodes } = this;
    // Bridges first, as long as one still sees the water.
    for (const e of edges) {
      const a = nodes[e.a]!;
      let from = -1;
      for (let s = 0; s <= e.long; s += 1) {
        const wet = this.groundAt(a.x + e.dx * s, a.z + e.dz * s) === Ground.water;
        if (wet && from < 0) from = s;
        if ((!wet || s + 1 > e.long) && from >= 0) {
          const [b, t] = [Math.max(0, from - 7), Math.min(e.long, s + 7)];
          this.bridges.push({ ax: a.x + e.dx * b, az: a.z + e.dz * b, dx: e.dx, dz: e.dz, long: t - b, half: e.half + e.pave, rise: t - b < 34 ? 1.5 : 2.2 }); // prettier-ignore
          e.bridge = true;
          from = -1;
        }
      }
    }
    for (const e of edges) this.strip(e, e.half + e.pave, Ground.pave);
    for (const n of nodes) {
      const wide = Math.max(...n.edges.map((i) => edges[i]!.half + edges[i]!.pave));
      this.round(n.x, n.z, wide, Ground.pave);
    }
    for (const e of edges) this.strip(e, e.half, Ground.road);
    for (const n of nodes) this.round(n.x, n.z, Math.max(...n.edges.map((i) => edges[i]!.half)), Ground.road); // prettier-ignore
    this.bridges.forEach((b, k) => {
      const m = b.long / 2;
      this.box(b.ax + b.dx * m, b.az + b.dz * m, m, b.half + 0.5, -Math.atan2(b.dz, b.dx), (i) => void (this.deck[i] = k + 1)); // prettier-ignore
      // Parapets.
      for (const side of [-1, 1])
        this.solid(b.ax + b.dx * m - b.dz * side * (b.half + 0.2), b.az + b.dz * m + b.dx * side * (b.half + 0.2), Math.max(1, m - 6), 0.25, -Math.atan2(b.dz, b.dx), 0); // prettier-ignore
    });
    for (let i = 0; i < this.ground.length; i++) if (this.ground[i] === Ground.pave || this.ground[i] === Ground.road || this.ground[i] === Ground.water) this.used[i] = 1; // prettier-ignore
    for (const e of edges) {
      if (!e.tunnel) continue;
      COVERS.push({ name: e.name });
      this.strip(e, e.half + e.pave, COVERS.length - 1, this.cover, ...e.tunnel);
      const a = nodes[e.a]!;
      const [from, to] = [e.tunnel[0] * e.long, e.tunnel[1] * e.long];
      const m = (from + to) / 2;
      // Rock to both sides, and a hill over all of it where nobody builds.
      for (const side of [-1, 1]) {
        const off = side * (e.half + e.pave + 7);
        this.solid(a.x + e.dx * m - e.dz * off, a.z + e.dz * m + e.dx * off, (to - from) / 2, 7, -Math.atan2(e.dz, e.dx), 12); // prettier-ignore
      }
      this.box(a.x + e.dx * m, a.z + e.dz * m, (to - from) / 2 + 6, 24, -Math.atan2(e.dz, e.dx), (i) => void (this.used[i] = 1)); // prettier-ignore
    }
    RAMPS.forEach(({ name, at: p, yaw }, k) => {
      const [x, z] = spread(p);
      const a = (yaw * Math.PI) / 180;
      const r: Ramp = { x, z, dx: Math.cos(a), dz: Math.sin(a), name };
      this.ramps.push(r);
      this.box(x, z, RAMP.long / 2, RAMP.half, -a, (i) => {
        this.board[i] = k + 1;
        this.used[i] = 1;
      });
      this.box(x - r.dx * 6, z - r.dz * 6, 12, 4, -a, (i) => void (this.used[i] = 1));
    });
  }
  private solid(x: number, z: number, hw: number, hd: number, yaw: number, high: number): void {
    this.solids.push({ x, z, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), high });
    if (high > 0) this.box(x, z, hw, hd, yaw, (i) => void (this.tall[i] = high));
  }
  private put(): void {
    for (const { id, name, kind, at: p, size } of PLACES) {
      const [px, pz] = spread(p);
      const found = this.streetAt(px, pz);
      const { edge, side } = found;
      const e = this.edges[edge]!;
      const a = this.nodes[e.a]!;
      const way = Math.sign(side) || 1;
      const [nx, nz] = [-e.dz * way, e.dx * way]; // away from the street
      const [w, d, high] = size ?? [2, 2, 0];
      const open = kind === "phone" || kind === "door" || kind === "rank";
      const off = e.half + e.pave + (open ? -1 : d / 2 + 0.4);
      // The front looks back at the street.
      const yaw = Math.atan2(-nx, -nz);
      // As near to where it is wanted as there is room.
      let s = found.s;
      const fits = (t: number): boolean =>
        t > 4 && t < e.long - 4 && this.box(a.x + e.dx * t + nx * off, a.z + e.dz * t + nz * off, w / 2, d / 2, yaw, (i) => this.used[i] === 0); // prettier-ignore
      if (!open) {
        let step = 0;
        while (step < 60 && !fits(s + step) && !fits(s - step)) step += 1;
        if (step === 60) throw new Error(`${name} has no room`);
        s += fits(s + step) ? step : -step;
      }
      const x = a.x + e.dx * s + nx * off;
      const z = a.z + e.dz * s + nz * off;
      const place: Place = { id, name, kind, x, z, doorX: a.x + e.dx * s + nx * (e.half + e.pave - 1.2), doorZ: a.z + e.dz * s + nz * (e.half + e.pave - 1.2), roadX: a.x + e.dx * s + nx * e.half * 0.5, roadZ: a.z + e.dz * s + nz * e.half * 0.5, yaw, hw: w / 2, hd: d / 2, edge, cover: 0 }; // prettier-ignore
      this.places.set(id, place);
      if (kind === "phone") this.solid(x, z, 0.5, 0.5, yaw, 0);
      if (open) continue;
      this.box(x, z, w / 2 + 1, d / 2 + 1, yaw, (i) => void (this.used[i] = 1));
      const [c, sn] = [Math.cos(yaw), Math.sin(yaw)];
      const part = (lx: number, lz: number, hw: number, hd: number, h: number): void =>
        this.solid(x + lx * c + lz * sn, z - lx * sn + lz * c, hw, hd, yaw, h);
      if (kind === "spray" || kind === "wash" || kind === "hall" || kind === "garage") {
        COVERS.push({ name });
        place.cover = COVERS.length - 1;
        this.box(x, z, w / 2, d / 2, yaw, (i) => {
          this.cover[i] = place.cover;
          this.ground[i] = Ground.yard;
        });
        const wall = 0.35;
        // Open to the street; the market also behind.
        part(-w / 2 + wall, 0, wall, d / 2, high);
        part(w / 2 - wall, 0, wall, d / 2, high);
        if (kind !== "hall") part(0, -d / 2 + wall, w / 2, wall, high);
        this.box(x + nx * -(d / 2 + 0.5), z + nz * -(d / 2 + 0.5), w / 2 - 1, 1, yaw, (i) => { if (this.ground[i] === Ground.yard) this.ground[i] = Ground.pave; }); // prettier-ignore
      } else if (id === "dock") {
        part(-9, 4, 1.4, 1.4, 0);
        part(9, 4, 1.4, 1.4, 0);
        part(-9, -8, 1.4, 1.4, 0);
        part(9, -8, 1.4, 1.4, 0);
      } else if (id === "wheel") part(0, 0, w / 2, 2, 0);
      else part(0, 0, w / 2, d / 2, high || 12);
      this.buildings.push({ x, z, hw: w / 2, hd: d / 2, yaw, high, floors: Math.max(1, Math.round(high / 3.4)), style: "place", seed: this.buildings.length, place: id }); // prettier-ignore
    }
    for (const { name, at: p } of MURALS) {
      const [x, z] = spread(p);
      const free = (qx: number, qz: number): boolean => this.box(qx, qz, 5, 5, 0, (i) => this.used[i] === 0); // prettier-ignore
      // The nearest yard that has room.
      let [bx, bz, best] = [x, z, Infinity];
      for (let i = -34; i <= 34; i += 2)
        for (let j = -34; j <= 34; j += 2)
          if (i * i + j * j < best && free(x + i, z + j)) [bx, bz, best] = [x + i, z + j, i * i + j * j]; // prettier-ignore
      if (best === Infinity) throw new Error(`${name} has no room`);
      this.box(bx, bz, 5.5, 5.5, 0, (i) => void (this.used[i] = 1));
      this.murals.push({ name, x: bx, z: bz, yaw: 0 });
      // A way in from the street, so that one can get there.
      const { edge, s } = this.streetAt(bx, bz);
      const e = this.edges[edge]!;
      const a = this.nodes[e.a]!;
      const [sx, sz] = [a.x + e.dx * s, a.z + e.dz * s];
      const l = Math.hypot(bx - sx, bz - sz);
      if (l > 6) this.box((sx + bx) / 2, (sz + bz) / 2, l / 2, 2, -Math.atan2(bz - sz, bx - sx), (i) => void (this.used[i] ||= 1)); // prettier-ignore
    }
  }
  /** Quays stay open to the water, and so do the park and the square. */
  private clearings(): void {
    const { free, ground } = this;
    for (const { shape } of OPEN) this.fill(shape.map(spread), free, 1);
    const { x, z, r } = POND;
    this.box(x, z, r, r * 0.7, 0.3, (i) => {
      const [px, pz] = [X0 + (i % WIDE) - x, Z0 + Math.floor(i / WIDE) - z];
      if (Math.hypot(px, pz * 1.4) > r + Math.sin(px * 0.7) * 0.8) return;
      ground[i] = Ground.water;
      this.used[i] = 1;
    });
    const REACH = 9;
    for (let j = 0; j < DEEP; j++)
      for (let i = 0; i < WIDE; i++) {
        if (ground[j * WIDE + i] !== Ground.water) continue;
        // Only the rim of the water has to look around.
        if (ground[j * WIDE + Math.min(WIDE - 1, i + 1)] === Ground.water && ground[j * WIDE + Math.max(0, i - 1)] === Ground.water && ground[Math.min(DEEP - 1, j + 1) * WIDE + i] === Ground.water && ground[Math.max(0, j - 1) * WIDE + i] === Ground.water) continue; // prettier-ignore
        for (let dj = -REACH; dj <= REACH; dj++)
          for (let di = -REACH; di <= REACH; di++) {
            const [ni, nj] = [i + di, j + dj];
            if (ni >= 0 && nj >= 0 && ni < WIDE && nj < DEEP && di * di + dj * dj <= REACH * REACH) free[nj * WIDE + ni] = 1; // prettier-ignore
          }
      }
  }
  private houses(): void {
    const chance = new Chance(77);
    const { nodes, used, free } = this;
    const add = (
      x: number,
      z: number,
      hw: number,
      hd: number,
      yaw: number,
      floors: number,
      style: Style,
      gap: number,
    ): boolean => {
      // prettier-ignore
      if (!this.box(x, z, hw, hd, yaw, (i) => used[i] === 0 && free[i] === 0)) return false;
      this.box(x, z, hw + gap, hd + gap, yaw, (i) => void (used[i] = 1));
      const high = floors * (style === "warehouse" ? 4 : style === "office" ? 3.6 : style === "cottage" || style === "villa" ? 3.1 : 3.4); // prettier-ignore
      this.solid(x, z, hw, hd, yaw, Math.round(high));
      this.buildings.push({ x, z, hw, hd, yaw, high, floors, style, seed: chance.below(1e6), place: null }); // prettier-ignore
      return true;
    };
    // The broad streets first: their fronts stand in one line.
    const order = this.edges.toSorted((p, q) => q.half - p.half || p.id - q.id);
    for (const e of order)
      for (const side of [-1, 1]) {
        const a = nodes[e.a]!;
        const [nx, nz] = [-e.dz * side, e.dx * side];
        const yaw = Math.atan2(-nx, -nz);
        let s = nodes[e.a]!.size + 3;
        const end = e.long - nodes[e.b]!.size - 3;
        let fails = 0;
        while (s < end) {
          const mid = [a.x + e.dx * s + nx * 14, a.z + e.dz * s + nz * 14] as const;
          const where = this.district(...mid);
          let style: Style = "town";
          let [w, d, floors, gap, back] = [chance.between(8, 14), chance.between(10, 14), 3 + chance.below(3), 0, 0.2]; // prettier-ignore
          if (where === "fingers") {
            const long = chance.next() < 0.45;
            style = long ? "warehouse" : "gable";
            w = long ? chance.between(14, 22) : chance.between(6, 9);
            d = chance.between(10, 13);
            floors = long ? 2 + chance.below(3) : 3 + chance.below(2);
          } else if (where === "mount" || (where === "moon" && chance.next() < 0.5)) {
            if (chance.next() < 0.2) {
              s += 8;
              continue;
            }
            style = "villa";
            w = chance.between(9, 13);
            d = chance.between(8, 11);
            floors = 2;
            gap = 2.5;
            back = chance.between(3.5, 6);
          } else if (where === "thumb") {
            style = chance.next() < 0.6 ? "booth" : "cottage";
            w = chance.between(5, 9);
            d = chance.between(5, 8);
            floors = style === "booth" ? 1 : 2;
            gap = 1.5;
            back = 1.5;
          } else if (where === "cuff" || where === "moon") {
            style = "cottage";
            w = chance.between(6, 9);
            d = chance.between(8, 10);
            floors = 2 + (chance.next() < 0.3 ? 1 : 0);
          } else {
            const r = chance.next();
            style = e.cls === "avenue" ? (r < 0.35 ? "deco" : r < 0.55 ? "office" : "town") : r < 0.15 ? "deco" : "town"; // prettier-ignore
            if (style === "office")
              [w, d, floors] = [chance.between(14, 20), 13, 6 + chance.below(3)];
            if (style === "deco")
              [w, d, floors] = [chance.between(12, 18), 13, 4 + chance.below(4)];
          }
          if (s + w > end) w = end - s;
          if (w < 5) break;
          const off = e.half + e.pave + back;
          const cx = a.x + e.dx * (s + w / 2);
          const cz = a.z + e.dz * (s + w / 2);
          let ok = false;
          for (const deep of [d, d * 0.75, d * 0.55])
            if (deep > 4.5 && (ok = add(cx + nx * (off + deep / 2), cz + nz * (off + deep / 2), w / 2 - 0.04, deep / 2, yaw, floors, style, gap))) break; // prettier-ignore
          if (ok) {
            s += w + gap * 2;
            fails = 0;
          } else s += ++fails > 2 ? 4 : 2;
        }
      }
    // Sheds and workshops in the yards.
    for (let i = 0; i < 2600; i++) {
      const [x, z] = [chance.between(-240, 245), chance.between(-340, 380)];
      const where = this.district(x, z);
      if (where === "mount" || where === "thumb") continue;
      const { edge, away } = this.streetAt(x, z);
      const e = this.edges[edge]!;
      if (away < e.half + e.pave + 9) continue;
      const yaw = -Math.atan2(e.dz, e.dx);
      add(x, z, chance.between(2.5, 6), chance.between(2.5, 4.5), yaw, 1 + (chance.next() < 0.3 ? 1 : 0), where === "fingers" ? "warehouse" : "cottage", 2.2); // prettier-ignore
    }
  }
  /** Nothing may stand where a car lands, before doors, on pictures. */
  private apart(x: number, z: number, r: number): boolean {
    for (const p of this.places.values())
      if (Math.hypot(p.doorX - x, p.doorZ - z) < r + 7) return false;
    for (const m of this.murals) if (Math.hypot(m.x - x, m.z - z) < r + 7) return false;
    for (const o of this.ramps) {
      const [a, b] = [(x - o.x) * o.dx + (z - o.z) * o.dz, -(x - o.x) * o.dz + (z - o.z) * o.dx];
      if (a > -50 && a < 75 && Math.abs(b) < r + 9) return false;
    }
    return true;
  }
  private heaps(): void {
    const chance = new Chance(23);
    const { used, ground, props } = this;
    const put = (
      kind: PropKind,
      x: number,
      z: number,
      hw: number,
      hd: number,
      yaw: number,
    ): boolean => {
      if (!this.apart(x, z, Math.max(hw, hd))) return false;
      if (!this.box(x, z, hw + 1.6, hd + 1.6, yaw, (i) => used[i] === 0 && ground[i] === Ground.yard)) return false; // prettier-ignore
      this.box(x, z, hw + 2.6, hd + 2.6, yaw, (i) => void (used[i] = 1));
      this.solid(x, z, hw, hd, yaw, 0);
      props.push({ kind, x, z, yaw, seed: chance.below(1e6) });
      return true;
    };
    // The market on Lines Square, around the fountain.
    put("fountain", 56, 22, 3.4, 3.4, 0);
    for (const [x, z] of [[36, 13], [44, 13], [66, 12], [74, 12], [40, 32], [68, 32], [76, 28]] as const) put("stall", x, z, 2.4, 1.5, 0); // prettier-ignore
    for (let i = 0; i < 3400 && props.length < 110; i++) {
      const [x, z] = [chance.between(-255, 245), chance.between(-385, -70)];
      const { edge } = this.streetAt(x, z);
      const e = this.edges[edge]!;
      const kind = chance.of(["crates", "crates", "barrels", "nets", "pipes"] as const);
      put(kind, x, z, kind === "pipes" ? 3 : 1.5, 1.3, -Math.atan2(e.dz, e.dx) + (chance.next() < 0.3 ? Math.PI / 2 : 0)); // prettier-ignore
    }
  }
  private litter(): void {
    const chance = new Chance(61);
    const { bits, lamps, trees, buildings, props } = this;
    const add = (kind: (typeof BITS)[number], x: number, z: number, yaw: number): void => {
      const g = this.groundAt(x, z);
      if ((g !== Ground.pave && g !== Ground.yard) || this.coverAt(x, z) || !this.apart(x, z, -3)) return; // prettier-ignore
      if (lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 1.3) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.3)) return; // prettier-ignore
      if (bits.some((b) => Math.hypot(b.x - x, b.z - z) < 1.2)) return;
      bits.push({ kind: BITS.indexOf(kind), x, z, yaw });
    };
    for (const b of buildings) {
      if (b.place || b.style === "villa" || b.style === "booth") continue;
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      const where = this.district(b.x, b.z);
      const own = where === "fingers" ? (["boxes", "boxes", "oranges", "bin"] as const) : where === "lines" ? (["table", "oranges", "flowers", "sign", "table"] as const) : (["flowers", "bin", "sign", "oranges"] as const); // prettier-ignore
      if (chance.next() < 0.42) continue;
      const kind = chance.of(own);
      const n = kind === "table" ? 2 : kind === "sign" ? 1 : 1 + chance.below(2);
      for (let k = 0; k < n; k++) {
        const [lx, lz] = [chance.between(-b.hw + 1, b.hw - 1), b.hd + 1];
        add(kind, b.x + lx * c + lz * s, b.z - lx * s + lz * c, b.yaw + chance.between(-0.2, 0.2));
      }
    }
    for (const q of props) if (q.kind === "stall") for (const o of [-1.4, 0, 1.4]) add(chance.next() < 0.5 ? "oranges" : "flowers", q.x + o, q.z + 2.6, chance.next() * 0.4); // prettier-ignore
  }
  /** What stands on the pavements, and who stays there: kiosks, pillars, benches, stops of the tram, people who have met. */
  private life(): void {
    const chance = new Chance(91);
    const { nodes, edges, bays, lamps, trees, bits, props, spots } = this;
    const dry = (x: number, z: number): boolean => { const g = this.groundAt(x, z); return g === Ground.pave || g === Ground.yard || g === Ground.grass; }; // prettier-ignore
    const free = (x: number, z: number, r: number): boolean => dry(x, z) && !this.coverAt(x, z) && this.apart(x, z, 0) && !near(lamps, x, z, r + 0.3) && !near(trees, x, z, r + 0.3) && !near(bits, x, z, r + 0.7) && !near(props, x, z, r + 1.5); // prettier-ignore
    const stay = (x: number, z: number, yaw: number, name: string, sit = false): void => { if (dry(x, z) && this.apart(x, z, -3.5)) spots.push({ x, z, yaw, name, sit }); }; // prettier-ignore
    const bit = (kind: (typeof BITS)[number], x: number, z: number, along: number): void => void bits.push({ kind: BITS.indexOf(kind), x, z, yaw: -along }); // prettier-ignore
    const fast = (kind: PropKind, x: number, z: number, hw: number, hd: number, yaw: number): void => { this.solid(x, z, hw, hd, -yaw, 0); props.push({ kind, x, z, yaw: -yaw, seed: chance.below(1e6) }); }; // prettier-ignore
    /** Two or three who have met. */
    const chat = (x: number, z: number): void => {
      const n = chance.next() < 0.6 ? 2 : 3;
      const turn = chance.next() * 6;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2;
        stay(x + Math.cos(a) * 0.62, z + Math.sin(a) * 0.62, a + Math.PI, ["A gossip", "Another gossip", "A third gossip"][i]!); // prettier-ignore
      }
    };
    /** `side` and metres off the middle; `yaw` looks at the street. */
    const beside = (e: Edge, s: number, off: number): { x: number; z: number; yaw: number } => {
      const a = nodes[e.a]!;
      return { x: a.x + e.dx * s - e.dz * off, z: a.z + e.dz * s + e.dx * off, yaw: Math.atan2(-e.dx * Math.sign(off), e.dz * Math.sign(off)) }; // prettier-ignore
    };
    const clearBay = (x: number, z: number, r: number): void => { for (let i = bays.length - 1; i >= 0; i--) if (!bays[i]!.rank && Math.hypot(bays[i]!.x - x, bays[i]!.z - z) < r) bays.splice(i, 1); }; // prettier-ignore
    // Stops of the tram: a post, a bench, and whoever believes in the timetable.
    const p = { x: 0, z: 0 };
    for (const track of tracks(this))
      for (const s of stopsOf(track)) {
        on(track, s, p);
        const { edge, s: along } = this.streetAt(p.x, p.z);
        const e = edges[edge]!;
        for (const side of [-1, 1]) {
          const post = beside(e, along, side * (e.half + 0.8));
          if (!dry(post.x, post.z) || !this.apart(post.x, post.z, 0) || near(trees, post.x, post.z, 0.9)) continue; // prettier-ignore
          clearBay(post.x, post.z, 8);
          fast("stop", post.x, post.z, 0.14, 0.14, post.yaw);
          const n = 2 + chance.below(3);
          for (let i = 0; i < n; i++) {
            const q = beside(e, along + 1.1 + i * 0.95, side * (e.half + 0.75 + (i % 2) * 0.35));
            if (dry(q.x, q.z) && !near(trees, q.x, q.z, 0.8) && !near(lamps, q.x, q.z, 0.8)) stay(q.x, q.z, q.yaw + chance.between(-0.4, 0.4), ["Somebody waiting for the tram", "A clerk who waits for the tram", "A lady at the tram stop"][i % 3]!); // prettier-ignore
          }
        }
      }
    for (const e of edges) {
      if (e.bridge) continue;
      const [a, b] = [nodes[e.a]!, nodes[e.b]!];
      const under = (s: number): boolean => e.tunnel !== null && s > e.tunnel[0] * e.long - 6 && s < e.tunnel[1] * e.long + 6; // prettier-ignore
      const yaw = Math.atan2(e.dz, e.dx);
      // At the kerb of an avenue, in the gaps between its trees.
      if (e.cls === "avenue")
        for (const side of [-1, 1])
          for (let s = a.size + 16.75; s < e.long - b.size - 8; s += 11.5) {
            if (under(s)) continue;
            const r = chance.next();
            const q = beside(e, s, side * (e.half + (r < 0.27 ? 0.95 : 0.8)));
            if (r > 0.72 || !free(q.x, q.z, 1.2)) continue;
            if (r < 0.12) {
              clearBay(q.x, q.z, 5.4);
              fast("kiosk", q.x, q.z, 1.1, 0.6, q.yaw - Math.PI / 2);
              const k = beside(e, s + 1.75, side * (e.half + 1.1));
              stay(k.x, k.z, yaw + Math.PI, "A reader of headlines");
            } else if (r < 0.27) fast("column", q.x, q.z, 0.5, 0.5, 0);
            else bit("planter", q.x, q.z, yaw);
          }
      // Before the houses.
      for (const side of [-1, 1])
        for (let s = a.size + 5; s < e.long - b.size - 5; s += chance.between(7, 12)) {
          if (under(s)) continue;
          const q = beside(e, s, side * (e.half + e.pave * 0.84));
          const r = chance.next();
          if (r > (e.cls === "lane" ? 0.36 : e.district === "mount" ? 0.34 : 0.62) || !free(q.x, q.z, 1.1)) continue; // prettier-ignore
          if (r < 0.13 && e.cls !== "lane") {
            bit("bench", q.x, q.z, q.yaw - Math.PI / 2);
            stay(q.x - e.dx * 0.4, q.z - e.dz * 0.4, q.yaw, "A lady on a bench", true);
            if (chance.next() < 0.5) stay(q.x + e.dx * 0.42, q.z + e.dz * 0.42, q.yaw, "A gentleman on a bench", true); // prettier-ignore
          } else if (r < 0.28) bit("bikes", q.x, q.z, yaw);
          else chat(q.x, q.z);
        }
    }
    // Guests of the cafés, who have all day.
    const TABLE = BITS.indexOf("table");
    for (const o of bits) {
      if (o.kind !== TABLE) continue;
      const [c, s] = [Math.cos(-o.yaw) * 0.98, Math.sin(-o.yaw) * 0.98];
      stay(o.x + c, o.z + s, -o.yaw + Math.PI, "A guest at a café table", true);
      stay(o.x - c, o.z - s, -o.yaw, "Another guest at a café table", true);
    }
    for (const q of props)
      if (q.kind === "stall") {
        stay(q.x - 3.1, q.z + 0.6, 0.3, "A stallholder");
        for (let i = 0; i < 2 + (q.seed % 2); i++) stay(q.x - 1.2 + i * 1.2, q.z + 3.8 + (i % 2) * 0.3, -1.57 + chance.between(-0.3, 0.3), ["A customer with exact change", "A lady who only looks", "Somebody who smells a melon"][i]!); // prettier-ignore
      }
    // Lines Square: benches in a ring around the fountain, and everybody who has an appointment there.
    for (let i = 0; i < 8; i++) {
      const turn = (i / 8) * Math.PI * 2 + 0.2;
      const [x, z] = [56 + Math.cos(turn) * 9, 22 + Math.sin(turn) * 8];
      if (!free(x, z, 1)) continue;
      bit("bench", x, z, turn + Math.PI / 2);
      if (i % 3) stay(x, z, turn + Math.PI, "Somebody on a bench at the fountain", true);
    }
    for (let i = 0, n = 0; i < 200 && n < 11; i++) {
      const [x, z] = [chance.between(31, 80), chance.between(8, 44)];
      if (!free(x, z, 1.4) || near(spots, x, z, 4)) continue;
      chat(x, z);
      n++;
    }
    // On the quays they look at ships, or at a float that has not moved since Tuesday.
    for (let i = 0, n = 0; i < 9000 && n < 90; i++) {
      const [x, z] = [chance.between(-260, 270), chance.between(-400, 430)];
      if (this.groundAt(x, z) !== Ground.yard && this.groundAt(x, z) !== Ground.pave) continue;
      const turn = chance.below(8) * (Math.PI / 4);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      if (this.groundAt(x + c * 2.2, z + s * 2.2) !== Ground.water || !free(x, z, 1) || near(spots, x, z, 15)) continue; // prettier-ignore
      stay(x, z, turn, "An angler");
      if (chance.next() < 0.5) stay(x - s * 1.5, z + c * 1.5, turn, "A friend of an angler");
      n++;
    }
    // In the park.
    for (let i = 0, n = 0; i < 400 && n < 16; i++) {
      const [x, z] = spread([chance.between(-150, -102), chance.between(236, 288)]);
      if (this.groundAt(x, z) !== Ground.grass || !free(x, z, 1.6)) continue;
      n++;
      if (n % 2) chat(x, z);
      else {
        const turn = Math.atan2(POND.z - z, POND.x - x);
        bit("bench", x, z, turn - Math.PI / 2);
        stay(x, z, turn, "Somebody in the park", true);
      }
    }
  }
  private green(): void {
    const chance = new Chance(12);
    const { ground, used, trees } = this;
    const grass = (x: number, z: number): boolean => {
      const d = this.district(x, z);
      return d === "mount" || d === "moon" || d === "thumb" || (z > 366 && Math.abs(x + 50) > 12);
    };
    const park = new Uint8Array(WIDE * DEEP);
    for (const o of OPEN) if (o.park) this.fill(o.shape.map(spread), park, 1);
    for (let j = 0; j < DEEP; j++)
      for (let i = 0; i < WIDE; i++) {
        const k = j * WIDE + i;
        if (ground[k] === Ground.yard && this.cover[k] === 0 && (park[k] || grass(X0 + i, Z0 + j)) && !(this.free[k] && !park[k] && Z0 + j < 340 && X0 + i < 270)) ground[k] = Ground.grass; // prettier-ignore
      }
    const tree = (x: number, z: number, size: number, kind: 0 | 1 | 2): void => {
      trees.push({ x, z, size, kind });
      this.solid(x, z, 0.3, 0.3, 0, 0);
      this.box(x, z, 2, 2, 0, (i) => void (used[i] = 1));
    };
    for (let i = 0; i < 5200; i++) {
      const [x, z] = [chance.between(-330, 450), chance.between(-340, 435)];
      const k = at(x, z);
      if (k < 0 || used[k] || this.tall[k]) continue;
      const lawn = ground[k] === Ground.grass;
      if (!lawn && chance.next() > (this.free[k] ? 0.3 : 0.12)) continue;
      if (this.free[k] && !lawn && this.district(x, z) === "fingers") continue;
      if (this.district(x, z) === "fingers" && chance.next() > 0.2) continue;
      if (this.district(x, z) === "thumb" && chance.next() > 0.35) continue;
      if (!this.box(x, z, 1.6, 1.6, 0, (o) => used[o] === 0)) continue;
      const kind = this.district(x, z) === "mount" || z > 366 ? (chance.next() < 0.45 ? 1 : 0) : chance.next() < 0.12 ? 1 : 0; // prettier-ignore
      tree(x, z, chance.between(0.8, 1.35), kind);
    }
  }
  private street(): void {
    const { nodes, edges, trees, lamps, bays } = this;
    const chance = new Chance(5);
    const doors = [...this.places.values()];
    const free = (x: number, z: number, r: number): boolean =>
      doors.every(
        (p) =>
          Math.hypot(p.doorX - x, p.doorZ - z) > r + (p.kind === "phone" ? 0 : Math.min(8, p.hw)),
      ) && // prettier-ignore
      this.ramps.every((p) => Math.hypot(p.x - x, p.z - z) > 14);
    for (const e of edges) {
      const [a, b] = [nodes[e.a]!, nodes[e.b]!];
      const yaw = Math.atan2(e.dz, e.dx);
      const [from, to] = [a.size + 3, e.long - b.size - 3];
      const under = (s: number): boolean => e.tunnel !== null && s > e.tunnel[0] * e.long - 4 && s < e.tunnel[1] * e.long + 4; // prettier-ignore
      const wet = (x: number, z: number): boolean => { const i = at(x, z); return i < 0 || this.deck[i]! > 0; }; // prettier-ignore
      let turn = chance.below(2);
      const gap = e.cls === "avenue" ? 21 : e.cls === "street" ? 25 : 23;
      for (let s = from + 2; s < to; s += gap) {
        const side = turn++ % 2 ? 1 : -1;
        const off = side * (e.half + 0.5);
        const [x, z] = [a.x + e.dx * s - e.dz * off, a.z + e.dz * s + e.dx * off];
        if (under(s)) continue;
        lamps.push({ x, z, dx: e.dz * side, dz: -e.dx * side, kind: e.cls === "avenue" ? 0 : 1 });
      }
      if (e.cls === "avenue" && !e.bridge)
        for (const side of [-1, 1])
          for (let s = from + 8; s < to - 3; s += 11.5) {
            const off = side * (e.half + 1.1);
            const [x, z] = [a.x + e.dx * s - e.dz * off, a.z + e.dz * s + e.dx * off];
            if (wet(x, z) || !free(x, z, 3) || chance.next() < 0.18 || lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 3.5)) continue; // prettier-ignore
            trees.push({ x, z, size: chance.between(0.6, 0.78), kind: 2 });
            this.solid(x, z, 0.22, 0.22, 0, 0);
          }
      // Cars stand half on the pavement.
      if (e.cls !== "lane")
        for (const side of [-1, 1])
          for (let s = from + 5; s < to - 4; s += 7) {
            const off = side * (e.half + (e.cls === "avenue" ? -0.6 : 0.25));
            const [x, z] = [a.x + e.dx * s - e.dz * off, a.z + e.dz * s + e.dx * off];
            if (under(s) || wet(x, z) || !free(x, z, 6)) continue;
            bays.push({ x, z, yaw: side > 0 ? yaw : yaw + Math.PI, edge: e.id, taken: chance.next() < 0.46, rank: false }); // prettier-ignore
          }
    }
    const rank = this.place("rank");
    const e = edges[rank.edge]!;
    const side = Math.sign((rank.x - nodes[e.a]!.x) * -e.dz + (rank.z - nodes[e.a]!.z) * e.dx);
    for (let k = -2; k <= 2; k++) {
      const [cx, cz] = [rank.x + e.dx * k * 5.6 + e.dz * side * 2.6, rank.z + e.dz * k * 5.6 - e.dx * side * 2.6]; // prettier-ignore
      for (let i = bays.length - 1; i >= 0; i--) if (Math.hypot(bays[i]!.x - cx, bays[i]!.z - cz) < 5) bays.splice(i, 1); // prettier-ignore
      bays.push({ x: cx, z: cz, yaw: Math.atan2(e.dz, e.dx) + (side > 0 ? 0 : Math.PI), edge: e.id, taken: true, rank: true }); // prettier-ignore
    }
    void THUMB_BRIDGE;
  }
}
let made: City | null = null;
/** It takes a moment and never changes. */
export const palmouth = (): City => (made ??= new City());
