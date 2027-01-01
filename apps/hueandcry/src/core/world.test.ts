import { expect, test } from "vite-plus/test";
import { Bot } from "./bot";
import { colour, Driver, type Vehicle } from "./car";
import { errandOf, scoreOf, seedOf, shareText, today } from "./day";
import { DOG, HATS } from "./folk";
import { Run, where } from "./job";
import { fresh, note, parse, settle, strokesOf } from "./keep";
import { newCop } from "./police";
import { buy, GOODS } from "./shop";
import { ORDERS, orderFor } from "./side";
import { ACTS, JOBS, jobOf, ringing } from "./story";
import { HZ, kindOf, type KindId, paint, type PaintId, PRICE } from "./tuning";
import { noInput, World } from "./world";

const steps = (w: World, n: number, input = noInput()): void => {
  for (let i = 0; i < n; i++) w.step(input);
};
/** A quiet town and I at the wheel. */
const seated = (kind: KindId = "van", hue: PaintId = "red", spot = "museum"): [World, Vehicle] => {
  const w = new World(3);
  w.pace = 0;
  const at = where(w, spot, false);
  const v = w.addVehicle(kindOf(kind), paint(hue), at.x, at.z, at.yaw);
  v.mine = true;
  w.sit(v);
  return [w, v];
};
const hash = (w: World): string => JSON.stringify([w.me.x, w.me.z, w.heat, w.money, w.slip.text, w.vehicles.map((v) => [v.x, v.z, v.kind]), w.folk.map((f) => [f.x, f.z])]); // prettier-ignore

const minute = (): string => {
  const w = new World(8);
  new Run(jobOf("wet")!, w).begin(w);
  const bot = new Bot();
  for (let i = 0; i < 1500; i++) w.step(bot.step(w));
  return hash(w);
};

