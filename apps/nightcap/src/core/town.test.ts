import { expect, test } from "vite-plus/test";
import { daily } from "./daily";
import { FOLK, personOf, stars } from "./folk";
import { done, finish, fresh, judge, MARK, next, open, openPart, parse } from "./keep";
import { LEVELS } from "./levels";
import { decode, empty, encode, HIGH, lacks, toLevel, WIDE } from "./link";
import { Night } from "./night";
import { follow, Guide, LONGEST } from "./plan";
import { World } from "./world";

function playOut(night: Night, plan: readonly string[]): void {
  const guide = new Guide(plan);
  while (!night.world.over && night.world.tick < LONGEST) {
    for (let deed; (deed = guide.think(night.world));)
      if (deed.dream) night.give(deed.who, deed.dream);
      else night.take(deed.who);
    night.world.eventCount = 0;
    night.step();
  }
}
test("a night that is wound back to any moment is what it was then, and goes on the same", () => {
  const level = LEVELS.find((l) => l.id === "drift")!;
  const night = new Night(level);
  playOut(night, level.plan);
  const [end, hash] = [night.end, night.world.hash()];
  for (const to of [end - 1, 777, 120, 121, 0, 901]) {
    const other = new Night(level);
    const guide = new Guide(level.plan);
    while (other.world.tick < to) {
      for (let deed; (deed = guide.think(other.world));) other.give(deed.who, deed.dream);
      other.step();
    }
    night.wind(to);
    expect(night.world.tick).toBe(to);
    expect(night.world.hash(), String(to)).toBe(other.world.hash());
  }
  night.wind(end);
  expect(night.world.hash()).toBe(hash);
  // What is let go of is forgotten.
  night.wind(10);
  night.cut();
  expect([night.end, night.deeds.length]).toEqual([10, 0]);
});
test("marks open the town, and those who came home live there", () => {
  const kept = fresh();
  expect([open(kept, 0), open(kept, 1), open(kept, 2), openPart(kept, 1)]).toEqual([true, true, false, false]); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const night = new Night(LEVELS[i]!);
    playOut(night, LEVELS[i]!.plan);
    expect(judge(night.world), LEVELS[i]!.id).toBe(MARK.done | MARK.all | MARK.quiet | MARK.few);
    const out = finish(kept, night.world, night.deeds, i, null);
    expect(out.faces).toEqual(stars(i));
    expect(out.part).toBe(i === 5 ? 1 : -1);
  }
  expect([done(kept, 5), next(kept), openPart(kept, 1), openPart(kept, 2)]).toEqual([true, 6, true, false]); // prettier-ignore
  expect(kept.home.length).toBe(stars(5).at(-1)! + 1);
  expect(parse(JSON.stringify(kept))).toEqual(kept);
});
test("a save that a stranger wrote does no harm", () => {
  for (const bad of [
    "",
    "{",
    "null",
    "[]",
    '{"marks":{"__proto__":15,"drift":99,"pudding":"x"},"home":[1,1,-3,600,"a"],"sound":7,"music":0.2,"best":{"drift":[{}]},"days":{"x":1,"2027-01-01":3},"own":["zz",4],"last":1e9}',
  ]) {
    // prettier-ignore
    const kept = parse(bad);
    expect(Object.keys(kept).toSorted()).toEqual(Object.keys(fresh()).toSorted());
    expect(kept.marks).toEqual({});
    expect(kept.own).toEqual([]);
    expect([kept.sound, kept.last]).toEqual([0.8, 0]);
  }
  expect(parse('{"home":[1,1,-3,600,"a"],"days":{"x":1,"2027-01-01":3}}')).toMatchObject({ home: [1], days: { "2027-01-01": 3 } }); // prettier-ignore
});
test("sixty people, all with a home, and nobody twice in a night", () => {
  expect(new Set(FOLK.map((f) => f.name)).size).toBe(60);
  expect(LEVELS.flatMap((_, i) => stars(i))).toEqual(FOLK.map((_, i) => i));
  LEVELS.forEach((l, n) => {
    const all = Array.from({ length: new World(l).count }, (_, i) => personOf(n, i));
    expect(new Set(all).size).toBe(all.length);
    for (const face of stars(n)) expect(all).toContain(face);
  });
});
test("a built night survives its link, and a broken link is refused", () => {
  const built = empty();
  built.name = "Zoë's night, 2!";
  built.blocks.fill(2, 7 * WIDE, 7 * WIDE + 9);
  built.things.push({ thing: "cat", x: 12, y: 5 }, { thing: "bell", x: 20, y: HIGH - 1 });
  built.par = 3;
  const code = encode(built);
  expect(decode(code)).toEqual(built);
  expect(code.length).toBeLessThan(480);
  const level = toLevel(built);
  expect([level.par, level.need, level.doors.length, level.beds.length]).toEqual([3, 8, 1, 1]);
  follow(new World(level), []);
  for (let i = 0; i < code.length; i += 3) {
    const other = decode(code.slice(0, i) + (code[i] === "A" ? "_" : "A") + code.slice(i + 1));
    if (other) follow(new World(toLevel(other)), [], 600);
  }
  for (const bad of ["", "AQ", code.slice(1), `${code}AAAA`, code.slice(0, -4), "<script>", "A".repeat(500)]) expect(decode(bad)).toBeNull(); // prettier-ignore
  expect(lacks({ ...built, things: [] })).toContain("door");
  expect(decode(encode({ ...built, name: "<b>\u202Eevil\n</b>" }))!.name).toBe("bevilb");
});
test("a night for each day, the same for everybody, and proved before it is offered", () => {
  for (const day of ["2026-12-31", "2027-01-01", "2027-02-28", "2028-02-29"]) {
    const [a, b] = [daily(day), daily(day)];
    expect(a.cells).toEqual(b.cells);
    const world = new World(a);
    follow(world, a.plan);
    expect([world.home, world.woken]).toEqual([world.count, 0]);
  }
  expect(daily("2027-01-02").cells).not.toEqual(daily("2027-01-03").cells);
}, 60_000);
