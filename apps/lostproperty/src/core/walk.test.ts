import { expect, test } from "vite-plus/test";
import { PLACES } from "./places";
import { SCENES, STORY } from "./story";
import { Floor } from "./walk";

test("everything in the story has its place, and nothing else has", () => {
  const wrong: string[] = [];
  for (const scene of SCENES) {
    const { things } = PLACES[scene];
    const named = [...STORY.all.values()].filter((e) => e.scene === scene).map((e) => e.id);
    for (const id of named) if (!things[id]) wrong.push(`${scene}: ${id} has no place`);
    for (const id of Object.keys(things)) if (!named.includes(id)) wrong.push(`${scene}: ${id} is not in the story`); // prettier-ignore
  }
  for (const e of STORY.all.values())
    for (const b of e.blocks)
      if (b.verb === "at" && !PLACES[b.what as "office"].spots[b.label]) wrong.push(`${b.from}: no spot ${b.label}`); // prettier-ignore
  expect(wrong).toEqual([]);
});
test("one can walk to everything and to everybody, from everywhere", () => {
  const wrong: string[] = [];
  for (const scene of SCENES) {
    const place = PLACES[scene];
    const floor = new Floor(place);
    if (!floor.open(...place.start)) wrong.push(`${scene}: the start`);
    const goals = [
      ...Object.entries(place.things).map(([id, t]) => ({ id, to: floor.reach(t), near: [t[0], t[2]] as const, most: 3.4 + t[3] })), // prettier-ignore
      ...Object.entries(place.spots).map(([id, [x, z]]) => ({ id, to: floor.nearest(x, z + 1), near: [x, z] as const, most: 3 })), // prettier-ignore
    ];
    for (const g of goals) {
      if (Math.hypot(g.to[0] - g.near[0], g.to[1] - g.near[1]) > g.most) wrong.push(`${scene}: ${g.id} is ${Math.hypot(g.to[0] - g.near[0], g.to[1] - g.near[1]).toFixed(1)} m away`); // prettier-ignore
      for (const [x, z] of [place.start, goals[0]?.to ?? place.start]) {
        const way = floor.way(x, z, ...g.to);
        const end = way.at(-1);
        if (!end || Math.hypot(end[0] - g.to[0], end[1] - g.to[1]) > 0.01) wrong.push(`${scene}: no way to ${g.id}`); // prettier-ignore
        let [ax, az] = [x, z];
        for (const [bx, bz] of way) {
          for (let i = 0; i <= 10; i++) if (!floor.open(ax + ((bx - ax) * i) / 10, az + ((bz - az) * i) / 10)) wrong.push(`${scene}: through a wall to ${g.id}`); // prettier-ignore
          [ax, az] = [bx, bz];
        }
      }
    }
  }
  expect([...new Set(wrong)]).toEqual([]);
});
test("no two things lie on the same spot for the hand", () => {
  const wrong: string[] = [];
  const same = new Set(["parcel parcel5", "parcel box", "parcel5 box", "track2 train", "doorice tohotel", "liftdoor tocorridor"]); // prettier-ignore
  for (const scene of SCENES) {
    const all = Object.entries(PLACES[scene].things);
    all.forEach(([a, p], i) => {
      for (const [b, q] of all.slice(i + 1))
        if (!same.has(`${a} ${b}`) && Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] - q[2]) * 0.4) < 0.32) wrong.push(`${scene}: ${a} ${b}`); // prettier-ignore
    });
  }
  expect(wrong).toEqual([]);
});
