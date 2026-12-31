import { describe, expect, it } from "vite-plus/test";
import { CROP_IDS, CROPS, DISHES, ITEMS, PLACES } from "./goods";
import { leanOf } from "./lean";
import { ALMANAC, LETTERS } from "./letters";
import { PERSON_IDS, personOf } from "./people";
import { heightAt, LANDING, outward, PLATES } from "./shell";
import { Bond } from "./state";
import { bedAt, FIXED, World } from "./world";

const awake = (seed = 1): World => {
  const w = new World(seed);
  w.wake();
  return w;
};
function stand(w: World, x: number, z: number): void {
  Object.assign(w.me, { x, z, dx: 0, dz: 0 });
}
function press(w: World, ticks = 1): void {
  w.input.act = false;
  w.step();
  w.input.act = true;
  for (let i = 0; i < ticks; i++) w.step();
  w.input.act = false;
}
const what = (w: World) => w.events.map((e) => e.what);

describe("a bed", () => {
  it("is sown, watered, grows by night and is harvested, all with one button", () => {
    const w = awake();
    const at = bedAt(2, 5);
    stand(w, at.x, at.z);
    press(w);
    expect(w.bed(29)).toMatchObject({ crop: "marshbeet", wet: false });
    expect(w.s.seeds.marshbeet).toBe(13);
    press(w, 20);
    expect(w.bed(29).wet).toBe(true);
    expect(w.s.can).toBe(7);
    // At home in the marsh: 1.34 a night.
    for (let i = 0; i < 3; i++) {
      w.bed(29).wet = true;
      w.sleep();
    }
    w.wake();
    expect(w.bed(29).grown).toBe(CROPS.marshbeet.days);
    stand(w, at.x, at.z);
    press(w);
    expect(w.count("marshbeet")).toBe(3);
    expect(w.bed(29).crop).toBeNull();
  });
  it("without water grows slowly and never dies", () => {
    const w = awake();
    w.bed(24).crop = "marshbeet";
    w.s.weather = "clear";
    w.sleep();
    expect(w.bed(24).grown).toBeGreaterThan(0);
    expect(w.bed(24).grown).toBeLessThan(0.6);
    for (let i = 0; i < 12; i++) w.sleep();
    expect(w.bed(24)).toMatchObject({ crop: "marshbeet", grown: 3 });
  });
});

describe("Marrow", () => {
  it("walks by day, stands by night and at a village", () => {
    const w = awake();
    w.sleep();
    expect(w.s.miles).toBeGreaterThan(3);
    w.sleep();
    expect(w.s.market).not.toBeNull();
    const { miles } = w.s;
    w.wake();
    for (let i = 0; i < 600; i++) w.step();
    expect(w.s.miles).toBe(miles);
  });
  it("waits at a fork until somebody has chosen", () => {
    const w = awake();
    for (let i = 0; i < 12; i++) w.sleep();
    expect(w.leg).toBe(0);
    expect(w.atFork).toBe(true);
    w.wake();
    expect(w.choose(1)).toBe(false);
    stand(w, FIXED.map.x, FIXED.map.z - 1);
    expect(w.choose(1)).toBe(true);
    const { place } = w.s.forks[1]!;
    w.sleep();
    expect([w.leg, w.place, w.s.turn]).toEqual([1, place, -1]);
  });
  it("never walks herself to pieces, and nothing gets lost while nobody cares", () => {
    const w = awake();
    w.s.bag.honey = 3;
    for (let i = 0; i < 200; i++) w.sleep();
    expect(w.s.tired).toBeLessThanOrEqual(100);
    expect(w.count("honey")).toBe(3);
    expect(w.s.plates.filter((p) => p.open).length).toBeGreaterThanOrEqual(3);
  }, 60_000);
  it("is happier scratched, sung to and level", () => {
    const [a, b] = [awake(), awake()];
    for (let i = 0; i < 6; i++) {
      a.s.itches = [];
      a.s.scratched = 3;
      a.sing();
      a.sleep();
      b.sleep();
    }
    expect(a.s.comfort).toBeGreaterThan(b.s.comfort + 15);
    expect(a.s.plates.filter((p) => p.open).length).toBeGreaterThan(b.s.plates.filter((p) => p.open).length); // prettier-ignore
  });
  it("leans to where the weight is", () => {
    const w = awake();
    w.s.plates[4]!.kind = "cistern";
    expect(leanOf(w.s)).toBeGreaterThan(1.5);
    w.s.plates[5]!.kind = "pond";
    expect(Math.abs(leanOf(w.s))).toBeLessThan(0.3);
  });
});