test("the same hands in the same town make the same hour", () => {
  expect(minute()).toBe(minute());
}, 60_000);
test("a borrowed car nobody saw me take is missed by its owner alone", () => {
  const w = new World(3);
  steps(w, 30);
  const v = w.addVehicle(kindOf("bean"), paint("yellow"), w.me.x + 2, w.me.z, 0);
  for (const f of w.folk) f.gone = true;
  for (const o of w.vehicles) if (o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 6) o.gone = true;
  steps(w, 1);
  steps(w, 3, { ...noInput(), use: true });
  expect(w.me.car).toBe(v);
  expect(v.driver).toBe(Driver.me);
});
test("whoever is wedged in for good is carried back to the street", () => {
  const [w, v] = seated("bus");
  const { x, z } = w.city.place("museum");
  steps(w, 20);
  // Walls on all sides: it never gets on.
  for (let i = 0; i < 16 * HZ && Math.hypot(v.x - x, v.z - z) < 3; i++) {
    if (i < 1) Object.assign(v, { x, z });
    const [hx, hz] = [v.x, v.z];
    steps(w, 1, { ...noInput(), gas: 1 });
    if (Math.hypot(v.x - hx, v.z - hz) < 2) Object.assign(v, { x, z, vx: 0, vz: 0 });
  }
  const { edge, away } = w.city.streetAt(v.x, v.z);
  expect(away).toBeLessThan(w.city.edges[edge]!.half);
});
test("a long press paints my own car, a short one what stands before me", () => {
  const [w, v] = seated();
  w.me.brush = paint("blue");
  steps(w, 60, { ...noInput(), spray: true, hand: true });
  expect(colour(v)).toBe(paint("blue"));
  const [u, mine] = seated();
  u.me.brush = paint("green");
  const other = u.addVehicle(kindOf("saloon"), paint("white"), mine.x + Math.cos(mine.yaw) * 9, mine.z + Math.sin(mine.yaw) * 9, mine.yaw); // prettier-ignore
  other.hand = true;
  other.kept = "test";
  steps(u, 6, { ...noInput(), spray: true, hand: true });
  steps(u, 6, { ...noInput(), hand: true });
  expect([colour(other), colour(mine)]).toEqual([paint("green"), paint("red")]);
});
test("paint from the cannon runs off in the rain, unless there is oil in it", () => {
  for (const oil of [false, true]) {
    const [w, v] = seated();
    w.owned.oil = oil;
    w.me.brush = paint("blue");
    steps(w, 60, { ...noInput(), spray: true, hand: true });
    w.rain = w.rainTo = w.wet = 1;
    w.holdRain = true;
    steps(w, 80 * HZ, { ...noInput(), hand: true });
    expect(colour(v), oil ? "with oil" : "without").toBe(paint(oil ? "blue" : "red"));
  }
}, 60_000);
test("a sprayer gives another colour and plate for money, and a wash brings the old paint back", () => {
  const [w, v] = seated();
  const shop = [...w.city.places.values()].find((p) => p.kind === "spray")!;
  const wash = [...w.city.places.values()].find((p) => p.kind === "wash")!;
  w.me.brush = paint("orange");
  const { plate } = v;
  const at = { x: v.x, z: v.z };
  const to = (p: { x: number; z: number }): void => {
    Object.assign(v, { x: at.x, z: at.z, px: at.x, pz: at.z, vx: 0, vz: 0 });
    steps(w, 10, { ...noInput(), hand: true });
    Object.assign(v, { x: p.x, z: p.z, px: p.x, pz: p.z, vx: 0, vz: 0 });
    steps(w, 4 * HZ, { ...noInput(), hand: true });
  };
  to(shop);
  expect([v.base, v.plate === plate, w.money]).toEqual([paint("orange"), false, 60 - PRICE.spray]);
  v.over = paint("blue");
  to(wash);
  expect(colour(v)).toBe(paint("orange"));
});
test("an officer lets pass who does not fit, and follows an innocent car that does", () => {
  const [w, v] = seated("van", "blue");
  steps(w, 5);
  for (const c of w.cops) if (c.car) c.car.gone = true;
  steps(w, 2);
  const seen = { colour: 1 << paint("red"), kind: 1 << kindOf("van"), coat: 255, plate: "?????", way: -1, foot: false, far: 0 }; // prettier-ignore
  w.telling.push({ due: w.tick, by: null, who: "A lady", from: "call", street: "", x: v.x, z: v.z, deed: "job", seen, heat: 40 }); // prettier-ignore
  const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
  const other = w.addVehicle(kindOf("van"), paint("red"), v.x + c * 12, v.z + s * 12, v.yaw);
  other.kept = "test";
  other.hand = true;
  const car = w.addVehicle(kindOf("police"), paint("black"), v.x - c * 9, v.z - s * 9, v.yaw);
  car.driver = Driver.police;
  const cop = newCop(w, car, null);
  if (!w.cops.includes(cop)) w.cops.push(cop);
  let innocent = false;
  for (let i = 0; i < 20 * HZ; i++) {
    w.step({ ...noInput(), hand: true });
    expect(cop.target).not.toBe(-2);
    innocent ||= cop.target === other.id;
  }
  expect(innocent).toBe(true);
}, 60_000);
test("whoever is hit from behind has done nothing", () => {
  const [w, v] = seated();
  steps(w, 5);
  const other = w.addVehicle(kindOf("saloon"), paint("white"), v.x - Math.cos(v.yaw) * 9, v.z - Math.sin(v.yaw) * 9, v.yaw); // prettier-ignore
  [other.vx, other.vz, other.kept] = [Math.cos(v.yaw) * 12, Math.sin(v.yaw) * 12, null];
  other.driver = Driver.police;
  steps(w, 90, { ...noInput(), hand: true });
  expect(w.events.some((e) => e.kind === "bump")).toBe(true);
  expect([w.stats.seen, w.telling.length, w.stats.chases]).toEqual([0, 0, 0]);
});
test("being caught costs little and forgets everything", () => {
  const [w] = seated();
  w.money = 20;
  w.heat = 60;
  w.caught();
  expect([w.money, w.heat, w.slip.empty, w.me.car]).toEqual([0, 0, true, null]);
});
test("telephones ring one job for each giver, act after act, and at last the finale", () => {
  const done = new Set<string>();
  expect(ringing(done).map((j) => j.giver).toSorted()).toEqual(["bruno", "ottilie", "quill"]); // prettier-ignore
  let n = 0;
  while (ringing(done).length > 0) {
    done.add(ringing(done)[0]!.id);
    n++;
  }
  expect(n).toBe(25);
  expect([...done].at(-1)).toBe("finale");
  expect(ACTS.at(-1)).toBe(24);
});
test("a job answers from its telephone, and not while another one runs", () => {
  const w = new World(3);
  w.open = true;
  const job = w.rings()[0]!;
  const p = w.city.place(job.phone);
  w.put(p.doorX, p.doorZ);
  w.use();
  expect(w.events.at(-1)).toMatchObject({ kind: "answer", text: job.id });
  new Run(job, w).begin(w);
  expect(w.rings()).toHaveLength(0);
});
test("money buys each thing once", () => {
  const w = new World(1);
  w.money = 130;
  expect([buy(w, "tyres"), buy(w, "friend"), buy(w, "friend"), w.money]).toEqual([false, true, false, 10]); // prettier-ignore
  expect(GOODS).toHaveLength(6);
});
test("the docks take what is on their list, and half the money for wet paint", () => {
  for (const wet of [false, true]) {
    const o = ORDERS[2]!;
    const [w, v] = seated(o.kind, wet ? "white" : o.paint, "dock");
    w.open = true;
    if (wet) v.over = paint(o.paint);
    expect(orderFor(w)).toBe(2);
    w.use();
    expect([w.shipped.has(2), w.money, w.me.car]).toEqual([true, 60 + (wet ? o.pay / 2 : o.pay), null]); // prettier-ignore
  }
});
test("whoever sits in a taxi gets a fare, and may leave it", () => {
  const [w] = seated("taxi", "yellow");
  w.open = true;
  steps(w, 4 * HZ);
  expect(w.run?.job.side).toBe(true);
  expect(w.rings().length).toBe(3);
});

