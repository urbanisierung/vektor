/** Where a rule wants something: surfaces, the best one first, for `room.ts` to try. */
import { add, cross, dot, scale, sub, unit, type V3 } from "@vektor/shell";
import { type Area, ahead, REACH } from "../building/plan";
import type { Body } from "./bodies";
import { crossing, cast, type Frame, frame, type Obb, rolled, shift } from "./geometry";
import { between as within } from "./random";
import type { Flank, Rule } from "./rules";
import type { Soup } from "./soup";
import type { Model } from "./types";
import { bare, type Wall } from "./walls";

/** Something in a room besides the building itself. */
export interface Block {
  id: string;
  box: Obb;
  /** Only a name for a part of the building, whose triangles count. */
  ghost?: boolean;
  /** Its own space, when things can be put on it. */
  at?: Frame;
  model?: Model;
  floor?: boolean;
  /** Its back is to a surface. */
  hangs?: boolean;
  /** Something to read or to laugh at: only a rule that names it puts things on it. */
  prop?: boolean;
  /** The point of the surface it is on. */
  surface?: Frame;
  /** The ids of what carries it, and of what it stands below or against. */
  on?: string;
  under?: readonly string[];
  spot?: string;
}

export interface Candidate {
  /** The surface at the thing's middle. */
  surface: Frame;
  /** Whose surface it is. None: the building's. */
  support?: Block;
  spot?: string;
  under: readonly Block[];
  /** Beside furniture, without a gap to it. */
  close?: boolean;
}

/** What the search needs to know of a room. */
export interface World {
  area: Area;
  scenery: Soup;
  blocks: readonly Block[];
  hosts: ReadonlyMap<string, Block>;
  wall(side: string): Wall;
}

const UP: V3 = [0, 1, 0];
const DEGREE = Math.PI / 180;
/** How far things may stand over the edge of a table. */
const OVER = 0.012;
/** How uneven a surface may be below paper, below what hangs and below what stands. */
const EVEN = { paper: 0.0025, hangs: 0.004, stands: 0.012 } as const;
/** From where the first thing before a wall is looked for. */
const BEFORE = 0.3;
/** The top of a table may be higher or lower than the plan says. */
const ABOUT = 0.12;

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

/** Nearest first: a grid of steps around where something should be. */
function steps(give: number, step: number, tall = give): (readonly [number, number])[] {
  const out: [number, number][] = [];
  const [n, m] = [Math.floor(give / step + 1e-6), Math.floor(tall / step + 1e-6)];
  for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) out.push([i * step, j * step]);
  return out.toSorted((a, b) => Math.hypot(a[0], 1.6 * a[1]) - Math.hypot(b[0], 1.6 * b[1]));
}

export interface Struck {
  far: number;
  /** Of the building, not of a machine or a model. */
  normal?: V3;
  block?: Block;
}

/** The first solid thing along a ray: the building, a machine or a model. */
export function firstHit(
  { scenery, blocks }: Pick<World, "scenery" | "blocks">,
  from: V3,
  ray: V3,
  max: number,
  but?: Block,
): Struck | null {
  let best: Struck | null = scenery.ray(from, ray, max);
  for (const b of blocks) {
    if (b === but || b.ghost || !b.at) continue;
    let far = crossing(from, ray, b.box);
    if (far === null || far > Math.min(best?.far ?? Infinity, max)) continue;
    if (b.model) {
      const { u, v, n, p } = b.at;
      const own = (q: V3): V3 => [dot(q, u), dot(q, v), dot(q, n)];
      far = cast(b.model, own(sub(from, p)), own(ray));
    }
    if (far < (best?.far ?? Infinity) && far <= max) best = { far, block: b };
  }
  return best;
}

/** Middle, corners and edges of a rectangle. */
const PROBES = [0, -1, 1].flatMap((a) => [0, -1, 1].map((b) => [a, b] as const));
/** Cosines: of what still counts as straight, and of the steepest slope that paper follows. */
const [STRAIGHT, STEEP] = [0.9998, 0.8];

