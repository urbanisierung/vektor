import { FoeAct, FoeKind, MOVE_NAMES } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { bring, type Moment } from "./act";
import { planOf } from "./index";
import { type Entry, MACHINES } from "./machines";
import type { Plan, Puppet } from "./puppet";
import { MAX_BONES } from "./rig";

/** Heights and moves as in crates/longshadow/src/foes/kinds.rs, in the order of `MACHINES`. */
const RULES: Record<string, { high: number; moves: (typeof MOVE_NAMES)[number][]; run: number }> = {
  mower: { high: 2.3, moves: ["swing", "mow"], run: 4 },
  picker: { high: 3.4, moves: ["reach", "peck"], run: 5.4 },
  roller: { high: 2.2, moves: ["charge", "bump"], run: 2.6 },
  scarer: { high: 2.6, moves: ["throw", "flail"], run: 0 },
  lampbearer: { high: 2.5, moves: ["swat", "thrust"], run: 3.6 },
  escapement: { high: 7, moves: ["sweep", "drop", "ring"], run: 0 },
  topper: { high: 5.6, moves: ["grab", "stamp", "snuff"], run: 3.4 },
  dipper: { high: 5.6, moves: ["haul", "stamp", "flash"], run: 2.6 },
  leveller: { high: 4.2, moves: ["roll", "stamp"], run: 3.4 },
  rake: { high: 7.5, moves: ["stamp", "rake"], run: 2.4 },
  sinker: { high: 5.6, moves: ["haul", "drop", "stamp"], run: 3 },
};

/** Lowest and highest corner of what is on the bones, and whether all numbers are numbers. */
function extent(plan: Plan, puppet: Puppet): { low: number; high: number } {
  const m = new Float32Array(MAX_BONES * 16);
  puppet.write(m);
  expect(m.every(Number.isFinite)).toBe(true);
  let [low, high] = [1e9, -1e9];
  for (const { mesh, joints } of Object.values(plan.kit.finish())) {
    const v = mesh.vertices;
    for (let i = 0; i < v.length / 8; i++) {
      const b = joints[i * 4]! * 16;
      const y =
        m[b + 1]! * v[i * 8]! + m[b + 5]! * v[i * 8 + 1]! + m[b + 9]! * v[i * 8 + 2]! + m[b + 13]!;
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
  }
  return { low, high };
}

const made = MACHINES.map((entry, i): [string, Entry, number, number] => [
  entry.name,
  entry,
  Math.min(i + 1, FoeKind.bell),
  Math.max(i + 1 - FoeKind.bell, 0),
]);
test.for(made)("%s: size, feet, every act", ([name, entry, foe, extra]) => {
  const rule = RULES[name]!;
  const plan = planOf(entry, true);
  const coarse = planOf(entry, false);
  const large = foe === FoeKind.bell;
  expect(plan.kit.triangles).toBeLessThan(large ? 24_000 : 16_000);
  expect(coarse.kit.triangles).toBeLessThan(large ? 5_000 : 3_500);
  expect(coarse.kit.names).toEqual(plan.kit.names);

  const moment = (act: number, since: number, more: Partial<Moment> = {}): Moment => ({
    foe,
    extra,
    act,
    since,
    lead: 1,
    ...more,
  });
  const rest = extent(plan, bring(plan, moment(FoeAct.notice, 1)));
  expect(rest.high).toBeGreaterThan(rule.high * 0.88);
  expect(rest.high).toBeLessThan(rule.high * 1.18);
  expect(Math.abs(rest.low)).toBeLessThan(0.05);

  // Nothing goes through the ground.
  const acts = [
    FoeAct.rest,
    FoeAct.walk,
    FoeAct.search,
    FoeAct.stagger,
    FoeAct.open,
    FoeAct.drink,
    FoeAct.sleep,
  ];
  for (const act of acts)
    expect(extent(plan, bring(plan, moment(act, 1.2))).low, `act ${act}`).toBeGreaterThan(-0.16);
  for (const move of rule.moves)
    for (const since of [0.3, 0.6, 0.8, 1, 1.4])
      expect(
        extent(plan, bring(plan, moment(FoeAct.move + MOVE_NAMES.indexOf(move), since))).low,
        `${move} ${since}`,
      ).toBeGreaterThan(-0.3);

  const heap = extent(plan, bring(plan, moment(FoeAct.broken, 4)));
  expect(heap.high).toBeLessThan(rule.high * 0.55);
  expect(heap.low).toBeGreaterThan(-0.3);

  // A foot that stands does not slide.
  if (!rule.run || !plan.kit.legs.length) return;
  const before = new Float32Array(MAX_BONES * 3);
  let [still, slides] = [0, 0];
  bring(plan, moment(FoeAct.chase, 1, { v: rule.run }), 0, (p) => {
    for (const { end } of plan.kit.legs) {
      const o = end * 3;
      const moved = Math.hypot(p.at[o]! - before[o]!, p.at[o + 2]! - before[o + 2]!);
      const low = p.at[o + 1]! < plan.kit.rest[end]![1] + 0.004;
      if (low && moved < 0.002) still++;
      else if (low) slides++;
    }
    before.set(p.at);
  });
  expect(still).toBeGreaterThan(30);
  expect(slides / still).toBeLessThan(0.35);
});
