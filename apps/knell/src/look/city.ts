/** Tolmere, built from the map: every floor, wall and vault stands where the rules say that one can or cannot walk. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { arch as archOutline } from "@vektor/shell/shape";
import { Chance } from "../core/chance";
import { CELL, createGround, DEEP, MIN_X, MIN_Z, WIDE } from "../core/ground";
import { floorOf, inside, LIFTS, type Region, REGIONS, type Style } from "../core/map";
import type { Kit, Model } from "./kit";
import { pointed, TAU } from "./shapes";
import type { Stuff } from "./stuff";

const { min, max, hypot, sin, cos, abs, ceil, round } = Math;

/** A stretch of the edge of a region: from `u0` to `u1` along it, and what lies beyond. */
interface Run {
  u0: number;
  u1: number;
  beyond: Region | null;
}
interface Edge {
  a: V3;
  /** Along it, and into the region. */
  along: readonly [number, number];
  in: readonly [number, number];
  length: number;
  runs: Run[];
}
export interface Lamp {
  x: number;
  y: number;
  z: number;
  colour: V3;
  /** Metres it reaches. */
  reach: number;
  flicker: number;
}
/** The region on top at a place, from the shapes themselves. */
const regionThere = (x: number, z: number): Region | null => {
  for (let i = REGIONS.length - 1; i >= 0; i--) if (inside(REGIONS[i]!, x, z)) return REGIONS[i]!;
  return null;
};
const LIFT = new Set(LIFTS.map((l) => l.id));
/** Their ceilings are level: something opens to their long side. */
const LEVEL = new Set(["back-turn", "lodge-way", "hoist", "west-lift", "crown-lift"]);
/** Narrow, covered and straight: they get a vault along their length. */
export const tunnel = (r: Region): { along: "x" | "z"; spring: number; top: number } | null => {
  if (!r.box || r.ceil === null || LEVEL.has(r.id)) return null;
  const [w, d] = [r.box[2] - r.box[0], r.box[3] - r.box[1]];
  const narrow = r.id === "nave-steps" ? w : min(w, d);
  if (r.style !== "passage" && r.style !== "vault" && r.id !== "nave-steps") return null;
  const along =
    r.id === "nave-steps" ? "z" : r.style === "passage" ? passageAxis(r) : w > d ? "x" : "z";
  const wide = r.style === "passage" ? (along === "x" ? d : w) : narrow;
  const foot = typeof r.y === "number" ? r.y : max(r.y.from, r.y.to);
  const rise = min(wide * 0.7, (r.ceil - foot) * 0.5);
  return { along, spring: r.ceil - rise, top: r.ceil };
};
/** A passage may be wider than long: it leads to where there is something at both ends. */
function passageAxis(r: Region): "x" | "z" {
  const [x0, z0, x1, z1] = r.box!;
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const lies = (dx: number, dz: number): boolean => regionThere(x + dx, z + dz) !== null;
  return lies((x0 - x1) / 2 - 0.3, 0) && lies((x1 - x0) / 2 + 0.3, 0) ? "x" : "z";
}

/** Finds where what lies beyond changes. */
const runsOf = (length: number, at: (u: number) => Region | null | "covered"): Run[] => {
  const runs: Run[] = [];
  const n = max(4, ceil(length / 0.2));
  let from = 0;
  let state = at(length / n / 100);
  for (let i = 1; i <= n; i++) {
    const u = i === n ? length - length / n / 100 : (i / n) * length;
    const next = at(u);
    if (next === state && i < n) continue;
    let end = length;
    if (next !== state) {
      let [low, high] = [((i - 1) / n) * length, u];
      for (let k = 0; k < 12; k++) {
        const mid = (low + high) / 2;
        if (at(mid) === state) low = mid;
        else high = mid;
      }
      end = (low + high) / 2;
    }
    if (state !== "covered" && end - from > 0.02) runs.push({ u0: from, u1: end, beyond: state });
    from = end;
    state = next;
  }
  return runs;
};
function edgesOf(r: Region): Edge[] {
  const lines: { a: readonly [number, number]; b: readonly [number, number] }[] = [];
  const out: Edge[] = [];
  const probe = (x: number, z: number, nx: number, nz: number): Region | null | "covered" => {
    const here = regionThere(x + nx * 0.06, z + nz * 0.06);
    // A passage reaches a little way into a round place: there is a wall above it all the same.
    if (r.disc && here?.style === "passage" && here.ceil !== null) return here;
    if (here !== r) return "covered";
    return regionThere(x - nx * 0.12, z - nz * 0.12);
  };
  if (r.box) {
    const [x0, z0, x1, z1] = r.box;
    lines.push({ a: [x0, z1], b: [x0, z0] }, { a: [x0, z0], b: [x1, z0] }, { a: [x1, z0], b: [x1, z1] }, { a: [x1, z1], b: [x0, z1] }); // prettier-ignore
    for (const { a, b } of lines) {
      const length = hypot(b[0] - a[0], b[1] - a[1]);
      const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length] as const;
      // Going round this way the inside is on the right.
      const into = [-along[1], along[0]] as const;
      const runs = runsOf(length, (u) => probe(a[0] + along[0] * u, a[1] + along[1] * u, into[0], into[1])); // prettier-ignore
      out.push({ a: [a[0], 0, a[1]], along, in: into, length, runs });
    }
    return out;
  }
  const [x, z, radius] = r.disc!;
  const length = TAU * radius;
  const at = (u: number): V3 => {
    const t = u / radius;
    return [x + sin(t) * radius, 0, z - cos(t) * radius];
  };
  const runs = runsOf(length, (u) => {
    const [px, , pz] = at(u);
    return probe(px, pz, (x - px) / radius, (z - pz) / radius);
  });
  // It goes round: what lies at its beginning may have begun at its end.
  if (runs.length > 1 && runs[0]!.beyond === runs.at(-1)!.beyond && runs[0]!.u0 === 0)
    runs.at(-1)!.u1 = length + runs.shift()!.u1;
  // Straight pieces: an opening is one, a wall as many as look round.
  for (const run of runs) {
    const n = run.beyond && !run.beyond.pit ? 1 : max(1, round((run.u1 - run.u0) / 1.5));
    for (let i = 0; i < n; i++) {
      const [p, q] = [i, i + 1].map((k) => at(run.u0 + ((run.u1 - run.u0) * k) / n)) as [V3, V3];
      const l = hypot(q[0] - p[0], q[2] - p[2]);
      const along = [(q[0] - p[0]) / l, (q[2] - p[2]) / l] as const;
      out.push({ a: p, along, in: [-along[1], along[0]], length: l, runs: [{ u0: 0, u1: l, beyond: run.beyond }] }); // prettier-ignore
    }
  }
  return out;
}