test("a kept town comes back as it was", () => {
  const w = new World(1);
  const kept = fresh();
  Object.assign(w, { money: 321, hour: 17.25 });
  w.owned.tank = true;
  w.jumped.add(2);
  w.restored.add(11);
  w.shipped.add(4);
  kept.jobs = { errand: 7, tide: 3 };
  note(w, kept);
  const back = parse(JSON.stringify(kept));
  expect(back).toEqual(kept);
  const u = new World(2);
  settle(u, back);
  expect([u.money, u.hour, u.owned.tank, u.jumped.has(2), u.restored.has(11), u.shipped.has(4), u.done.size]).toEqual([321, 17.25, true, true, true, true, 2]); // prettier-ignore
  expect(strokesOf(7) + strokesOf(3)).toBe(5);
});
test("a stranger's save does no harm", () => {
  const bad = ["", "null", "[]", "{", '{"v":2}', '{"v":1,"city":7,"jobs":[1],"days":"x"}', JSON.stringify({ v: 1, sound: "loud", music: 1e9, station: 77, city: { money: -5, hour: 99, coat: 1e6, brush: -4, owned: ["__proto__", "tank", "tank"], jumped: [1, 1, 99, "2", null], stats: { __proto__: 3, seen: "x" } }, jobs: { nope: 1, errand: 255, constructor: 1 }, days: { "2026-12-31": -4, x: 5 } })]; // prettier-ignore
  for (const text of [null, ...bad]) {
    const k = parse(text);
    const w = new World(1);
    settle(w, k);
    steps(w, 2);
    expect(Number.isFinite(w.me.x + w.money + w.hour)).toBe(true);
    expect(k.city.money).toBeGreaterThanOrEqual(0);
  }
  const last = parse(bad.at(-1)!);
  expect([last.music, last.station, last.city.owned, last.city.jumped, last.jobs]).toEqual([1, 4, ["tank"], [1], { errand: 7 }]); // prettier-ignore
});
test("the errand of a day is the same for everybody, and another one tomorrow", () => {
  expect(JSON.stringify(errandOf("2026-12-31"))).toBe(JSON.stringify(errandOf("2026-12-31")));
  const all = new Set(Array.from({ length: 28 }, (_, i) => JSON.stringify(errandOf(`2027-02-${String(i + 1).padStart(2, "0")}`)))); // prettier-ignore
  expect(all.size).toBe(28);
  expect(seedOf("2026-12-31")).not.toBe(seedOf("2027-01-01"));
  expect(today(new Date(2026, 0, 5))).toBe("2026-01-05");
});
test("the computer player can do the errand of the day", () => {
  const date = "2027-01-01";
  let run: Run | null = null;
  for (let tries = 0; tries < 6 && run?.state !== "done"; tries++) {
    const w = new World(seedOf(date) + tries);
    run = new Run(errandOf(date), w);
    run.begin(w);
    const bot = new Bot();
    for (let i = 0; i < 60 * 400 && run.state === "on"; i++) w.step(bot.step(w));
  }
  expect(run!.state).toBe("done");
  expect(scoreOf(run!)).toBeGreaterThan(20);
  expect(shareText(date, run!)).toContain(date);
}, 120_000);
test("every job of the story has two marks that can be told apart", () => {
  for (const j of JOBS) expect(j.strokes[0].text).not.toBe(j.strokes[1].text);
});

