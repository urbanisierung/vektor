import { expect, test } from "vite-plus/test";
import { finish, fresh, keepersOf, nextGoal, parse, today, weaponsOf } from "./keep";
import { cleanName, decode, encode } from "./link";
import { ARENA, LOOP, WEAPONS } from "./tuning";
import { World } from "./world";

const ended = (more: object): World =>
  Object.assign(new World({ seed: 5, hour: 1, keeper: "ines", weapons: WEAPONS }), more);

test("a won night opens the next hour and what belongs to it, once", () => {
  const kept = fresh();
  expect(weaponsOf(kept)).toEqual(["needle", "pendulum", "bell", "spark", "mortar"]);
  expect(keepersOf(kept)).toEqual(["ines"]);
  const won = ended({ phase: "won", loop: 7, score: 9000, fallen: 200, clean: 3 });
  const first = finish(kept, won, null);
  expect(first).toEqual({ record: true, opened: ["winter", "trap", "lantern", "odile", "thread", "music"], hour: 2 }); // prettier-ignore
  expect(finish(kept, won, null)).toEqual({ record: false, opened: [], hour: 0 });
  expect(kept.open).toBe(2);
  expect(nextGoal(kept)!.id).toBe("bram");
});
test("the night of the day keeps the best of each day and forgets old ones", () => {
  const kept = fresh();
  for (let d = 0; d < 80; d++)
    finish(kept, ended({ phase: "lost", loop: 3, score: 100 }), today(new Date(2026, 0, 1 + d)));
  expect(Object.keys(kept.days)).toHaveLength(60);
  expect(finish(kept, ended({ phase: "lost", score: 50 }), "2026-03-21").record).toBe(false);
  expect(kept.days["2026-03-21"]!.score).toBe(100);
});
test("what is stored is only taken over where it fits", () => {
  const kept = fresh();
  finish(kept, ended({ phase: "won", loop: 7, score: 9000, fallen: 200 }), "2026-12-30");
  expect(parse(JSON.stringify(kept))).toEqual(kept);
  for (const bad of [null, "", "{", "null", "[]", "7", '"x"']) expect(parse(bad)).toEqual(fresh());
  const odd = parse(
    '{"sound":9,"hour":12,"open":1.5,"keeper":"__proto__","best":{"1":-4,"99":5},"days":{"x":{"score":1}},"fallen":"9","name":7}',
  );
  expect(odd).toEqual(fresh());
  // Chosen, but never opened.
  expect(parse('{"keeper":"bram"}').keeper).toBe("ines");
});

const path = new Float32Array(LOOP * 2);
for (let t = 0; t < LOOP; t++) {
  path[t * 2] = Math.sin(t / 90) * 6;
  path[t * 2 + 1] = Math.cos(t / 90) * 6;
}
const night = { seed: 0xfedcba98, hour: 12, keeper: "tock" } as const;
const link = encode(night, 12_345, "Zoë <b>", { weapon: "bell", path, length: LOOP });

test("a link brings night, points and self across", () => {
  expect(link.length).toBeLessThan(800);
  const got = decode(link)!;
  expect(got).toMatchObject({ ...night, score: 12_345, name: "Zoë b", weapon: "bell" });
  for (let t = 0; t < LOOP - 10; t++) {
    expect(Math.abs(got.path[t * 2]! - path[t * 2]!)).toBeLessThan(0.02);
    expect(Math.abs(got.path[t * 2 + 1]! - path[t * 2 + 1]!)).toBeLessThan(0.02);
  }
});
test("one who fell stands where the recording ends", () => {
  const got = decode(encode(night, 1, "", { weapon: "bell", path, length: 300 }))!;
  expect(got.name).toBe("A friend");
  expect(got.path[LOOP * 2 - 2]).toBeCloseTo(path[598]!, 1);
});
test("links that somebody has changed are refused or harmless", () => {
  for (const bad of [
    "",
    "%",
    "AQ",
    link.slice(0, -1),
    `${link}AAAA`,
    link.slice(4),
    "A".repeat(1e6),
  ])
    expect(decode(bad)).toBeNull();
  // Every single letter changed: either refused, or a night that can be played.
  for (let i = 0; i < link.length; i++) {
    const got = decode(link.slice(0, i) + (link[i] === "_" ? "A" : "_") + link.slice(i + 1));
    if (!got) continue;
    expect(got.name.length).toBeLessThanOrEqual(16);
    let most = 0;
    for (let t = 0; t < LOOP; t += 5) most = Math.max(most, Math.hypot(got.path[t * 2]!, got.path[t * 2 + 1]!)); // prettier-ignore
    expect(most).toBeLessThanOrEqual(ARENA + 1e-4);
  }
  expect(cleanName("  \u202Eevil\u0000<img src=x>  ")).toBe("evilimg srcx");
});