describe("people", () => {
  it("come aboard, get a house, and are asked nothing in vain", () => {
    const w = awake();
    while (!w.s.market) w.sleep();
    expect(w.s.friends.ottoline.bond).toBe(Bond.new);
    expect(w.talk("ottoline").lines).toEqual(personOf("ottoline").meet);
    w.s.buttons = 500;
    w.s.boards = 20;
    expect(w.house("ottoline", 0)).toBe(true);
    expect(w.house("ottoline", 1)).toBe(false);
    w.sleep();
    const { want } = w.talk("ottoline");
    expect(want).toMatchObject({ items: ["marshbeet"], count: 3, have: null });
    expect(w.give("ottoline")).toBeNull();
    w.s.bag.marshbeet = 4;
    expect(w.give("ottoline")).toHaveLength(2);
    expect(w.count("marshbeet")).toBe(1);
    // Then a pause, with small talk that names nobody who is not there.
    expect(w.scene("ottoline")).toBeNull();
    for (let i = 0; i < 20; i++)
      expect(w.talk("ottoline").lines[0]).not.toMatch(/goat|Nettie|Vole/);
  });
  it("each have five scenes, the last of which asks for nothing", () => {
    for (const id of PERSON_IDS) {
      const { scenes } = personOf(id);
      expect(scenes).toHaveLength(5);
      expect(scenes[4]!.want).toBeUndefined();
      for (const s of scenes) if (s.want) expect(s.thanks?.length).toBeGreaterThan(0);
    }
  });
  it("want only what one can get", () => {
    for (const id of PERSON_IDS)
      for (const { want } of personOf(id).scenes)
        for (const item of want?.items ?? []) expect(ITEMS[item]).toBeDefined();
  });
});

describe("the basket", () => {
  it("buys on every day, pays more in a village, and only at the landing", () => {
    const w = awake();
    w.s.bag.marshbeet = 2;
    expect(w.sell("marshbeet")).toBe(false);
    stand(w, LANDING.x - 2, 0);
    const less = w.priceOf("marshbeet");
    expect(w.sell("marshbeet")).toBe(true);
    expect(w.s.buttons).toBe(30 + less);
    while (!w.s.market) w.sleep();
    expect(w.priceOf("marshbeet")).toBeGreaterThan(less);
  });
  it("no dish is worth less than what is in it", () => {
    for (const [name, d] of Object.entries(DISHES)) {
      const raw = d.from.reduce((n, [i, k]) => n + k * (i === "fish" ? 12 : ITEMS[i].price), 0);
      expect(d.price, name).toBeGreaterThan(raw);
    }
  });
});

describe("the line", () => {
  it("brings up something of the place", () => {
    const w = awake();
    const edge = w.things.find((t) => t.kind === "edge")!;
    stand(w, edge.x, edge.z);
    press(w);
    expect(w.line?.phase).toBe("wait");
    while (w.line?.phase === "wait") w.step();
    press(w);
    expect(w.line?.phase).toBe("pull");
    while (w.line && (w.line.at < w.line.from + 0.04 || w.line.at > w.line.to - 0.04)) w.step();
    w.input.act = true;
    w.step();
    expect(what(w)).toContain("catch");
    expect(w.gives().catch).toHaveLength(1);
  });
});

describe("the shell", () => {
  it("has its things on it and nothing in the way of them", () => {
    const w = awake();
    for (const p of w.s.plates) p.open = true;
    w.settle();
    for (const t of w.things) {
      expect(outward(t.x, t.z), t.kind).toBeLessThan(0.97);
      // Someone who stands as near as walls allow reaches it.
      const at = { x: t.x - Math.sign(t.x || 1) * 0.01, z: t.z };
      stand(w, at.x, at.z - 0.2);
      w.input.x = 0.2;
      w.step();
      expect(Math.hypot(w.me.x - t.x, w.me.z - t.z), `${t.kind} ${t.n}`).toBeLessThan(
        t.reach + 0.5,
      );
      w.input.x = 0;
    }
  });
  it("is highest in the middle and has a shore", () => {
    expect(heightAt(0, 0)).toBeGreaterThan(heightAt(0, 23));
    expect(heightAt(0, 23)).toBeGreaterThan(heightAt(24, 0));
    for (const p of PLATES) expect(heightAt(p.x, p.z)).toBeGreaterThan(1);
  });
});

describe("words", () => {
  it("every letter can come", () => {
    expect(new Set(LETTERS.map((l) => l.id)).size).toBe(LETTERS.length);
    expect(ALMANAC.length).toBeGreaterThan(5);
    // One for each arrival, so that no country begins without a word.
    for (const p of PLACES)
      expect(LETTERS.some((l) => l.when?.arrive && l.when.place === p)).toBe(true);
  });
  it("every place has a crop that is at home there", () => {
    for (const p of PLACES) {
      expect(CROP_IDS.filter((c) => CROPS[c].thrives === p)).toHaveLength(2);
    }
  });
});
it("nobody gets stuck by walking straight against the hut", () => {
  const w = awake();
  stand(w, 0, -4);
  w.input.z = 1;
  for (let i = 0; i < 300; i++) w.step();
  expect(w.me.z).toBeGreaterThan(8);
});
