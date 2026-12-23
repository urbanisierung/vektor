/**
 * One area while it is filled: what is in it, where a person gets to, and what may still go where.
 */
import { add, dot, scale, sub, type V3 } from "@vektor/shell";
import { type Area, RACKS, type Side } from "../building/plan";
import { Kind } from "../building/solids";
import { type Body, boxOf, standOn } from "./bodies";
import { APART, objection, type Zone, stationsOf, walkable, zonesOf } from "./floor";
import { gearOf } from "./gear";
import { between, bounds, type Frame, frame, type Obb, overlap, upright } from "./geometry";
import type { Placed } from "./placed";
import { seeded } from "./random";
import type { Rule } from "./rules";
import { sceneryOf } from "./scenery";
import { type Block, type Candidate, candidates, type World } from "./seek";
import type { Soup } from "./soup";
import { glassOf, PARAPET, type Wall, wallOf } from "./walls";

/** Half the length of a rack with the plates on its short ends. */
const END = 1.617;
const EYE = 1.6;
/** From where one still wants to read something. */
export const READ = 2.5;
const FREE = 0.5;
/** Whoever is lower than this can be stepped over. */
const LOW = 0.3;
/** Things may touch this deep. */
const TOUCH = 0.004;
/** Tries before a rule is given up, and those for which a look around is worth it. */
const TRIES = 4000;
const UP: V3 = [0, 1, 0];
export const SIDES: readonly Side[] = ["north", "east", "south", "west"];

const shrunk = ({ c, a, h }: Obb, by: number): Obb => ({
  c,
  a,
  h: h.map((v) => Math.max(v - by, 0.0005)) as unknown as V3,
});

export class Room implements World {
  readonly blocks: Block[] = [];
  readonly problems: string[] = [];
  /** What was in the way when `place` found nothing. */
  why = "";
  readonly standing: { min: V3; max: V3; yaw: number }[] = [];
  readonly zones: Zone[];
  readonly scenery: Soup;
  readonly hosts = new Map<string, Block>();
  /** Where a person can stand. */
  cells: V3[] = [];
  private readonly walls: ReadonlyMap<string, Wall>;

  constructor(readonly area: Area) {
    this.zones = zonesOf(area.id);
    this.walls = new Map(SIDES.map((s) => [s, wallOf(area, s)]));
    this.scenery = sceneryOf(area);
    this.machines();
  }

