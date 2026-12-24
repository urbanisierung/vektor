import { existsSync, readFileSync } from "node:fs";
import { scale, type V3 } from "@vektor/shell";
import { describe, expect, it } from "vite-plus/test";
import { standOf } from "../book/stands";
import { AREAS, areaOf, PLACE_PLAN, roomOf } from "../building/plan";
import { Kind } from "../building/solids";
import { APART, footprint, objection, walkable } from "./floor";
import { bounds, overlap } from "./geometry";
import { layout } from "./layout";
import { placeProps } from "./make";
import { propSolids, sources } from "./place";
import type { Placed } from "./placed";
import { PLACES } from "./places.gen";
import type { Room } from "./room";
import { ALL_PROPS } from "./samples";
import { type Block, firstHit } from "./seek";
import { STAGE } from "./stage";
import { read, write } from "./table";
import { WHERE } from "./where";

const { placed, stands, problems, rooms } = layout(sources());
const room = (p: Placed): Room => rooms.get(p.area)!;
const blockOf = (p: Placed): Block => room(p).blocks.find((b) => b.id === p.id)!;
const furnished = (p: Placed) => STAGE[p.area]?.find((f) => `${p.area}/${f.name}` === p.id)?.rule;
const softly = ({ id }: Block): boolean => WHERE[id]?.some((r) => r.soft) ?? false;
const props = placed.filter((p) => p.prop);

it("is what the page reads: after a change run `node scripts/place.mjs`", () => {
  expect(PLACES.split("\n")).toEqual(write(placed, stands).split("\n"));
  expect(PLACES.length).toBeLessThan(100_000);
  const { rows } = read(PLACES);
  rows.forEach(({ id, matrix }, i) => {
    expect(id).toBe(placed[i]!.id);
    matrix.forEach((v, k) => expect(Math.abs(v - placed[i]!.matrix[k]!), id).toBeLessThan(3e-4));
  });
  const now = placeProps();
  expect(now.map((p) => p.id)).toEqual(placed.map((p) => p.id));
  now.forEach((p, i) => {
    expect(p.from, p.id).toBe(placed[i]!.from);
    for (const k of [0, 1, 2]) {
      expect(Math.abs(p.min[k]! - placed[i]!.min[k]!), p.id).toBeLessThan(1e-3);
      expect(Math.abs(p.max[k]! - placed[i]!.max[k]!), p.id).toBeLessThan(1e-3);
    }
  });
});

/** The files of this folder that one of them brings along. */
function brought(...paths: string[]): Set<string> {
  const seen = new Set<string>();
  const follow = (path: string): void => {
    const file = new URL(`${path}.ts`, import.meta.url);
    if (seen.has(path) || !existsSync(file)) return;
    seen.add(path);
    const code = readFileSync(file, "utf8");
    for (const [, name] of code.matchAll(/^(?:import|export|\}) (?!type).*from "(\.\/[\w-]+)";/gm))
      follow(name!);
  };
  paths.forEach(follow);
  return seen;
}

it("leaves the drawings and the bodies to the worker, and the rules to the script", () => {
  const worker = brought("./worker");
  expect(worker).toContain("./bodies");
  for (const name of ["layout", "room", "scenery", "seek", "gear", "stage", "where"])
    expect(worker).not.toContain(`./${name}`);
  const page = brought("./place", "./client", "./present");
  expect(page).toContain("./sheets");
  for (const name of ["make", "bodies", "drawing", "plan", "painter", "shapes"])
    expect(page).not.toContain(`./${name}`);
});

