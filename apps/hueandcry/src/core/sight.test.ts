import { expect, test } from "vite-plus/test";
import { newVehicle, type Vehicle } from "./car";
import { Chance } from "./chance";
import { type City, palmouth } from "./city";
import { type Eyes, type Light, nothing, type Seen, seeCar, seeWalker } from "./sight";
import { ALL_COATS, ALL_KINDS, ALL_PAINTS, coat, kindOf, paint, PAINTS, SIGHT } from "./tuning"; // prettier-ignore
import { noInput, World } from "./world";
import { Bot } from "./bot";
import { Run } from "./job";
import { jobOf } from "./story";

const NOON: Light = { day: 1, air: 1 };
const city = palmouth();
const eyes = (x: number, z: number, more: Partial<Eyes> = {}): Eyes => ({ x, z, yaw: 0, wide: Math.PI, lamp: false, above: false, ...more }); // prettier-ignore
/** The middle of a long straight street, and which way it goes. */
const e = city.edges.reduce((a, b) => (b.long > a.long && !b.tunnel && b.district !== "thumb" ? b : a)); // prettier-ignore
const at = (s: number): [number, number] => [city.nodes[e.a]!.x + e.dx * (e.long / 2 + s), city.nodes[e.a]!.z + e.dz * (e.long / 2 + s)]; // prettier-ignore
const car = (id = "van", hue = "red"): Vehicle => {
  const [x, z] = at(0);
  return newVehicle(1, kindOf(id as "van"), paint(hue as "red"), x, z, Math.atan2(e.dz, e.dx), 0, new Chance(3)); // prettier-ignore
};
const see = (v: Vehicle, from: Eyes, light = NOON): Seen | null => {
  const out = nothing();
  return seeCar(out, city, light, from, v) ? out : null;
};

test("near by, at noon, one sees everything there is", () => {
  const v = car();
  const seen = see(v, eyes(...at(-7)))!;
  expect(seen.colour).toBe(1 << paint("red"));
  expect(seen.kind).toBe(1 << kindOf("van"));
  expect(seen.plate.trim()).toBe(v.plate.trim());
});
test("with distance goes first the plate, then the colour, then the kind, then all", () => {
  const v = car();
  const known = [12, 30, 55, 70, 80].map((d) => {
    const s = see(v, eyes(...at(-d)));
    return s && [s.plate !== "?????", s.colour === 1 << v.base, s.kind === 1 << v.kind].map(Number).join("");
  }); // prettier-ignore
  expect(known).toEqual(["111", "011", "001", "000", null]);
  expect(see(v, eyes(...at(-12)))!.plate).toBe(`${v.plate.slice(0, 2)}???`);
});
test("a plate is not read from the side", () => {
  const v = car();
  const [x, z] = at(0);
  expect(see(v, eyes(x - e.dz * 6, z + e.dx * 6))!.plate).toBe("?????");
});
test("at night colours are only pale or dark, and rain shortens the view", () => {
  const v = car();
  // Any place without a lamp.
  let dark: [number, number] | null = null;
  for (const o of city.edges) {
    for (let s = 8; s < o.long - 8 && !dark; s += 3) {
      const p: [number, number] = [city.nodes[o.a]!.x + o.dx * s, city.nodes[o.a]!.z + o.dz * s];
      if (city.lamplight(...p) < 0.2 && !city.coverAt(...p)) dark = p;
    }
  }
  [v.x, v.z] = dark!;
  const night = see(v, eyes(v.x + 5, v.z), { day: 0.05, air: 1 });
  if (night) {
    expect(night.colour & (1 << v.base)).not.toBe(0);
    expect(night.colour).not.toBe(1 << v.base);
    expect(night.plate).toBe("?????");
  }
  expect(see(car(), eyes(...at(-60)), { day: 1, air: 0.6 })).toBeNull();
});
test("nobody sees through a house, and from above nobody sees through a roof", () => {
  const b = city.buildings.find((o) => o.style === "town" && Math.min(o.hw, o.hd) > 4)!;
  const hidden = nothing();
  let blocked = 0;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI;
    const [dx, dz] = [Math.cos(a) * 26, Math.sin(a) * 26];
    if (!seeWalker(hidden, city, NOON, eyes(b.x + dx, b.z + dz), b.x - dx, b.z - dz, 0, 0, 0)) blocked++; // prettier-ignore
  }
  expect(blocked).toBe(40);
  const wash = [...city.places.values()].find((p) => p.kind === "wash")!;
  const v = car();
  [v.x, v.z] = [wash.x, wash.z];
  expect(see(v, eyes(wash.x, wash.z + 5, { above: true }))).toBeNull();
});
test("who sits behind glass keeps the coat to themselves, unless one stands close", () => {
  const v = car("sports");
  v.coat = coat("green");
  expect(see(v, eyes(...at(-20)))!.coat).toBe(1 << coat("green"));
  const bus = car("bus", "green");
  bus.coat = coat("green");
  expect(see(bus, eyes(...at(-20)))!.coat).toBe(ALL_COATS);
});

