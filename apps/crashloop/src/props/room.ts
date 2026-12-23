/**
 * One area while it is filled: what is in it, where a person gets to, and what may still go where.
 */
import { add, dot, scale, sub, type V3 } from "@vektor/shell";
import { type Area, RACKS, type Side } from "../building/plan";
import { buildingBoxes, Kind, type SolidBox } from "../building/solids";
import type { Body } from "./bodies";
import { APART, objection, type Zone, stationsOf, walkable, zonesOf } from "./floor";
import { gearOf } from "./gear";
import {
  between,
  bounds,
  cast,
  type Frame,
  frame,
  type Obb,
  overlap,
  rolled,
  shift,
  upright,
} from "./geometry";
import type { Placed } from "./placed";
import { between as within, seeded } from "./random";
import type { Flank, Rule } from "./rules";
import type { Model } from "./types";
import { bare, glassOf, PARAPET, type Wall, wallOf } from "./walls";

export interface Block {
  id: string;
  box: Obb;
  /** Glass: nothing goes through but looks. */
  clear?: boolean;
  /** Its own space, when things can be put on it. */
  at?: Frame;
  model?: Model;
  floor?: boolean;
  /** Its back is to a surface. */
  hangs?: boolean;
  /** The point of the surface it is on. */
  surface?: Frame;
  /** The ids of what carries it, and of what it stands below or against. */
  on?: string;
  under?: readonly string[];
  spot?: string;
}

/** Metres in front of the surface, so that paper does not shimmer. */
const LIFT = 0.003;
/** Half the depth that a sheet takes for itself: enough that two never lie on each other. */
const PAPER = 0.004;
/** How far things may stand over the edge of a table. */
const OVER = 0.012;
/** Half the length of a rack with the plates on its short ends. */
const END = 1.617;
const EYE = 1.6;
/** From where one still wants to read something. */
export const READ = 2.5;
const FREE = 0.5;
/** Whoever is lower than this can be stepped over. */
const LOW = 0.3;
const DEGREE = Math.PI / 180;
const UP: V3 = [0, 1, 0];
export const SIDES: readonly Side[] = ["north", "east", "south", "west"];

/** Nearest first: a grid of steps around where something should be. */
function steps(give: number, step: number, tall = give): (readonly [number, number])[] {
  const out: [number, number][] = [];
  const [n, m] = [Math.floor(give / step), Math.floor(tall / step)];
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) out.push([i * step, j * step]);
  return out.toSorted((a, b) => Math.hypot(a[0], 1.6 * a[1]) - Math.hypot(b[0], 1.6 * b[1]));
}

interface Candidate {
  /** The surface at the thing's middle. */
  surface: Frame;
  /** Whose surface it is. */
  support?: Block;
  spot?: string;
  under: readonly Block[];
  /** Fits without a look at the rest. */
  held: boolean;
}

/** World frame of a model's own space: origin at its foot, `n` to its front. */
const space = ({ p, u, v, n }: Frame): Frame => ({ p, u, v: n, n: scale(v, -1) });
const outward = ({ p, u, v, n }: Frame, [x, y, z]: V3): V3 =>
  add(add(add(p, scale(u, x)), scale(v, y)), scale(n, z));
const turned = ({ u, v, n }: Frame, [x, y, z]: V3): V3 =>
  add(add(scale(u, x), scale(v, y)), scale(n, z));

/** Looking at each flank: right, up and out of it in the model's space. */
const FLANKS: Readonly<Record<Flank, { u: V3; v: V3; n: V3 }>> = {
  front: { u: [1, 0, 0], v: UP, n: [0, 0, 1] },
  back: { u: [-1, 0, 0], v: UP, n: [0, 0, -1] },
  right: { u: [0, 0, -1], v: UP, n: [1, 0, 0] },
  left: { u: [0, 0, 1], v: UP, n: [-1, 0, 0] },
  top: { u: [1, 0, 0], v: [0, 0, -1], n: UP },
};

export class Room {
  readonly blocks: Block[] = [];
  readonly problems: string[] = [];
  /** What was in the way when `place` found nothing. */
  why = "";
  readonly standing: { min: V3; max: V3; yaw: number }[] = [];
  readonly zones: Zone[];
  /** Where a person can stand. */
  cells: V3[] = [];
  private readonly hosts = new Map<string, Block>();
  private readonly walls: ReadonlyMap<Side, Wall>;

