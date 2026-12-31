import { expect, test } from "vite-plus/test";
import { errandOf } from "../core/day";
import { Run } from "../core/job";
import { GOODS } from "../core/shop";
import { JOBS } from "../core/story";
import { noInput, World } from "../core/world";
import { entries } from "./entries";
import { apart } from "./map";
import { knows, write } from "./pen";
import { offer, shelter } from "./words";

test("the police can write every letter they need", () => {
  const all = new Set<string>();
  for (const e of new World(1).city.edges) for (const c of e.name.toUpperCase()) all.add(c);
  for (const c of "RED VAN, DRIVER IN A GREEN COAT · PLATE WZ·?0123456789") all.add(c);
  expect([...all].filter((c) => c !== " " && !knows(c))).toEqual([]);
  expect(write("A red van", 1)).toEqual(write("A red van", 1));
  expect(write("A red van", 1).wide).toBeGreaterThan(20);
});
test("the slip shows line by line what fits me and what does not", () => {
  const w = new World(2);
  const at = w.city.place("museum");
  const van = w.addVehicle(4, 0, at.roadX, at.roadZ, 0);
  w.sit(van);
  const seen = { colour: 1, kind: 1 << 4, coat: 255, plate: "?????", way: 6, foot: false, far: 0 };
  w.telling.push({ due: 1, by: null, who: "A lady", from: "call", street: "Copper Street", x: 0, z: 0, deed: "job", seen, heat: 30 }); // prettier-ignore
  for (let i = 0; i < 4; i++) w.step({ ...noInput(), hand: true });
  expect(entries(w).find((e) => e.what === "car")).toMatchObject({ me: 1 });
  van.over = 3;
  expect(entries(w).find((e) => e.what === "car")).toMatchObject({ me: 0 });
});
test("nothing the game says has a hole in it", () => {
  const w = new World(5);
  w.open = true;
  const texts: string[] = [];
  for (const j of [...JOBS, errandOf("2027-03-04")]) {
    texts.push(j.title, ...j.steps.map((s) => s.text), ...[...j.call, ...j.after].map((l) => l[1]), ...j.strokes.map((s) => s.text)); // prettier-ignore
    for (const s of j.steps) for (const l of s.lines ?? []) texts.push(l[1]);
    const run = new Run(j, w);
    run.begin(w);
    w.step(noInput());
    const m = run.at.meter?.(run, w);
    if (m) texts.push(m[0]);
    texts.push(offer(w), shelter(w));
    run.end(w);
    w.run = null;
  }
  for (const g of GOODS) texts.push(g.name, g.says);
  for (const t of texts) expect(t).not.toMatch(/undefined|NaN|\[object|\{|\}|--|—/);
}, 60_000);
test("no pin of the map hides another one", () => {
  const { city } = new World(1);
  const pins = [...city.places.values(), ...city.ramps].map((p) => ({ x: p.x, z: p.z }));
  const was = pins.map((p) => ({ ...p }));
  apart(pins, 38);
  for (const [i, p] of pins.entries()) {
    for (const q of pins.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(30);
    // Still where the place is, more or less.
    expect(Math.hypot(p.x - was[i]!.x, p.z - was[i]!.z)).toBeLessThan(60);
  }
});
