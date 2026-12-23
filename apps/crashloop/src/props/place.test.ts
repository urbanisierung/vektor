import { APPS, BASELINE, createCluster } from "@vektor/cluster";
import { dot, sub, type V3 } from "@vektor/shell";
import { describe, expect, it } from "vite-plus/test";
import { standOf } from "../book/stands";
import { AREAS, areaOf, PLACE_PLAN, roomOf } from "../building/plan";
import { Kind } from "../building/solids";
import { createView } from "../cluster/view";
import { Seating } from "../machines/seating";
import { APART, footprint, objection, walkable } from "./floor";
import { gearOf, STANDS } from "./gear";
import { bounds, cast, overlap } from "./geometry";
import { layout, placeProps, propSolids, sources } from "./place";
import type { Placed } from "./placed";
import type { Block, Room } from "./room";
import { ALL_PROPS } from "./samples";
import { STAGE } from "./stage";
import { WHERE } from "./where";

const { placed, solids, problems, rooms } = layout(sources());
const room = (p: Placed): Room => rooms.get(p.area)!;
const blockOf = (p: Placed): Block => room(p).blocks.find((b) => b.id === p.id)!;
const props = placed.filter((p) => p.prop);

describe("placeProps", () => {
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
          solids.filter((s) => s.room === roomOf(a.id)),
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
          if (!host && !b.under?.includes(a.id) && overlap(a.box, b.box, 0.005))
            clashes.push(`${a.id} and ${b.id}`);
        }
      });
    expect(clashes).toEqual([]);
  });

  it("lets nothing hang in the air", () => {
    for (const p of placed) {
      const b = blockOf(p);
      const up: V3 = b.box.a[1];
      const flat = !p.model;
      // Away from what carries it: down for what stands, backwards for what hangs or lies as paper.
      const n = flat || b.hangs ? b.box.a[2] : up;
      const depth = flat || b.hangs ? b.box.h[2] : b.box.h[1];
      const foot = [0, 1, 2].map((k) => b.box.c[k]! - n[k]! * (depth - 0.002)) as unknown as V3;
      const back = n.map((v) => -v) as unknown as V3;
      const gap = Math.min(
        ...room(p)
          .blocks.filter((o) => o !== b)
          .map((o) => {
            if (!o.model || !o.at) return through(foot, back, o);
            const { u, v, n: w, p: at } = o.at;
            const own = (d: V3): V3 => [dot(d, u), dot(d, v), dot(d, w)];
            return cast(o.model, own(sub(foot, at)), own(back));
          }),
      );
      expect(gap, `${p.id} on ${b.on}`).toBeLessThan(0.017);
    }
  });

  it("can be read by somebody who stands near it", () => {
    for (const p of props) {
      const b = blockOf(p);
      const besides = room(p).blocks.filter((o) => o.id === b.on || b.under?.includes(o.id));
      expect(room(p).seen(b.surface!, b.box, besides), p.id).toBe(true);
    }
  });

  it("obeys the rules of the floor", () => {
    for (const { area, blocks, zones } of rooms.values()) {
      const stands = blocks.filter((b) => b.floor && b.model);
      for (const b of stands) {
        const why = objection(area, zones, b.box, b.spot);
        if (!(why === "wall" && b.under)) expect(why, b.id).toBeNull();
        const { min, max } = bounds(b.box);
        if (max[1] - min[1] < 0.3) continue;
        for (const o of stands) {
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
    expect(solids.every((s) => s.kind === Kind.machine)).toBe(true);
    expect(propSolids().length).toBe(solids.length);
    expect(solids.length).toBeGreaterThan(150);
  });

  it("is the same every time", () => {
    const again = layout(sources()).placed;
    expect(again.map((p) => [p.id, p.matrix])).toEqual(placeProps().map((p) => [p.id, p.matrix]));
  });

  it("stays light", () => {
    const triangles = placed.reduce(
      (sum, { model }) =>
        sum +
        [...(model?.parts.values() ?? [])].reduce((s, m) => s + m.triangles, 0) +
        (model?.sheets ?? []).reduce((s, m) => s + m.mesh.indices.length / 3, 0),
      0,
    );
    expect(triangles).toBeLessThan(1_200_000);
  });

  it("finds room for props that no table knows", () => {
    const kinds = ALL_PROPS.filter((p, i) => ALL_PROPS.findIndex((q) => q.kind === p.kind) === i);
    const news = kinds.map((p) => ({
      prop: { ...p, id: `new-${p.kind}`, place: "kitchen" as const },
    }));
    const more = layout([...sources().filter((s) => s.prop.place === "kitchen"), ...news]).placed;
    for (const { prop } of news)
      expect(
        more.some((p) => p.id === prop.id),
        prop.id,
      ).toBe(true);
  });
});

/** Metres along a ray to a box, from outside or from just inside its skin. */
function through(from: V3, ray: V3, { box }: Block): number {
  const o = sub(from, box.c);
  let [near, far] = [-Infinity, Infinity];
  for (let i = 0; i < 3; i++) {
    const [s, t, h] = [dot(o, box.a[i]!), dot(ray, box.a[i]!), box.h[i]!];
    if (Math.abs(t) < 1e-9) {
      if (Math.abs(s) > h) return Infinity;
      continue;
    }
    near = Math.max(near, Math.min((-h - s) / t, (h - s) / t));
    far = Math.min(far, Math.max((-h - s) / t, (h - s) / t));
  }
  return near > far || near < -0.005 ? Infinity : near;
}

it("knows where the machines of the healthy cluster stand", () => {
  const cluster = createCluster({ apps: APPS, manifests: BASELINE });
  const view = createView();
  const seating = new Seating(view.get);
  view.onChange((changed, gone) => seating.take(changed, gone));
  let sent = 0;
  for (let i = 0; i < 60; i++) {
    cluster.advance(1);
    view.take({ now: cluster.now, revision: cluster.revision, ...cluster.changes(sent) });
    sent = cluster.revision;
  }
  const real = [...seating.stands.values()];
  expect(Object.values(STANDS).flat().length).toBe(real.length);
  for (const s of real) {
    const { id, min } = AREAS[s.room]!;
    for (const pose of [s.pose, ...(s.companion ? [s.companion.pose] : [])]) {
      const near = gearOf(id, min[1]).some(({ box }) => footprint(box, [pose.x, 0, pose.z]) < 0.01);
      expect(near, `${s.ref} at ${pose.x.toFixed(2)} ${pose.z.toFixed(2)}`).toBe(true);
    }
  }
});