  constructor(readonly area: Area) {
    this.zones = zonesOf(area.id);
    this.walls = new Map(SIDES.map((s) => [s, wallOf(area, s)]));
    this.shell();
  }

  get middle(): readonly [number, number] {
    const { min, max } = this.area;
    return [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
  }
  /** What a thing can be put down on. */
  get tables(): readonly string[] {
    return [...this.hosts]
      .filter(([, h]) => h.model?.faces?.some((f) => Math.abs(f.v[1]) < 0.7))
      .map(([name]) => name);
  }
  wall(side: Side): Wall {
    return this.walls.get(side)!;
  }

  /** Walls, glass and machines. */
  private shell(): void {
    const { area } = this;
    const stations = stationsOf(area.id);
    const y = area.min[1];
    const reaches = ({ min, max }: SolidBox): boolean =>
      [0, 1, 2].every((k) => min[k]! < area.max[k]! + 0.5 && max[k]! > area.min[k]! - 0.5);
    for (const b of buildingBoxes()) {
      if (!reaches(b) || b.kind === Kind.door || b.kind === Kind.screen) continue;
      // The stands of terminals come below as they are drawn.
      if (b.yaw !== undefined && b.kind === Kind.furniture) continue;
      const box = upright(b.min, b.max, b.yaw);
      if (b.kind !== Kind.glass) this.blocks.push({ id: "shell", box });
    }
    for (const { name, min, max } of glassOf(area))
      this.host(name, { id: name, box: upright(min, max), clear: true });
    for (const s of stations) {
      const { yaw } = s.spot;
      const [x, , z] = s.screen;
      const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
      const box = (out: number, w: number, d: number, low: number, high: number): Obb => {
        const [cx, cz] = [x + sx * out, z + sz * out];
        return upright([cx - w, y + low, cz - d], [cx + w, y + high, cz + d], yaw);
      };
      this.host(s.spot.name, { id: "terminal", box: box(-0.03, 0.5, 0.25, 0, 0.963) });
      this.host(`${s.spot.name} screen`, {
        id: "screen",
        box: box(-0.04, 0.415, 0.05, 1.03, 1.56),
      });
      this.blocks.push({ id: "keyboard", box: box(0.12, 0.29, 0.07, 0.963, 0.99) });
    }
    for (const { name, box } of gearOf(area.id, y)) this.host(name, { id: name, box });
    if (area.open) {
      const [x0, , z0] = area.min;
      const box = upright([x0, y, z0 - 0.15], [area.max[0], y + PARAPET, z0]);
      this.host("parapet north", { id: "shell", box });
    }
    if (area.id === "nodes")
      for (const [name, [x, top, z]] of Object.entries(RACKS))
        this.host(name, { id: name, box: upright([x - 1, 0, z - END], [x + 1, top, z + END]) });
  }

  private host(name: string, block: Block): void {
    const [x, , z] = block.box.a;
    const at = frame(sub(block.box.c, [0, block.box.h[1], 0]), x, UP);
    const made = { ...block, at: { ...at, n: z } };
    this.blocks.push(made);
    this.hosts.set(name, made);
  }

  /** The furniture stands: from here on a person walks around it and reads. */
  open(): void {
    const { cells, lost } = walkable(
      this.area.id,
      this.standing.map((s) => ({ ...s, kind: Kind.machine })),
    );
    this.cells = cells;
    this.problems.push(...lost.map((what) => `no way to ${what}`));
  }

  /** Puts something down as near to where the rule wants it as there is room. */
  place(
    id: string,
    body: Body,
    rule: Rule,
    name?: string,
  ): Pick<Placed, "matrix" | "min" | "max"> | null {
    const random = seeded(`place ${id}`);
    const reads = name === undefined;
    let why = "nothing fits";
    let tested = 0;
    for (const c of this.candidates(rule, body, random)) {
      const { box, at } = this.pose(c.surface, body);
      if (!c.held) continue;
      const apart = rule.on === "floor" && body.model && body.size[1] > LOW ? APART : 0;
      const clash = this.clash(box, c, apart);
      if (clash) {
        if (tested === 0) why = clash;
        tested++;
        continue;
      }
      if (rule.on === "floor") {
        const against = objection(this.area, this.zones, box, rule.spot);
        if (against && !(rule.under && against === "wall")) {
          if (tested === 0) why = against;
          tested++;
          continue;
        }
      }
      if (reads && this.cells.length > 0 && !this.seen(c.surface, box, [c.support, ...c.under])) {
        if (tested === 0) why = "out of sight";
        tested++;
        continue;
      }
      if (tested > 0 && name !== undefined) this.problems.push(`${id} moved: ${why}`);
      this.keep(id, box, at, body, rule, c, name);
      const { u, v, n, p } = at;
      return { matrix: [...u, 0, ...v, 0, ...n, 0, ...p, 1], ...bounds(box) };
    }
    this.why = why;
    return null;
  }

  private keep(
    id: string,
    box: Obb,
    at: Frame,
    body: Body,
    rule: Rule,
    { surface, support, under, spot }: Candidate,
    name?: string,
  ): void {
    const block: Block = {
      id,
      box,
      ...(body.model && { model: body.model, at }),
      surface,
      hangs: body.hangs,
      ...(rule.on === "floor" && { floor: true }),
      ...(support && { on: support.id }),
      ...(under.length > 0 && { under: under.map((b) => b.id) }),
      ...(spot && { spot }),
    };
    this.blocks.push(block);
    this.hosts.set(name ?? id, block);
    if (rule.on !== "floor" || body.size[1] < LOW || !body.model) return;
    const { c, h } = box;
    const yaw = Math.atan2(box.a[2][0], box.a[2][2]);
    this.standing.push({ min: sub(c, h), max: add(c, h), yaw });
  }

  /** The box of something on a surface, and the space of its model or sheet. */
  private pose(surface: Frame, { model, size: [w, h, d], hangs }: Body): { box: Obb; at: Frame } {
    const { u, v, n } = surface;
    if (!model) {
      const { p } = shift(surface, 0, 0, LIFT);
      const c = shift(surface, 0, 0, PAPER).p;
      return { at: { p, u, v, n }, box: { c, a: [u, v, n], h: [w / 2, h / 2, PAPER] } };
    }
    if (hangs) {
      const { p } = shift(surface, 0, -h / 2, 0.001);
      const c = shift(surface, 0, 0, d / 2 + 0.001).p;
      return { at: { p, u, v, n }, box: { c, a: [u, v, n], h: [w / 2, h / 2, d / 2] } };
    }
    const at = space({ p: shift(surface, 0, 0, 0.0005).p, u, v, n });
    const c = add(at.p, scale(at.v, h / 2));
    return { at, box: { c, a: [at.u, at.v, at.n], h: [w / 2, h / 2, d / 2] } };
  }

  /** `apart`: metres between pieces of furniture. */
  private clash(box: Obb, { support, under }: Candidate, apart: number): string | null {
    for (const b of this.blocks) {
      if (b === support || under.includes(b)) continue;
      if (overlap(b.box, box, 0.004 - (b.floor ? apart : 0))) return b.id;
    }
    return null;
  }

  /** Somebody can stand near it and look at it, with nothing right before it. */
  seen({ p, n }: Frame, own: Obb, besides: readonly (Block | undefined)[]): boolean {
    const upwards = n[1] > 0.7;
    const hides = (a: V3, b: V3): boolean =>
      this.blocks.some(
        (o) => !besides.includes(o) && !o.clear && o.box.c !== own.c && between(a, b, o.box),
      );
    const from = upwards
      ? add(own.c, [0, own.h[1] * Math.abs(own.a[1][1]) + 0.01, 0])
      : add(p, scale(n, 0.02));
    if (!upwards && hides(from, add(p, scale(n, FREE)))) return false;
    return this.cells.some((cell) => {
      const eye: V3 = [cell[0], cell[1] + EYE, cell[2]];
      const way = sub(eye, from);
      const far = Math.hypot(...way);
      if (far > READ || (!upwards && dot(way, n) < 0.4 * far)) return false;
      return !hides(from, eye);
    });
  }

  private *candidates(rule: Rule, body: Body, random: () => number): Generator<Candidate> {
    const angle = (rule.turn ?? tilt(rule, body, random)) * DEGREE;
    const [w, h] = body.size;
    const deep = body.model && !body.hangs ? body.size[2] : h;
    const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
    /** What it covers when it lies or stands. */
    const print = [cos * w + sin * deep, sin * w + cos * deep] as const;
    switch (rule.on) {
      case "wall": {
        const wall = this.wall(rule.side);
        for (const [s, t] of steps(rule.give ?? 3, 0.06, Math.min(0.5, rule.give ?? 3))) {
          const [at, y] = [rule.at + s, rule.y + t];
          yield {
            surface: rolled(wall.frame(at, y), angle),
            under: [],
            held: bare(wall, at, y, w / 2 + 0.01, h / 2 + 0.01),
          };
        }
        return;
      }
      case "floor": {
        const { min } = this.area;
        const facing = angle;
        const v: V3 = [-Math.sin(facing), 0, -Math.cos(facing)];
        const u: V3 = [Math.cos(facing), 0, -Math.sin(facing)];
        for (const [s, t] of steps(rule.give ?? 0, 0.15))
          yield {
            surface: { p: [rule.x + s, min[1], rule.z + t], u, v, n: UP },
            held: true,
            ...(rule.spot && { spot: rule.spot }),
            under: (rule.under ?? []).flatMap((name) => this.hosts.get(name) ?? []),
          };
        return;
      }
      case "host": {
        const support = this.hosts.get(rule.host);
        if (!support?.model || !support.at) return;
        const faces = support.model.faces ?? [];
        const face = rule.face
          ? faces.find((f) => f.name === rule.face)
          : (faces.find((f) => Math.abs(f.v[1]) < 0.7) ?? faces[0]);
        if (!face) return;
        const base = frame(
          outward(support.at, face.at),
          turned(support.at, face.u),
          turned(support.at, face.v),
        );
        // A sheet may hang over a little, a mug may not.
        const [halfW, halfH] = [print[0] / 2 - OVER, print[1] / 2 - OVER];
        for (const [ds, dt] of steps(rule.give ?? 0.4, 0.03)) {
          const [x, y] = [rule.s + ds, rule.t + dt];
          yield {
            surface: rolled(shift(base, x, y), angle),
            support,
            under: [],
            held: Math.abs(x) + halfW <= face.width / 2 && Math.abs(y) + halfH <= face.height / 2,
          };
        }
        return;
      }
      case "flank": {
        const support = this.hosts.get(rule.host);
        if (!support?.at) return;
        const covers = rule.flank === "top" ? print : ([w, h] as const);
        for (const [ds, dt] of steps(rule.give ?? 0.4, 0.04)) {
          const surface = this.flank(support, rule.flank, rule.s + ds, rule.t + dt, covers);
          if (surface) yield { surface: rolled(surface, angle), support, under: [], held: true };
        }
      }
    }
  }

  /**
   * The surface of a host at a point of one of its sides: the outermost that a sheet there would
   * touch.
   */
  private flank(
    { model, at, box }: Block,
    side: Flank,
    s: number,
    t: number,
    [w, h]: readonly [number, number],
  ): Frame | null {
    const { u, v, n } = FLANKS[side];
    const point = add(scale(u, s), scale(v, t));
    const world = (p: V3): Frame => frame(outward(at!, p), turned(at!, u), turned(at!, v));
    if (!model) {
      const size: V3 = box.h;
      const depth = Math.abs(dot(n, size));
      const [halfU, halfV] = [Math.abs(dot(u, size)), Math.abs(dot(v, size))];
      if (Math.abs(s) + w / 2 > halfU + 0.005) return null;
      if (side === "top") {
        if (Math.abs(t) + h / 2 > halfV + 0.005) return null;
        return world(add(point, [0, 2 * size[1], 0]));
      }
      if (t - h / 2 < 0 || t + h / 2 > 2 * size[1]) return null;
      return world(add(point, scale(n, depth)));
    }
    const far = 3;
    const out = [
      [0, 0],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([a, b]) => {
      const p = add(add(point, scale(u, a! * w * 0.42)), scale(v, b! * h * 0.42));
      return far - cast(model, add(p, scale(n, far)), scale(n, -1));
    });
    const high = Math.max(...out);
    if (high === -Infinity || out[0]! < high - 0.012) return null;
    return world(add(point, scale(n, high)));
  }
}

/** Nobody hangs things straight at three in the morning. */
function tilt(rule: Rule, body: Body, random: () => number): number {
  if (rule.on === "floor") return 0;
  const flat = body.flat !== undefined;
  const large = body.size[0] > 0.8;
  const lies = rule.on === "host" || (rule.on === "flank" && rule.flank === "top");
  if (lies) return within(random, -9, 9);
  if (!flat) return large || body.size[2] > 0.03 ? 0 : within(random, -1, 1);
  if (body.size[0] < 0.13) return within(random, -6, 6);
  return large ? within(random, -0.3, 0.3) : within(random, -2.2, 2.2);
}