/**
 * The surface below or behind a rectangle around `start`, looking against its normal: null when there is
 * none within `max` metres or when it is uneven there. With `leans` it follows a slope of the building.
 */
function contact(
  world: World,
  start: Frame,
  [w, h]: readonly [number, number],
  max: number,
  even: number,
  leans = false,
): { surface: Frame; support?: Block } | null {
  const ray = scale(start.n, -1);
  let nearest: Struck | null = null;
  let deepest = 0;
  for (const [a, b] of PROBES) {
    const hit = firstHit(world, shift(start, (a * w) / 2, (b * h) / 2).p, ray, max);
    if (!hit || hit.block?.prop) return null;
    if (leans && hit.normal) {
      const slope = dot(hit.normal, start.n);
      if (slope < STRAIGHT && slope > STEEP) {
        const n = hit.normal;
        const u = unit(sub(start.u, scale(n, dot(n, start.u))));
        const p = add(shift(start, 0, 0, -hit.far).p, scale(n, 0.05));
        return contact(world, { p, u, v: cross(n, u), n }, [w, h], 0.1, even);
      }
      leans = false;
    }
    if (!nearest || hit.far < nearest.far) nearest = hit;
    deepest = Math.max(deepest, hit.far);
    if (deepest - nearest.far > even) return null;
  }
  const { far, block } = nearest!;
  return { surface: shift(start, 0, 0, -far), ...(block && { support: block }) };
}

/** Looking along a yaw, at a wall and at what lies there. */
const about = (yaw: number, p: V3): Frame => ({
  p,
  u: [Math.cos(yaw), 0, -Math.sin(yaw)],
  v: UP,
  n: [Math.sin(yaw), 0, Math.cos(yaw)],
});
const lying = (yaw: number, p: V3): Frame =>
  frame(p, [Math.cos(yaw), 0, -Math.sin(yaw)], [-Math.sin(yaw), 0, -Math.cos(yaw)]);