const certain = (mask: number): boolean => (mask & (mask - 1)) === 0;
/** A line of sight worked out in another way than the rules do it: the line against every wall's own rectangle, a metre smaller. */
const throughWall = (c: City, ax: number, az: number, bx: number, bz: number): boolean =>
  c.solids.some((o) => {
    if (o.high < 2.5) return false;
    let [t0, t1] = [0, 1];
    for (const [ux, uz, half] of [[o.c, -o.s, o.hw - 1], [o.s, o.c, o.hd - 1]] as const) {
      if (half <= 0) return false;
      const from = (ax - o.x) * ux + (az - o.z) * uz;
      const by = (bx - ax) * ux + (bz - az) * uz;
      if (Math.abs(by) < 1e-9) {
        if (Math.abs(from) > half) return false;
        continue;
      }
      const [p, q] = [(-half - from) / by, (half - from) / by];
      t0 = Math.max(t0, Math.min(p, q));
      t1 = Math.min(t1, Math.max(p, q));
    }
    return t0 < t1;
  }); // prettier-ignore
test("the two ways of looking agree about walls", () => {
  const c = new Chance(5);
  let [walls, both] = [0, 0];
  for (let i = 0; i < 3000; i++) {
    const [ax, az] = [c.between(-200, 200), c.between(-300, 300)];
    const [bx, bz] = [ax + c.between(-50, 50), az + c.between(-50, 50)];
    if (!throughWall(city, ax, az, bx, bz)) continue;
    walls++;
    if (!city.clear(ax, az, bx, bz)) both++;
  }
  expect(walls).toBeGreaterThan(500);
  expect(both).toBe(walls);
});
test("whatever gets on to the slip in whole jobs was really there to be seen", () => {
  const counts = { all: 0, colour: 0, plate: 0, coat: 0, vague: 0 };
  for (const id of ["errand", "wet", "parade"]) {
    const w = new World(9);
    const run = new Run(jobOf(id)!, w);
    run.begin(w);
    const bot = new Bot();
    let known = new Set<unknown>();
    for (let k = 0; k < 60 * 100 && run.state === "on"; k++) {
      const input = bot.step(w);
      // Now and then something that people look round for.
      if (k % 400 > 380) Object.assign(input, noInput(), { gas: 1, horn: true, turn: 0.4 });
      w.step(input);
      if (k % 300 === 0) w.deed("job");
      const now = new Set<unknown>(w.telling);
      for (const t of w.telling) {
        if (known.has(t) || t.from === "owner" || t.from === "call" || !t.by) continue;
        const { seen, by } = t;
        const { me } = w;
        const d = Math.hypot(by.x - me.x, by.z - me.z);
        // One step has gone by at most: a metre is allowed for.
        const near = (m: number): boolean => d <= m + 1;
        counts.all++;
        if (seen.colour !== ALL_PAINTS || seen.kind !== ALL_KINDS || seen.coat !== ALL_COATS) expect(throughWall(w.city, by.x, by.z, me.x, me.z), `${id}: through a wall`).toBe(false); // prettier-ignore
        expect(near(SIGHT.far * w.light.air)).toBe(true);
        if (me.car && !seen.foot) {
          const hue = me.car.over >= 0 ? me.car.over : me.car.base;
          expect(seen.kind & (1 << me.car.kind), "kind").not.toBe(0);
          expect(seen.colour & (1 << hue), `${PAINTS[hue]!.id} in ${id}`).not.toBe(0);
          if (certain(seen.colour)) {
            counts.colour++;
            expect(near(SIGHT.colour)).toBe(true);
          } else counts.vague++;
          for (let i = 0; i < 5; i++) if (seen.plate[i] !== "?") expect(me.car.plate.padEnd(5, " ")[i]).toBe(seen.plate[i]); // prettier-ignore
          if (seen.plate !== "?????") {
            counts.plate++;
            expect(near(SIGHT.someplate)).toBe(true);
          }
        }
        if (certain(seen.coat)) {
          counts.coat++;
          expect(seen.coat).toBe(1 << me.coat);
          expect(near(SIGHT.coat)).toBe(true);
        }
      }
      known = now;
    }
  }
  expect(counts.all).toBeGreaterThan(12);
  expect(counts.colour).toBeGreaterThan(3);
}, 60_000);