test("everybody in a job wears a head that can be drawn, or goes on four legs", () => {
  let dogs = 0;
  for (const job of JOBS) {
    const w = new World(3);
    const run = new Run(job, w);
    run.begin(w);
    // Some steps speak of the car that one sits in by then.
    const car = [...run.cars.values()][0];
    if (car) w.sit(car);
    for (const s of job.steps) s.on?.(run, w);
    for (const f of w.folk) {
      if (f.hat === DOG) dogs++;
      else expect(f.hat, `${job.id}: ${f.name}`).toBeLessThan(HATS);
    }
  }
  expect(dogs).toBe(1);
});
test("the horn of a fire engine is its siren, and with it nobody minds how one drives", () => {
  const [w, v] = seated("engine", "red");
  steps(w, 2, { ...noInput(), horn: true });
  expect(v.siren).toBe(true);
  expect(w.deed("close")).toBe(0);
  steps(w, 2);
  steps(w, 2, { ...noInput(), horn: true });
  expect(v.siren).toBe(false);
  const [o, bean] = seated("bean", "red");
  steps(o, 4, { ...noInput(), horn: true });
  expect(bean.siren).toBe(false);
});
test("who sits about in the street sees as well as who walks, and leaps aside like everybody", () => {
  const w = new World(3);
  const p = w.city.place("museum");
  w.hour = 14;
  w.put(p.doorX, p.doorZ);
  const some = w.folk.filter((f) => f.spot >= 0);
  expect(some.length).toBeGreaterThan(30);
  expect(w.folk.length - some.length).toBeGreaterThan(30);
  // Nobody stands in a wall, in the water or before a door that a job needs.
  for (const s of w.city.spots) {
    expect(w.city.groundAt(s.x, s.z)).not.toBe(0);
    for (const o of w.city.places.values()) expect(Math.hypot(o.doorX - s.x, o.doorZ - s.z)).toBeGreaterThan(3); // prettier-ignore
  }
  const f = some[0]!;
  w.folk.length = 0;
  w.folk.push(f);
  const v = w.addVehicle(kindOf("bean"), paint("red"), f.x + Math.cos(f.yaw) * 4, f.z + Math.sin(f.yaw) * 4, 0); // prettier-ignore
  w.sit(v);
  steps(w, 1);
  expect(w.deed("job")).toBeGreaterThan(0);
  expect(w.telling.some((t) => t.by === f && t.seen.colour === 1 << paint("red"))).toBe(true);
});