/** A wall seen from inside: u along it, h up, d out of it into the region. */
export class Face {
  constructor(private readonly edge: Edge) {}
  at(u: number, h: number, d = 0): V3 {
    const { a, along, in: into } = this.edge;
    return [a[0] + along[0] * u + into[0] * d, h, a[2] + along[1] * u + into[1] * d];
  }
  get out(): V3 {
    return [this.edge.in[0], 0, this.edge.in[1]];
  }
  get side(): V3 {
    return [this.edge.along[0], 0, this.edge.along[1]];
  }
}

const HIGH: Partial<Record<Style, number>> = { stair: 13, lane: 9, square: 9.5, terrace: 9, yard: 10.5, court: 11, garden: 7.2, belfry: 1.35, basin: 14, water: 14 }; // prettier-ignore

export class City {
  readonly lamps: Lamp[] = [];
  /** Where weed, rubble and other small things may lie: along walls. */
  readonly corners: { x: number; y: number; z: number; nx: number; nz: number; region: Region }[] =
    [];
  readonly chance = new Chance(77);
  constructor(
    readonly kit: Kit,
    readonly s: Stuff,
  ) {}

  /** One region after the other; the caller lets the page breathe in between. */
  *build(modelOf: (r: Region) => Model): Generator<void> {
    for (const r of REGIONS) {
      const m = modelOf(r);
      for (const edge of edgesOf(r)) this.edge(m, r, edge);
      this.roof(m, r);
      yield;
    }
    yield* this.floors(modelOf);
  }

  private wallOf(r: Region): [wall: MaterialId, trim: MaterialId] {
    const { s } = this;
    switch (r.district) {
      case "sluice":
        return [r.style === "basin" || r.style === "water" ? s.dark : s.brickDark, s.dark];
      case "garth":
        return [r.style === "books" ? s.stone : s.pale, s.trim];
      case "nave":
        return [r.style === "vault" ? s.brickDark : s.stone, s.trim];
      case "crown":
        return [s.pale, s.trim];
      default:
        return [r.style === "vault" ? s.brick : s.stone, s.trim];
    }
  }
  topOf(r: Region): number {
    const foot = typeof r.y === "number" ? r.y : max(r.y.from, r.y.to);
    if (r.id === "ramp" || r.id === "landing") return 37.2;
    return r.ceil ?? foot + (HIGH[r.style] ?? 8);
  }

