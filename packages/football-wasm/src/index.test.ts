import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import * as contract from "./index";
import { LAYOUT, Match, Now, openBoard, options, type Skills, SKILLS, SQUAD } from "./index";

const file = (path: string) => new URL(path, import.meta.url);
const load = async () => loadSim(await readFile(file("../dist/sim.wasm")), LAYOUT);
const rust = (name: string) => readFile(file(`../../../crates/football/src/${name}.rs`), "utf8");
const camel = (name: string) => {
  const n = name.toLowerCase().replace(/_(.)/g, (_, c: string) => c.toUpperCase());
  return n;
};

test("the offsets and numbers are those of the crate", async () => {
  const modules = [
    ["draw", "at", contract.Match],
    ["draw", "body", contract.Body],
    ["draw", "word", contract.Now],
    ["draw", "about", contract.About],
    ["draw", "flag", contract.Flag],
    ["lib", "cue", contract.CueKind],
    ["lib", "count", contract.Count],
    ["pad", "button", contract.Button],
    ["referee", "sign", contract.Sign],
    ["referee", "react", contract.React],
    ["team", "skill", Object.fromEntries(SKILLS.map((name, i) => [name, i]))],
  ] as const;
  for (const [source, name, here] of modules) {
    const body = (await rust(source)).match(new RegExp(`pub mod ${name} \\{([^}]*)\\}`))![1]!;
    const there = [...body.matchAll(/const (\w+): \w+ = (\d+);/g)].map(([, key, value]) => [
      camel(key!),
      Number(value),
    ]);
    expect(Object.fromEntries(there), name).toEqual(here);
  }
  for (const [source, name, here] of [
    ["body", "Act", contract.Act],
    ["body", "Part", contract.Part],
    ["body", "Trick", contract.Trick],
    ["ball", "Grass", contract.Grass],
    ["pad", "Help", contract.Help],
    ["rules", "Phase", contract.Phase],
    ["school", "Lesson", contract.Lesson],
    ["school", "Verdict", contract.Verdict],
    ["rules", "Ends", contract.Ends],
    ["referee", "Why", contract.Why],
  ] as const) {
    const body = (await rust(source)).match(new RegExp(`pub enum ${name} \\{([^}]*)\\}`))![1]!;
    const there = [...body.matchAll(/(\w+) = (\d+),/g)].map(([, key, value]) => [
      key![0]!.toLowerCase() + key!.slice(1),
      Number(value),
    ]);
    expect(Object.fromEntries(there), name).toEqual(here);
  }
});

test("both teams come in and play", async () => {
  const sim = await load();
  const board = openBoard(sim);
  const one = Object.fromEntries(SKILLS.map((s) => [s, 0.7])) as Skills;
  const squad = Array.from({ length: SQUAD }, () => ({ ...one, height: 1.8, left: 0 }));
  const plan = { formation: 1, pressing: 0.5, width: 0.5, direct: 0.5, line: 0.5 };
  board.teams({ plan, squad }, { plan, squad });
  sim.solo(0, 1, options(1, 1, "home"), 5);
  for (let i = 0; i < 1200; i++) sim.step();
  sim.view(1);
  expect(sim.words[Now.leads]).toBeLessThan(11);
  expect(sim.words[Now.leads + 1]).toBe(contract.NONE);
  expect(sim.floats[Match.clock]).toBeGreaterThan(0);
  expect(sim.floats.every(Number.isFinite)).toBe(true);
  expect(() => board.teams({ plan, squad: squad.slice(1) }, { plan, squad })).toThrow(RangeError);
});

test("browser and server compute the same bits", async () => {
  const sim = await load();
  const soak = fileURLToPath(file("../../../target/release/examples/football_soak"));
  expect(sim.soakHash(7200)).toBe(Number(execFileSync(soak, ["7200"], { encoding: "utf8" })));
});