export function* candidates(
  world: World,
  rule: Rule,
  body: Body,
  random: () => number,
): Generator<Candidate> {
  const { area, hosts } = world;
  const spot = rule.on === "spot" ? area.spots.find((s) => s.name === rule.spot) : undefined;
  if (rule.on === "spot" && !spot) throw new Error(`no spot ${area.id}/${rule.spot}`);
  const lies =
    rule.on === "host" ||
    rule.on === "drop" ||
    (rule.on === "flank" && rule.flank === "top") ||
    spot?.on === "table";
  const angle = (rule.turn ?? tilt(rule.on === "floor", lies, body, random)) * DEGREE;
  const { size, model, hangs } = body;
  const [w, h] = size;
  const stands = model !== undefined && !hangs;
  const deep = stands ? size[2] : h;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  /** What it covers when it lies or stands. */
  const print = [cos * w + sin * deep, sin * w + cos * deep] as const;
  const even = rule.uneven ?? (stands ? EVEN.stands : model ? EVEN.hangs : EVEN.paper);
  // Feet are further in than leaves and handles.
  const foot = stands
    ? ([w * 0.85, deep * 0.85] as const)
    : ([w - 2 * OVER, h - 2 * OVER] as const);
  /** `start` is turned first: its corners are those of the thing. */
  const held = (start: Frame, max: number, covers = foot) =>
    contact(world, rolled(start, angle), covers, max, even, !model);
  switch (rule.on) {
    case "wall": {
      if (stands) return;
      const wall = world.wall(rule.side);
      for (const [s, t] of steps(rule.give ?? 3, 0.06, Math.min(0.5, rule.give ?? 3))) {
        const [x, y] = [rule.at + s, rule.y + t];
        if (!bare(wall, x, y, w / 2 + 0.01, h / 2 + 0.01)) continue;
        const found = held(shift(wall.frame(x, y), 0, 0, BEFORE), BEFORE + 0.02);
        if (found) yield { ...found, under: [] };
      }
      return;
    }
    case "press":
    case "spot": {
      const onTable = spot?.on === "table";
      if (stands && !onTable) return;
      const yaw = spot ? spot.yaw : (rule as { yaw: number }).yaw * DEGREE;
      for (const [ds, dt] of steps(rule.give ?? 0.3, 0.03)) {
        if (onTable) {
          const { s, t } = rule as { s: number; t: number };
          const start = lying(yaw, ahead(spot!, spot!.up! + ABOUT));
          const found = held(shift(start, s + ds, t + dt), 2 * ABOUT);
          if (found) yield { ...found, under: [] };
          continue;
        }
        const [x, y, z] = rule.on === "press" ? rule.from : spot!.at;
        const high = rule.on === "press" ? area.min[1] + y : y + rule.t;
        const start = shift(about(yaw, [x, high, z]), (rule.on === "spot" ? rule.s : 0) + ds, dt);
        const found = held(start, REACH + 1);
        if (found) yield { ...found, under: [] };
      }
      return;
    }
    case "drop": {
      const y = area.min[1] + rule.below;
      for (const [s, t] of steps(rule.give ?? 0.3, 0.03)) {
        const found = held(lying(0, [rule.x + s, y, rule.z + t]), rule.below + 0.1);
        if (found) yield { ...found, under: [] };
      }
      return;
    }
    case "floor": {
      const under = (rule.under ?? []).flatMap((name) => hosts.get(name) ?? []);
      const more = {
        under,
        ...(rule.under && { close: true }),
        ...(rule.spot && { spot: rule.spot }),
      };
      for (const [s, t] of steps(rule.give ?? 0, 0.15)) {
        const p: V3 = [rule.x + s, area.min[1] + BEFORE, rule.z + t];
        // On the carpet, or on the raised floor.
        const found = contact(
          { ...world, blocks: [] },
          rolled(lying(0, p), angle),
          foot,
          BEFORE + 0.1,
          stands ? 0.016 : EVEN.paper,
        );
        if (found) yield { ...found, ...more };
      }
      return;
    }
    case "host": {
      const support = hosts.get(rule.host);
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
        if (Math.abs(x) + halfW > face.width / 2 || Math.abs(y) + halfH > face.height / 2) continue;
        yield { surface: rolled(shift(base, x, y), angle), support, under: [] };
      }
      return;
    }
    case "flank": {
      const support = hosts.get(rule.host);
      if (!support?.at) return;
      const covers = rule.flank === "top" ? print : ([w, h] as const);
      for (const [ds, dt] of steps(rule.give ?? 0.4, 0.04)) {
        const start = flankOf(support, rule.flank, rule.s + ds, rule.t + dt, covers);
        if (!start) continue;
        if (support.model) yield { surface: rolled(start, angle), support, under: [] };
        else {
          const found = held(shift(start, 0, 0, 0.15), 0.3);
          if (found) yield { ...found, under: [] };
        }
      }
    }
  }
}

/**
 * The surface of a host at a point of one of its sides: for a model the outermost that a sheet there would
 * touch, for the others that of their box.
 */
function flankOf(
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
    const half: V3 = box.h;
    const depth = Math.abs(dot(n, half));
    const [halfU, halfV] = [Math.abs(dot(u, half)), Math.abs(dot(v, half))];
    if (Math.abs(s) + w / 2 > halfU + 0.005) return null;
    if (side === "top") {
      if (Math.abs(t) + h / 2 > halfV + 0.005) return null;
      return world(add(point, [0, 2 * half[1], 0]));
    }
    if (t - h / 2 < 0 || t + h / 2 > 2 * half[1]) return null;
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

/** Nobody hangs things straight at three in the morning. */
function tilt(floor: boolean, lies: boolean, { flat, size }: Body, random: () => number): number {
  if (floor) return 0;
  const large = size[0] > 0.8;
  if (lies) return within(random, -9, 9);
  if (!flat) return large || size[2] > 0.03 ? 0 : within(random, -1, 1);
  if (size[0] < 0.13) return within(random, -6, 6);
  return large ? within(random, -0.3, 0.3) : within(random, -2.2, 2.2);
}