  private edge(m: Model, r: Region, e: Edge): void {
    const face = new Face(e);
    const [wall, trim] = this.wallOf(r);
    const top = this.topOf(r);
    const flat = m.flat(wall);
    const own = tunnel(r);
    const floorAt = (u: number): number => {
      const [x, , z] = face.at(u, 0);
      return floorOf(r, x, z);
    };
    for (const { u0, u1, beyond } of e.runs) {
      const [f0, f1] = [floorAt(u0), floorAt(u1)];
      if (!beyond) {
        // Along a tunnel the vault begins at its springing.
        const along = own && (own.along === "x" ? abs(e.along[0]) > 0.5 : abs(e.along[1]) > 0.5);
        const high = along ? own.spring : top;
        flat.face(
          [face.at(u0, f0 - 0.4), face.at(u1, f1 - 0.4), face.at(u1, high), face.at(u0, high)],
          face.out,
        );
        if (r.pit && r.id !== "basin") continue;
        for (let u = u0 + 0.5; u < u1; u += 1.1) {
          const [x, , z] = face.at(u, 0, 0.3);
          this.corners.push({ x, y: floorAt(u), z, nx: e.in[0], nz: e.in[1], region: r });
        }
        this.dress(m, r, face, u0, u1, f0, f1, high, trim, wall);
        continue;
      }
      const theirs = floorOf(beyond, ...this.level(face.at((u0 + u1) / 2, 0, -0.12)));
      const mine = (f0 + f1) / 2;
      // Up to a higher floor beyond.
      if (theirs > mine + 0.12 && !LIFT.has(beyond.id))
        flat.face([face.at(u0, f0 - 0.4), face.at(u1, f1 - 0.4), face.at(u1, theirs), face.at(u0, theirs)], face.out); // prettier-ignore
      if (r.pit || beyond.pit) continue;
      const over = this.topOf(beyond);
      if (beyond.ceil === null && r.ceil === null) continue;
      if (beyond.ceil === null && over > top - 0.1) {
        // Out into the open: an arch, when this is a passage.
        continue;
      }
      if (over > top - 0.1 && !tunnel(beyond)) continue;
      const mouth = tunnel(beyond);
      if (mouth) this.mouth(m, face, u0, u1, max(theirs, mine), mouth.spring, mouth.top, max(top, mouth.top), wall, trim, own === null); // prettier-ignore
      else if (top > over + 0.1) flat.face([face.at(u0, over), face.at(u1, over), face.at(u1, top), face.at(u0, top)], face.out); // prettier-ignore
    }
  }
  private level([x, , z]: V3): [number, number] {
    return [x, z];
  }
  /** A pointed arch in a wall: what is above it, and its moulding. */
  private mouth(
    m: Model,
    f: Face,
    u0: number,
    u1: number,
    foot: number,
    spring: number,
    apex: number,
    top: number,
    wall: MaterialId,
    trim: MaterialId,
    moulded: boolean,
  ): void {
    // prettier-ignore
    const flat = m.flat(wall);
    const n = 14;
    const h = (t: number): number => spring + (apex - spring) * pointed(t * 2 - 1);
    const u = (t: number): number => u0 + (u1 - u0) * t;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      flat.face([f.at(u(a), h(a)), f.at(u(b), h(b)), f.at(u(b), top), f.at(u(a), top)], f.out);
    }
    if (!moulded) return;
    // Three rolls around it, each a little further back.
    const rolls = m.round(trim);
    for (const [grow, r] of [
      [0.1, 0.13],
      [0.36, 0.09],
    ] as const) {
      const w = (u1 - u0) / 2;
      const [mid, big] = [(u0 + u1) / 2, w + grow];
      const path: V3[] = [f.at(mid - big, foot - 0.1, 0.02), f.at(mid - big, spring, 0.02)];
      for (let i = 1; i < 16; i++) {
        const t = i / 8 - 1;
        path.push(f.at(mid + big * t, spring + (apex - spring + grow) * pointed(t), 0.02));
      }
      path.push(f.at(mid + big, spring, 0.02), f.at(mid + big, foot - 0.1, 0.02));
      rolls.pipe(path, r, 7);
    }
    for (const k of [u0 - 0.24, u1 + 0.24]) this.on(m.flat(trim), f, k - 0.3, k + 0.3, spring - 0.12, spring + 0.1, 0.24); // prettier-ignore
  }
  /** A box that stands out of a wall. */
  private on(
    into: ReturnType<Model["flat"]>,
    f: Face,
    u0: number,
    u1: number,
    h0: number,
    h1: number,
    d: number,
  ): void {
    // prettier-ignore
    const at = f.at((u0 + u1) / 2, (h0 + h1) / 2, d / 2 - 0.05);
    const [sx, , sz] = f.side;
    into.box(at, [(u1 - u0) / 2, (h1 - h0) / 2, d / 2 + 0.05], 0.025, Math.atan2(-sz, sx));
  }
  /** A window with a pointed or straight top. */
  private window(
    m: Model,
    f: Face,
    u: number,
    h: number,
    w: number,
    high: number,
    glass: MaterialId,
    trim: MaterialId,
    church: boolean,
  ): void {
    // prettier-ignore
    const outline = church ? archOutline(u, h, w, h + high * 0.58, h + high, 6) : [[u + w / 2, h], [u + w / 2, h + high], [u - w / 2, h + high], [u - w / 2, h]] as const; // prettier-ignore
    m.flat(glass).face(
      outline.map(([a, b]) => f.at(a, b, 0.03)),
      f.out,
    );
    const path = outline.map(([a, b]) => f.at(a, b, 0.05));
    m.round(trim).pipe([...path, path[0]!], church ? 0.1 : 0.07, 5);
    if (church) {
      m.round(trim).pipe([f.at(u, h, 0.05), f.at(u, h + high * 0.74, 0.05)], 0.05, 5);
      for (const k of [-1, 1]) {
        const c = Array.from({ length: 9 }, (_, i): V3 => {
          const a = (i / 8) * Math.PI;
          return f.at(u + k * (w / 4) - cos(a) * (w / 4), h + high * 0.52 + sin(a) * w * 0.3, 0.05);
        });
        m.round(trim).pipe(c, 0.045, 5);
      }
    } else {
      m.round(trim).pipe([f.at(u, h, 0.05), f.at(u, h + high, 0.05)], 0.03, 4);
      m.round(trim).pipe(
        [f.at(u - w / 2, h + high * 0.6, 0.05), f.at(u + w / 2, h + high * 0.6, 0.05)],
        0.03,
        4,
      );
    }
    this.on(m.flat(trim), f, u - w / 2 - 0.12, u + w / 2 + 0.12, h - 0.16, h, 0.2);
  }

  private dress(
    m: Model,
    r: Region,
    f: Face,
    u0: number,
    u1: number,
    f0: number,
    f1: number,
    high: number,
    trim: MaterialId,
    wall: MaterialId,
  ): void {
    // prettier-ignore
    const { s, chance } = this;
    const wide = u1 - u0;
    const foot = max(f0, f1);
    const level = abs(f0 - f1) < 0.05;
    const flat = m.flat(trim);
    if (level && r.style !== "belfry" && !(r.style === "passage")) this.on(m.flat(wall), f, u0, u1, foot - 0.3, foot + 0.32, 0.13); // prettier-ignore
    switch (r.style) {
      case "lane":
      case "square":
      case "terrace":
        if (r.id.endsWith("steps")) return this.top(m, f, u0, u1, high, trim);
        return this.houses(m, f, u0, u1, foot, high);
      case "stair":
      case "yard":
      case "court": {
        // Pieces of a round wall: every third a pier, blind arches between.
        const n = max(1, round(wide / 4.4));
        for (let i = 0; i <= n; i++) {
          if (r.disc && (i > 0 || round(f.at(0, 0)[0] * 3) % 3 !== 0)) continue;
          const u = u0 + (wide * i) / n;
          this.on(m.flat(wall), f, u - 0.42, u + 0.42, foot - 0.3, high - 1.6, 0.42);
          this.on(flat, f, u - 0.5, u + 0.5, high - 1.7, high - 1.45, 0.52);
        }
        if (wide > 3)
          for (let i = 0; i < n; i++) {
            const u = u0 + (wide * (i + 0.5)) / n;
            this.window(m, f, u, foot + 3.6, min(1.5, wide / n - 1.4), 3.8, (chance.next() < 0.22 ? s.glassWarm : s.pane), trim, true); // prettier-ignore
          }
        return this.top(m, f, u0, u1, high, trim);
      }
      case "garden":
        return;
      case "walk":
      case "chapel":
      case "books": {
        if (wide < 2.2 || high - foot < 3.6) return;
        const n = max(1, round(wide / 4.2));
        const tall = min(3.4, (high - foot) * 0.46);
        for (let i = 0; i <= n; i++) {
          const u = min(u1 - 0.3, max(u0 + 0.3, u0 + (wide * i) / n));
          this.on(flat, f, u - 0.2, u + 0.2, foot, high - 0.1, 0.2);
        }
        if (r.district !== "sluice")
          for (let i = 0; i < n; i++) if (chance.next() < 0.7) this.window(m, f, u0 + (wide * (i + 0.5)) / n, foot + (high - foot) * 0.36, 1.15, tall, (chance.next() < 0.2 ? s.glassWarm : s.glass), trim, true); // prettier-ignore
        return;
      }
      case "nave":
      case "choir": {
        if (wide < 3) return;
        const step = r.style === "nave" ? 8 : 5.6;
        const n = max(1, round(wide / step));
        for (let i = 0; i <= n; i++) {
          const u = min(u1 - 0.4, max(u0 + 0.4, u0 + (wide * i) / n));
          m.round(trim).pipe([f.at(u, foot, 0.1), f.at(u, high - 6, 0.1)], 0.3, 9);
          for (const k of [-0.32, 0.32])
            m.round(trim).pipe([f.at(u + k, foot, 0), f.at(u + k, high - 6, 0)], 0.17, 7);
          this.on(flat, f, u - 0.6, u + 0.6, foot, foot + 0.6, 0.6);
        }
        const tall = r.style === "nave" ? 5.4 : 10;
        for (let i = 0; i < n; i++) {
          const u = u0 + (wide * (i + 0.5)) / n;
          this.window(m, f, u, foot + (r.style === "nave" ? 3.6 : 5), r.style === "nave" ? 2.4 : 2.7, tall, (chance.next() < 0.16 ? s.glassWarm : s.glass), trim, true); // prettier-ignore
        }
        this.on(flat, f, u0, u1, foot + 2.8, foot + 3, 0.16);
        return;
      }
      case "gears":
      case "rope": {
        const n = max(1, round(wide / 4));
        for (let i = 0; i <= n; i++) {
          const u = min(u1 - 0.2, max(u0 + 0.2, u0 + (wide * i) / n));
          this.on(m.flat(s.timberDark), f, u - 0.2, u + 0.2, foot, high, 0.3);
          if (i < n && r.id !== "crown-lift")
            m.flat(s.timberDark).face([f.at(u + 0.2, foot + 0.3, 0.12), f.at(u + 0.5, foot + 0.3, 0.12), f.at(u + wide / n - 0.2, high - 0.3, 0.12), f.at(u + wide / n - 0.5, high - 0.3, 0.12)], f.out); // prettier-ignore
        }
        if (r.style === "gears" && r.id !== "crown-lift")
          for (let i = 0; i < n; i++) if (chance.next() < 0.6) this.window(m, f, u0 + (wide * (i + 0.5)) / n, foot + 4.2, 1.3, 3.4, s.glassWarm, trim, true); // prettier-ignore
        return;
      }
      case "basin":
      case "water":
        if (r.id === "basin") {
          for (const h of [-2, 3]) this.on(flat, f, u0, u1, h, h + 0.35, 0.3);
          if (round(f.at(0, 0)[2]) % 2) this.on(m.flat(wall), f, u0, u0 + 0.7, -7.4, 8, 0.4);
        }
        return this.top(m, f, u0, u1, high, trim);
      case "belfry":
        this.top(m, f, u0, u1, high, trim);
        return;
      default:
    }
  }
  /** The top of a wall that stands in the open: a thick coping. */
  private top(m: Model, f: Face, u0: number, u1: number, high: number, trim: MaterialId): void {
    const flat = m.flat(trim);
    flat.face(
      [f.at(u0, high), f.at(u1, high), f.at(u1, high, -1.4), f.at(u0, high, -1.4)],
      [0, 1, 0],
    );
    this.on(flat, f, u0, u1, high - 0.3, high + 0.06, 0.22);
    flat.face([f.at(u0, high, -1.4), f.at(u1, high, -1.4), f.at(u1, high - 6, -1.4), f.at(u0, high - 6, -1.4)], f.out.map((v) => -v) as unknown as V3); // prettier-ignore
  }
  /** Narrow houses, one beside the other. */
  private houses(m: Model, f: Face, u0: number, u1: number, foot: number, least: number): void {
    const { s, chance } = this;
    const n = max(1, round((u1 - u0) / 5.6));
    for (let i = 0; i < n; i++) {
      const [a, b] = [u0 + ((u1 - u0) * i) / n, u0 + ((u1 - u0) * (i + 1)) / n];
      const high = least - 2.2 + chance.next() * 4.4;
      const lime = s.render[chance.below(s.render.length)]!;
      const wide = b - a;
      const body = m.flat(lime);
      const d = 0.06 + chance.next() * 0.1;
      // The front over the wall, and a jetty over that.
      const jetty = chance.next() < 0.5 ? 0.28 : 0;
      this.on(body, f, a, b, foot + 0.3, foot + 3.1, d);
      this.on(body, f, a, b, foot + 3.1, high, d + jetty);
      if (jetty)
        for (let k = 0; k <= 3; k++) {
          const u = a + 0.2 + ((wide - 0.4) * k) / 3;
          this.on(
            m.flat(s.timberDark),
            f,
            u - 0.09,
            u + 0.09,
            foot + 2.86,
            foot + 3.12,
            d + jetty + 0.1,
          );
        }
      else this.on(m.flat(s.trim), f, a, b, foot + 3.02, foot + 3.18, d + 0.08);
      // Roof: from the eaves up and away.
      const deep = 3.4;
      const rise = 2.2 + chance.next() * 1.4;
      const e = d + jetty + 0.4;
      const roof = m.flat(s.slate);
      const ridge = high + rise;
      if (chance.next() < 0.45 && wide > 3) {
        // Its gable to the street.
        const mid = (a + b) / 2;
        body.face(
          [f.at(a, high, d + jetty), f.at(b, high, d + jetty), f.at(mid, ridge, d + jetty)],
          f.out,
        );
        roof.face([f.at(a - 0.15, high - 0.2, e), f.at(mid, ridge + 0.1, e), f.at(mid, ridge + 0.1, -deep), f.at(a - 0.15, high - 0.2, -deep)], [-f.side[0], 1, -f.side[2]]); // prettier-ignore
        roof.face([f.at(b + 0.15, high - 0.2, e), f.at(mid, ridge + 0.1, e), f.at(mid, ridge + 0.1, -deep), f.at(b + 0.15, high - 0.2, -deep)], [f.side[0], 1, f.side[2]]); // prettier-ignore
        m.round(s.timberDark).pipe([f.at(a - 0.1, high - 0.2, e), f.at(mid, ridge + 0.08, e), f.at(b + 0.1, high - 0.2, e)], 0.09, 5); // prettier-ignore
      } else {
        roof.face([f.at(a, high - 0.1, e), f.at(b, high - 0.1, e), f.at(b, ridge, -deep + 1), f.at(a, ridge, -deep + 1)], [f.out[0], 1.4, f.out[2]]); // prettier-ignore
        this.on(m.flat(s.timberDark), f, a, b, high - 0.22, high - 0.06, e + 0.03);
      }
      if (chance.next() < 0.6) {
        const c = f.at(a + wide * (0.25 + chance.next() * 0.5), ridge, -1.2);
        m.flat(s.brick).box(
          [c[0], c[1], c[2]],
          [0.4, 1.1, 0.4],
          0.03,
          Math.atan2(-f.side[2], f.side[0]),
        );
      }
      // Windows and a door.
      const across = max(1, round(wide / 2.1));
      const floors = high - foot > 8.4 ? 2 : 1;
      for (let k = 0; k < across; k++) {
        const u = a + (wide * (k + 0.5)) / across;
        const glass = (): MaterialId => (chance.next() < 0.16 ? s.lit : s.pane);
        const lower = new Lifted(f, d + 0.02);
        const upper = new Lifted(f, d + jetty + 0.02);
        if (k === 0 && chance.next() < 0.75) {
          this.on(m.flat(s.timberDark), lower, u - 0.55, u + 0.55, foot + 0.02, foot + 2.2, 0.05);
          m.round(s.trim).pipe([lower.at(u - 0.62, foot, 0.05), lower.at(u - 0.62, foot + 2.2, 0.05), lower.at(u, foot + 2.55, 0.05), lower.at(u + 0.62, foot + 2.2, 0.05), lower.at(u + 0.62, foot, 0.05)], 0.1, 6); // prettier-ignore
        } else this.window(m, lower, u, foot + 1.05, 0.85, 1.35, glass(), s.trim, false);
        for (let j = 0; j < floors; j++) this.window(m, upper, u, foot + 3.9 + j * 2.6, 0.8, 1.5, glass(), s.trim, false); // prettier-ignore
      }
    }
  }

  // ---------------------------------------------------------------- above

  private roof(m: Model, r: Region): void {
    if (r.ceil === null || r.pit) return;
    const { s } = this;
    const own = tunnel(r);
    const [stone] = this.wallOf(r);
    if (own) {
      const [x0, z0, x1, z1] = r.box!;
      const n = 14;
      const [a0, a1, c0, c1] = own.along === "x" ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
      const row = (a: number, up = 0): V3[] =>
        Array.from({ length: n + 1 }, (_, i): V3 => {
          const c = c0 + ((c1 - c0) * i) / n;
          const h = own.spring + (own.top - own.spring) * pointed((i / n) * 2 - 1) + up;
          return own.along === "x" ? [a, h, c] : [c, h, a];
        });
      const [p, q] = own.along === "x" ? [row(a1), row(a0)] : [row(a0), row(a1)];
      m.round(stone).grid([p, q]);
      // Dark above it, so that no sun falls in.
      m.flat(s.black).face([[x0, r.ceil + 0.3, z0], [x1, r.ceil + 0.3, z0], [x1, r.ceil + 0.3, z1], [x0, r.ceil + 0.3, z1]], [0, 1, 0]); // prettier-ignore
      const length = a1 - a0;
      const ribs = max(1, round(length / 4));
      if (length > 5)
        for (let i = 1; i < ribs; i++) m.round(s.trim).pipe(row(a0 + (length * i) / ribs, -0.04), 0.14, 6); // prettier-ignore
      return;
    }
    this.lid(m, r, r.ceil + 0.35);
    if (r.disc) return;
    const [x0, z0, x1, z1] = r.box!;
    if (r.style === "nave") return this.nave(m, r);
    if (r.style === "choir") {
      this.hall(m, r, 12, 26, x0, x1, stone, 5.6);
      return;
    }
    if (r.style === "cistern") return this.groin(m, r, -87, -95, 6, 6, -2.4, 1.6, s.brickDark);
    if (r.style === "chapel") {
      const foot = floorOf(r, x0, z0);
      const [nx, nz] = [max(1, round((x1 - x0) / 6)), max(1, round((z1 - z0) / 6))];
      return this.groin(m, r, x0, z0, (x1 - x0) / nx, (z1 - z0) / nz, r.ceil - min(3, (r.ceil - foot) * 0.45), r.ceil, stone); // prettier-ignore
    }
    if (r.style === "walk") {
      // Beams across the walk; the garden's side is open.
      const [gx0, gz0, gx1, gz1] = [39, -97, 73, -67];
      this.under(m, [[x0, z0, x1, gz0], [x0, gz1, x1, z1], [x0, gz0, gx0, gz1], [gx1, gz0, x1, gz1]], r.ceil, s.timber); // prettier-ignore
      const beam = m.flat(s.timberDark);
      for (let x = x0 + 1.7; x < x1; x += 3.4) for (const [a, b] of [[z0, gz0], [gz1, z1]] as const) beam.box([x, r.ceil - 0.2, (a + b) / 2], [0.16, 0.2, (b - a) / 2], 0.02); // prettier-ignore
      for (let z = gz0 + 1.7; z < gz1; z += 3.4) for (const [a, b] of [[x0, gx0], [gx1, x1]] as const) beam.box([(a + b) / 2, r.ceil - 0.2, z], [(b - a) / 2, 0.2, 0.16], 0.02); // prettier-ignore
      this.arcade(m);
      return;
    }
    this.under(m, [[x0, z0, x1, z1]], r.ceil, s.timber);
    if (LIFT.has(r.id)) return;
    const beam = m.flat(s.timberDark);
    const wideX = x1 - x0 > z1 - z0;
    const long = wideX ? x1 - x0 : z1 - z0;
    const n = round(long / 3.6);
    for (let i = 0; i <= n; i++) {
      const a = (wideX ? x0 : z0) + 0.2 + ((long - 0.4) * i) / n;
      const h = r.style === "books" || r.style === "gears" ? 0.32 : 0.2;
      const at: V3 = wideX ? [a, r.ceil - h, (z0 + z1) / 2] : [(x0 + x1) / 2, r.ceil - h, a];
      beam.box(at, wideX ? [0.2, h, (z1 - z0) / 2] : [(x1 - x0) / 2, h, 0.2], 0.03);
      if (r.style !== "books") continue;
      // Trusses under the roof of the library.
      const span = (z1 - z0) / 2;
      for (const k of [-1, 1]) m.round(s.timberDark).pipe([[a, r.ceil - 4, (z0 + z1) / 2 + k * span], [a, r.ceil - 0.4, (z0 + z1) / 2 + k * span * 0.35]], 0.18, 6); // prettier-ignore
    }
  }
  /** Keeps the sun out. */
  private lid(m: Model, r: Region, y: number): void {
    const [x0, z0, x1, z1] = r.box ?? [r.disc![0] - r.disc![2], r.disc![1] - r.disc![2], r.disc![0] + r.disc![2], r.disc![1] + r.disc![2]]; // prettier-ignore
    if (r.id === "walk") {
      const roof = m.flat(this.s.slate);
      // Lean-to roofs, high at the outside.
      const [gx0, gz0, gx1, gz1] = [39, -97, 73, -67];
      const [low, high] = [y + 0.7, y + 3.2];
      const o: V3[] = [
        [x0, high, z0],
        [x1, high, z0],
        [x1, high, z1],
        [x0, high, z1],
      ];
      const i: V3[] = [
        [gx0, low, gz0],
        [gx1, low, gz0],
        [gx1, low, gz1],
        [gx0, low, gz1],
      ];
      for (let k = 0; k < 4; k++)
        roof.face([o[k]!, o[(k + 1) % 4]!, i[(k + 1) % 4]!, i[k]!], [0, 1, 0]);
      return;
    }
    m.flat(this.s.black).face([[x0 - 0.5, y, z0 - 0.5], [x1 + 0.5, y, z0 - 0.5], [x1 + 0.5, y, z1 + 0.5], [x0 - 0.5, y, z1 + 0.5]], [0, 1, 0]); // prettier-ignore
  }
  private under(
    m: Model,
    boxes: readonly (readonly [number, number, number, number])[],
    y: number,
    stuff: MaterialId,
  ): void {
    // prettier-ignore
    for (const [x0, z0, x1, z1] of boxes) m.flat(stuff).face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, -1, 0]); // prettier-ignore
  }
  /** Vaults that cross, bay by bay, with ribs on their edges. */
  private groin(
    m: Model,
    r: Region,
    ox: number,
    oz: number,
    sx: number,
    sz: number,
    spring: number,
    top: number,
    stuff: MaterialId,
  ): void {
    // prettier-ignore
    const [x0, z0, x1, z1] = r.box!;
    const n = 8;
    const h = (x: number, z: number): number => {
      const [u, v] = [(((x - ox) / sx) % 1) * 2 - 1, (((z - oz) / sz) % 1) * 2 - 1];
      return spring + (top - spring) * max(pointed(u), pointed(v));
    };
    const cuts = (a: number, b: number, o: number, s: number): number[] => {
      const out = [a];
      for (let i = Math.floor(((a - o) / s) * n) + 1; o + (i * s) / n < b - 0.01; i++) if (o + (i * s) / n > a + 0.01) out.push(o + (i * s) / n); // prettier-ignore
      return [...out, b];
    };
    const e = 1e-4;
    const [xs, zs] = [cuts(x0, x1, ox, sx), cuts(z0, z1, oz, sz)];
    const mesh = m.round(stuff);
    for (let i = 1; i < xs.length; i++)
      for (let k = 1; k < zs.length; k++) {
        const [a, b, c, d] = [xs[i - 1]!, xs[i]!, zs[k - 1]!, zs[k]!];
        mesh.face([[a, h(a + e, c + e), c], [b, h(b - e, c + e), c], [b, h(b - e, d - e), d], [a, h(a + e, d - e), d]], [0, -1, 0]); // prettier-ignore
      }
    // Ribs from foot to foot, over the crossing.
    const ribs = m.round(this.s.trim);
    const rib = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      of: (t: number) => number,
    ): void => {
      const path: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
        if (x < x0 - 0.01 || x > x1 + 0.01 || z < z0 - 0.01 || z > z1 + 0.01) continue;
        path.push([x, spring + (top - spring) * of(t * 2 - 1) - 0.05, z]);
      }
      if (path.length > 2) ribs.pipe(path, 0.12, 6);
    };
    for (let x = ox; x < x1 - 0.1; x += sx)
      for (let z = oz; z < z1 - 0.1; z += sz) {
        rib(x, z, x + sx, z + sz, pointed);
        rib(x + sx, z, x, z + sz, pointed);
        if (x > x0 + 0.5) rib(x, z, x, z + sz, pointed);
        if (z > z0 + 0.5) rib(x, z, x + sx, z, pointed);
      }
  }
  /** One great pointed vault along z, with ribs. */
  private hall(
    m: Model,
    r: Region,
    spring: number,
    top: number,
    x0: number,
    x1: number,
    stuff: MaterialId,
    step: number,
  ): void {
    // prettier-ignore
    const [, z0, , z1] = r.box!;
    const n = 20;
    const row = (z: number, down = 0): V3[] =>
      Array.from({ length: n + 1 }, (_, i): V3 => [x0 + ((x1 - x0) * i) / n, spring + (top - spring) * pointed((i / n) * 2 - 1) - down, z]); // prettier-ignore
    m.round(stuff).grid([row(z1), row(z0)]);
    const ribs = round((z1 - z0) / step);
    for (let i = 0; i <= ribs; i++)
      m.round(this.s.trim).pipe(row(z0 + ((z1 - z0) * i) / ribs, 0.08), 0.3, 7);
    m.round(this.s.trim).pipe(
      [
        [(x0 + x1) / 2, top - 0.1, z0],
        [(x0 + x1) / 2, top - 0.1, z1],
      ],
      0.22,
      7,
    );
  }
  /** Three aisles: a high one between two low ones, arches on the piers, windows over them. */
  private nave(m: Model, r: Region): void {
    if (r.id !== "nave") return;
    const { s } = this;
    const [x0, z0, x1, z1] = r.box!;
    const [a, b] = [-12, 5];
    this.hall(m, r, 17, 26, a, b, s.stone, 8);
    this.hall(m, r, 9, 14, x0, a, s.stone, 8);
    this.hall(m, r, 9, 14, b, x1, s.stone, 8);
    const flat = m.flat(s.stone);
    const round8 = m.round(s.trim);
    const piers = [z1 + 5, ...Array.from({ length: 7 }, (_, i) => -117 - i * 8), z0 - 3];
    for (const x of [a, b])
      for (let i = 1; i < piers.length; i++) {
        const [p, q] = [min(z1, piers[i - 1]!), max(z0, piers[i]!)];
        const n = 12;
        const h = (z: number): number => {
          const t = ((z - piers[i]!) / (piers[i - 1]! - piers[i]!)) * 2 - 1;
          return 8 + 4.6 * pointed(t);
        };
        for (const side of [-1, 1])
          for (let k = 0; k < n; k++) {
            const [c, d] = [q + ((p - q) * k) / n, q + ((p - q) * (k + 1)) / n];
            const X = x + side * 0.7;
            flat.face(
              [
                [X, h(c), c],
                [X, h(d), d],
                [X, 18, d],
                [X, 18, c],
              ],
              [side, 0, 0],
            );
            if (side > 0) flat.face([[x - 0.7, h(c), c], [x + 0.7, h(c), c], [x + 0.7, h(d), d], [x - 0.7, h(d), d]], [0, -1, 0]); // prettier-ignore
          }
        const line = Array.from({ length: 15 }, (_, k): V3 => {
          const z = q + ((p - q) * k) / 14;
          return [x, h(z) - 0.02, z];
        });
        for (const side of [-0.62, 0, 0.62])
          round8.pipe(
            line.map(([u, v, w]): V3 => [u + side, v, w]),
            0.17,
            6,
          );
        // Light from above.
        if (p - q > 6)
          for (const side of [-1, 1]) {
            const f = new Face({ a: [x + side * 0.7, 0, side > 0 ? q : p], along: [0, side], in: [side, 0], length: p - q, runs: [] }); // prettier-ignore
            if ((x === a) === side > 0) this.window(m, f, (p - q) / 2, 13.2, 2.2, 3.6, s.glass, s.trim, true); // prettier-ignore
          }
      }
    for (const x of [a, b])
      for (const side of [-1, 1])
        round8.pipe(
          [
            [x + side * 0.72, 12.75, z0],
            [x + side * 0.72, 12.75, z1],
          ],
          0.12,
          6,
        );
  }
  /** The arches between the walk and the garden. */
  private arcade(m: Model): void {
    const { s } = this;
    const [x0, z0, x1, z1] = [39, -97, 73, -67];
    const flat = m.flat(s.pale);
    const run = (from: V3, to: V3, count: number, gapFrom: number, gapTo: number): void => {
      const l = hypot(to[0] - from[0], to[2] - from[2]);
      const [ux, uz] = [(to[0] - from[0]) / l, (to[2] - from[2]) / l];
      const at = (u: number, h: number, d: number): V3 => [from[0] + ux * u - uz * d, h, from[2] + uz * u + ux * d]; // prettier-ignore
      const step = l / count;
      let i = 0;
      while (i < count) {
        // Where no column stands the arch spans two bays or more.
        const wide = i >= gapFrom && i < gapTo ? gapTo - gapFrom : 1;
        const [u0, u1] = [i * step, (i + wide) * step];
        const n = 10;
        const h = (t: number): number => 7 + (wide > 1 ? 1.9 : 1.5) * pointed(t * 2 - 1);
        for (let k = 0; k < n; k++) {
          const [a, b] = [k / n, (k + 1) / n];
          const [p, q] = [u0 + (u1 - u0) * a, u0 + (u1 - u0) * b];
          for (const d of [-0.26, 0.26]) flat.face([at(p, h(a), d), at(q, h(b), d), at(q, 10.6, d), at(p, 10.6, d)], [-uz * d, 0, ux * d]); // prettier-ignore
          flat.face(
            [at(p, h(a), -0.26), at(q, h(b), -0.26), at(q, h(b), 0.26), at(p, h(a), 0.26)],
            [0, -1, 0],
          );
        }
        const path = Array.from({ length: 13 }, (_, k): V3 =>
          at(u0 + ((u1 - u0) * k) / 12, h(k / 12), 0),
        );
        for (const d of [-0.24, 0.24]) m.round(s.trim).pipe(path.map(([x, y, z]): V3 => [x - uz * d, y, z + ux * d]), 0.09, 6); // prettier-ignore
        i += wide;
      }
      flat.face(
        [at(0, 10.6, -0.3), at(l, 10.6, -0.3), at(l, 10.6, 0.3), at(0, 10.6, 0.3)],
        [0, 1, 0],
      );
      for (const d of [-0.3, 0.3]) m.round(s.trim).pipe([at(0, 10.6, d), at(l, 10.6, d)], 0.12, 6);
    };
    run([x0, 0, z0], [x1, 0, z0], 10, 4, 6);
    run([x0, 0, z1], [x1, 0, z1], 10, 4, 6);
    run([x0, 0, z0], [x0, 0, z1], 9, 3, 6);
    run([x1, 0, z0], [x1, 0, z1], 9, 3, 6);
    for (const x of [x0, x1])
      for (const z of [z0, z1]) m.flat(s.pale).box([x, 7.3, z], [0.45, 3.4, 0.45], 0.04);
  }

  // ---------------------------------------------------------------- below

  /** Floors, out of the same cells that the rules walk on. */
  private *floors(modelOf: (r: Region) => Model): Generator<void> {
    const own = createGround().regions;
    // One cell further than the edge, or a slit of nothing would show at the walls.
    const cells = own.slice();
    for (let o = WIDE; o < cells.length - WIDE; o++) {
      if (own[o] !== 255) continue;
      for (const k of [1, -1, WIDE, -WIDE, WIDE + 1, WIDE - 1, 1 - WIDE, -1 - WIDE]) if (own[o + k] !== 255) cells[o] = own[o + k]!; // prettier-ignore
    }
    const done = new Uint8Array(cells.length);
    for (let k = 0; k < DEEP; k++) {
      if (k % 300 === 299) yield;
      for (let i = 0; i < WIDE; i++) {
        const o = k * WIDE + i;
        const n = cells[o]!;
        if (n === 255 || done[o]) continue;
        let w = 1;
        while (i + w < WIDE && cells[o + w] === n && !done[o + w]) w++;
        let d = 1;
        grow: for (; k + d < DEEP; d++) for (let q = 0; q < w; q++) if (cells[o + d * WIDE + q] !== n || done[o + d * WIDE + q]) break grow; // prettier-ignore
        for (let a = 0; a < d; a++) done.fill(1, o + a * WIDE, o + a * WIDE + w);
        const r = REGIONS[n]!;
        if (LIFT.has(r.id)) continue;
        const [x0, z0, x1, z1] = [MIN_X + i * CELL, MIN_Z + k * CELL, MIN_X + (i + w) * CELL, MIN_Z + (k + d) * CELL]; // prettier-ignore
        const y = (x: number, z: number): number => floorOf(r, x, z);
        modelOf(r).flat(this.floorStuff(r)).face([[x0, y(x0, z0), z0], [x1, y(x1, z0), z0], [x1, y(x1, z1), z1], [x0, y(x0, z1), z1]], [0, 1, 0]); // prettier-ignore
      }
    }
  }
  private floorStuff(r: Region): MaterialId {
    const { s } = this;
    const by: Partial<Record<Style, MaterialId>> = { garden: s.moss, gears: s.timber, rope: s.timber, books: s.slabPale, walk: s.slabPale, court: s.slabPale, cistern: s.slabDark, vault: s.slabDark, basin: s.slabDark, water: s.slabDark, lane: s.cobble, square: s.cobble, terrace: s.cobble, belfry: s.slabPale }; // prettier-ignore
    return by[r.style] ?? s.slab;
  }
}
/** The same wall, a little further out. */
class Lifted extends Face {
  constructor(
    private readonly on: Face,
    private readonly by: number,
  ) {
    super({ a: [0, 0, 0], along: [1, 0], in: [0, 1], length: 0, runs: [] });
  }
  override at(u: number, h: number, d = 0): V3 {
    return this.on.at(u, h, d + this.by);
  }
  override get out(): V3 {
    return this.on.out;
  }
  override get side(): V3 {
    return this.on.side;
  }
}