describe("layout", () => {
  it("has every prop once, in its own place, with its moment", () => {
    expect(props.map((p) => p.id).toSorted()).toEqual(ALL_PROPS.map((p) => p.id).toSorted());
    for (const p of props) {
      expect(p.area, p.id).toBe(p.prop!.place);
      expect(Boolean(p.model) !== Boolean(p.flat), p.id).toBe(true);
    }
    const from = new Map(sources().map((s) => [s.prop.id, s.from]));
    for (const p of props) expect(p.from, p.id).toBe(from.get(p.id));
  });

  it("knows the words of every prop, and of none that is gone", () => {
    expect(ALL_PROPS.filter((p) => !WHERE[p.id]).map((p) => p.id)).toEqual([]);
    const ids = new Set(ALL_PROPS.map((p) => p.id));
    expect(Object.keys(WHERE).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("puts all furniture where the tables say, and leaves ways to every door and spot", () => {
    expect(problems).toEqual([]);
    expect(placed.length - props.length).toBe(
      Object.values(STAGE).reduce((sum, list) => sum + list.length, 0),
    );
    for (const a of AREAS)
      expect(
        walkable(
          a.id,
          propSolids().filter((s) => s.room === roomOf(a.id)),
        ).lost,
        a.id,
      ).toEqual([]);
  });

  it("keeps everything inside its area", () => {
    for (const p of placed) {
      const { min, max } = areaOf(p.area);
      // Paper on a window hangs in its recess, and the pigeon sits on the parapet.
      for (const k of [0, 1, 2]) {
        expect(p.min[k]!, p.id).toBeGreaterThan(min[k]! - 0.16);
        expect(p.max[k]!, p.id).toBeLessThan(max[k]! + 0.16);
      }
    }
  });

  it("lets nothing run into anything", () => {
    const clashes: string[] = [];
    for (const { blocks } of rooms.values())
      blocks.forEach((a, i) => {
        for (const b of blocks.slice(i + 1)) {
          if (!placed.some((p) => p.id === b.id)) continue;
          const host = b.on === a.id || a.on === b.id;
          if (a.ghost || softly(a) || softly(b)) continue;
          if (!host && !b.under?.includes(a.id) && overlap(a.box, b.box, 0.005))
            clashes.push(`${a.id} and ${b.id}`);
        }
      });
    expect(clashes).toEqual([]);
  });

  it("lets nothing hang in the air, and nothing be inside the building", () => {
    for (const p of placed) {
      const b = blockOf(p);
      const back = scale(b.surface!.n, -1);
      const { p: foot, n } = b.surface!;
      const start = [0, 1, 2].map((k) => foot[k]! + n[k]! * 0.004) as unknown as V3;
      const deep = (WHERE[p.id]?.[0] ?? furnished(p))?.uneven ?? 0.02;
      const hit = firstHit(room(p), start, back, 1, b);
      expect(hit?.far ?? Infinity, `${p.id} on ${b.on}`).toBeLessThan(deep + 0.005);
      if (softly(b)) continue;
      const h = b.box.h.map((v) => Math.max(v - 0.005, 0.0004)) as unknown as V3;
      expect(room(p).scenery.clash({ ...b.box, h }), p.id).toBe(false);
    }
  });

  it("obeys the rules of the floor", () => {
    for (const { area, blocks, zones } of rooms.values()) {
      const upright = blocks.filter((b) => b.floor && b.model);
      for (const b of upright) {
        const why = objection(area, zones, b.box, b.spot);
        if (!(why === "wall" && b.under)) expect(why, b.id).toBeNull();
        const { min, max } = bounds(b.box);
        if (max[1] - min[1] < 0.3) continue;
        for (const o of upright) {
          if (o === b || o.box.h[1] < 0.15 || b.under?.includes(o.id) || o.under?.includes(b.id))
            continue;
          expect(overlap(b.box, o.box, 0.004 - APART), `${b.id} and ${o.id}`).toBe(false);
        }
      }
    }
    for (const { id } of PLACE_PLAN)
      for (const b of rooms.get(id)!.blocks)
        if (b.floor && b.box.h[1] > 0.1)
          expect(footprint(b.box, standOf(id)), b.id).toBeGreaterThan(0.2);
  });

  it("gives the walk a box for all that stands in the way, which nobody draws", () => {
    expect(propSolids().every((s) => s.kind === Kind.machine)).toBe(true);
    expect(propSolids().length).toBe(stands.length);
    expect(stands.length).toBeGreaterThan(40);
  });

  it("stays light", () => {
    const triangles = placed.reduce(
      (sum, { model }) =>
        sum +
        [...(model?.parts.values() ?? [])].reduce((s, m) => s + m.triangles, 0) +
        (model?.sheets ?? []).reduce((s, m) => s + m.mesh.indices.length / 3, 0),
      0,
    );
    expect(triangles).toBeLessThan(1_900_000);
  });

  it("finds room for props that no table knows", () => {
    const kinds = ALL_PROPS.filter((p, i) => ALL_PROPS.findIndex((q) => q.kind === p.kind) === i);
    const news = kinds.map((p) => ({
      prop: { ...p, id: `new-${p.kind}`, place: "kitchen" as const },
    }));
    const kitchen = sources().filter((s) => s.prop.place === "kitchen");
    const more = layout([...kitchen, ...news], ["kitchen"]).placed;
    for (const { prop } of news)
      expect(
        more.some((p) => p.id === prop.id),
        prop.id,
      ).toBe(true);
  });
});
