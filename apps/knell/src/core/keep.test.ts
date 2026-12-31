import { expect, test } from "vite-plus/test";
import { freshKept, keepDay, keepRush, KNOWN, parseKept } from "./keep";
import { cast, descend, freshProgress, hang, pour, raise, readProgress, recast } from "./progress";
import { price } from "./tuning";
import { World } from "./world";

test("what was kept comes back the same", () => {
  const kept = freshKept();
  const p = (kept.founder = freshProgress("soft"));
  Object.assign(p, { bronze: 1234, phials: 3, lit: ["stairfoot", "yard"], cradle: "yard", opened: ["back", "hoist"], stilled: ["osmund"], taken: ["lane", "head-fork"], names: ["wren"], gone: [3], knell: { x: 1, y: 0, z: -20, bronze: 9 } }); // prettier-ignore
  keepDay(kept, "2026-01-02", true, 4, 200);
  keepRush(kept, "true", true, 5, 900);
  expect(parseKept(JSON.stringify(kept))).toEqual(kept);
});
test("nonsense is read as if a stranger had written it", { timeout: 60_000 }, () => {
  for (const text of [null, "", "[]", "7", "{", '{"founder":7}', '{"days":[1]}']) expect(parseKept(text)).toEqual(freshKept()); // prettier-ignore
  const bad = parseKept(
    JSON.stringify({
      sound: 9,
      turn: "x",
      heard: ["verger", "dragon"],
      days: { yesterday: {}, "2026-01-01": { won: 1, rounds: 99, seconds: -1 } },
      founder: { bronze: -5, stats: { body: 99, arm: 2.5, lungs: 3 }, head: "sword", heads: { fork: 9, anvil: 2 }, hung: ["drone", "drone"], tones: ["drone", "x"], cradle: "moon", lit: ["moon"], opened: ["veil", "back"], stilled: "all", gone: [-1, 1e9, 2, 2], knell: { x: 1e9, y: 0, z: 0, bronze: 1 }, ended: "won" }, // prettier-ignore
    }),
  );
  expect(bad.sound).toBe(0.8);
  expect(bad.heard).toEqual(["verger"]);
  expect(bad.days).toEqual({ "2026-01-01": { won: false, rounds: 0, seconds: 0 } });
  const p = bad.founder!;
  expect([p.bronze, p.stats.body, p.stats.arm, p.stats.lungs, p.head]).toEqual([
    0,
    0,
    0,
    3,
    "maul",
  ]);
  expect(p.heads).toEqual({ maul: 0, anvil: 2 });
  expect(p.hung).toEqual(["drone", null]);
  expect([p.cradle, p.lit, p.opened, p.stilled, p.gone, p.knell, p.ended]).toEqual(["stairfoot", ["stairfoot"], ["back"], [], [2], null, null]); // prettier-ignore
  // And one can play on from there.
  const w = new World({ mode: "story", seed: 1, progress: p });
  for (let i = 0; i < 60; i++) w.step();
  expect(Number.isFinite(w.x)).toBe(true);
});
test("bronze buys what it says, and nothing without it", () => {
  const p = freshProgress();
  expect(raise(p, "body")).toBe(false);
  p.bronze = price(0) + price(1);
  expect(raise(p, "body") && raise(p, "arm")).toBe(true);
  expect(p.bronze).toBe(0);
  p.bronze = 5000;
  expect(pour(p, "fork")).toBe(false);
  p.taken.push("head-fork");
  expect(pour(p, "fork") && recast(p, "fork")).toBe(true);
  expect(p.head).toBe("fork");
  expect(cast(p, "lull")).toBe(false);
  expect(cast(p, "peal")).toBe(true);
  p.moulds.push("lull");
  expect(cast(p, "lull") && hang(p, "lull", 0)).toBe(true);
  expect(p.hung).toEqual(["lull", "peal"]);
});
test("the second descent keeps the founder and gives the city back", () => {
  const p = freshProgress();
  Object.assign(p, { bronze: 50, stilled: ["osmund", "ashlar"], opened: ["back"], names: ["wren"], taken: ["lane", "head-anvil"], phials: 4, ended: "ring" }); // prettier-ignore
  p.stats.body = 6;
  const q = descend(p);
  expect([q.descent, q.stats.body, q.bronze, q.stilled, q.opened, q.names, q.ended]).toEqual([
    2,
    6,
    50,
    [],
    [],
    [],
    null,
  ]);
  expect(q.taken).toEqual(["head-anvil"]);
  expect(readProgress(JSON.parse(JSON.stringify(q)), KNOWN)).toEqual(q);
});