  get middle(): readonly [number, number] {
    const { min, max } = this.area;
    return [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
  }
  /** Our own furniture that a thing can be put down on. */
  get tables(): readonly string[] {
    return [...this.hosts]
      .filter(([, h]) => h.model?.faces?.some((f) => Math.abs(f.v[1]) < 0.7))
      .map(([name]) => name);
  }
  wall(side: string): Wall {
    return this.walls.get(side)!;
  }

  /** What others draw when the game runs, and names for parts of the building. */
  private machines(): void {
    const { area } = this;
    const y = area.min[1];
    for (const { name, min, max } of glassOf(area))
      this.host(name, { id: name, box: upright(min, max), ghost: true });
    for (const s of stationsOf(area.id)) {
      const { yaw, at } = s.spot;
      const [x, , z] = s.screen;
      const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
      const box = (out: number, w: number, d: number, low: number, high: number): Obb => {
        const [cx, cz] = [x + sx * out, z + sz * out];
        return upright([cx - w, at[1] + low, cz - d], [cx + w, at[1] + high, cz + d], yaw);
      };
      this.host(s.spot.name, { id: "terminal", box: box(-0.03, 0.5, 0.25, 0, 0.963), ghost: true });
      this.host(`${s.spot.name} screen`, {
        id: "screen",
        box: box(-0.04, 0.415, 0.05, 1.03, 1.56),
        ghost: true,
      });
    }
    for (const { name, box } of gearOf(area.id)) this.host(name, { id: name, box });
    if (area.open) {
      const [x0, , z0] = area.min;
      const box = upright([x0, y, z0 - 0.15], [area.max[0], y + PARAPET, z0]);
      this.host("parapet north", { id: "parapet", box, ghost: true });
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
    const reads = name === undefined;
    let why = "";
    let tested = 0;
    for (const c of candidates(this, rule, body, seeded(`place ${id}`))) {
      if (tested > TRIES) break;
      const at = standOn(c.surface, body);
      const box = boxOf(at, body);
      const against = this.against(box, c, rule, body, reads);
      if (against) {
        why ||= against;
        tested++;
        continue;
      }
      if (tested > 0 && !reads) {
        const to = [at.p[0], at.p[1] - this.area.min[1], at.p[2]].map((v) => v.toFixed(2));
        this.problems.push(`${id} moved to ${to.join(" ")}: ${why}`);
      }
      this.keep(id, box, at, body, rule, c, name);
      const { u, v, n, p } = at;
      return { matrix: [...u, 0, ...v, 0, ...n, 0, ...p, 1], ...bounds(box) };
    }
    this.why = why || "no surface";
    return null;
  }

  /** What is wrong with a place, or null. */
  private against(box: Obb, c: Candidate, rule: Rule, body: Body, reads: boolean): string | null {
    const tall = rule.on === "floor" && body.model !== undefined && body.size[1] > LOW;
    const clash = this.clash(box, c, tall && !c.close ? APART : 0, rule.soft ?? TOUCH);
    if (clash) return clash;
    if (rule.on === "floor") {
      const no = objection(this.area, this.zones, box, rule.spot);
      if (no && !(rule.under && no === "wall")) return no;
    }
    if (reads && this.cells.length > 0 && !this.seen(c.surface, box, [c.support, ...c.under]))
      return "out of sight";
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
      prop: name === undefined,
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

  /** `apart`: metres between pieces of furniture; `soft`: how deep they may touch. */
  private clash(
    box: Obb,
    { support, under }: Candidate,
    apart: number,
    soft: number,
  ): string | null {
    for (const b of this.blocks) {
      if (b === support || b.ghost || under.includes(b)) continue;
      if (overlap(b.box, box, soft - (b.floor || !b.model ? apart : 0))) return b.id;
    }
    // Skirting reaches out of the walls, and carpets lie on the floor.
    const wide = Math.max(apart - 0.02, 0);
    const own = shrunk(box, wide ? 0.02 : soft - 0.0005);
    const { c, a, h } = own;
    return this.scenery.clash({ c, a, h: [h[0] + wide, h[1], h[2] + wide] }) ? "the room" : null;
  }

  /** Takes something away again, unless something lies on it. */
  take(id: string): boolean {
    const i = this.blocks.findIndex((b) => b.id === id);
    if (this.blocks.some((b) => b.on === id)) return false;
    const [gone] = this.blocks.splice(i, 1);
    this.hosts.delete(id);
    const stood = this.standing.findIndex((s) =>
      s.min.every((v, k) => v === gone!.box.c[k]! - gone!.box.h[k]!),
    );
    if (stood >= 0) this.standing.splice(stood, 1);
    return true;
  }

  /** Props that something put down later hides. */
  hidden(ids: ReadonlySet<string>): string[] {
    return this.blocks
      .filter((b) => ids.has(b.id) && b.surface)
      .filter((b) => {
        const besides = this.blocks.filter((o) => o.id === b.on || b.under?.includes(o.id));
        return !this.seen(b.surface!, b.box, besides);
      })
      .map((b) => b.id);
  }

  /** Somebody can stand near it and look at it, with nothing right before it. */
  seen({ p, n }: Frame, own: Obb, besides: readonly (Block | undefined)[]): boolean {
    const upwards = n[1] > 0.7;
    const others = this.blocks.filter((o) => !besides.includes(o) && !o.ghost && o.box.c !== own.c);
    const hides = (a: V3, b: V3): boolean => {
      const way = sub(b, a);
      const far = Math.hypot(...way);
      return (
        others.some((o) => between(a, b, o.box)) ||
        this.scenery.ray(a, scale(way, 1 / far), far, true) !== null
      );
    };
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
}
