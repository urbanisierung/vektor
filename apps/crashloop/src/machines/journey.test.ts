import { expect, test } from "vite-plus/test";
import { journeyOf } from "./journey";
import type { Leg } from "./traffic";
import { ROOT } from "./ways";

const HOLE = [0, 1.1, 11.44] as const;
const at = (x: number) => [ROOT, [x, ROOT[1], ROOT[2]], [x, 2, ROOT[2]]] as const;
const WAYS: Record<string, readonly (readonly [number, number, number])[]> = {
  "a/service/front": at(5),
  "a/pod/front": at(6),
  "a/service/back": at(9),
};
const wayOf = (ref: string) => WAYS[ref] ?? null;
const door: Leg = { from: null, via: "a/ingress/a", to: "i/pod/nginx", ok: true };
const front: Leg = { from: "i/pod/nginx", via: "a/service/front", to: "a/pod/front", ok: true };
const back: Leg = { from: "a/pod/front", via: "a/service/back", to: "a/pod/back", ok: true };
const kinds = (legs: Leg[], status: number) =>
  journeyOf({ host: "a", legs, status }, wayOf, HOLE).map((s) =>
    "mood" in s ? `${s.kind} ${s.mood}` : s.kind,
  );

test("a good request goes through every Service and comes back green", () => {
  expect(kinds([door, front, back], 200)).toEqual([
    "go waiting",
    "rest waiting",
    "go waiting",
    "cable",
    "go waiting",
    "cable",
    "go good",
    "answer",
    "rest good",
  ]);
});

test("a request turns red where it fails and comes back red", () => {
  const dead = { ...back, to: null, ok: false };
  const legs = [door, front, dead];
  expect(kinds(legs, 503).slice(4)).toEqual([
    "go waiting",
    "rest bad",
    "go bad",
    "answer",
    "rest bad",
  ]);
  const steps = journeyOf({ host: "a", legs, status: 503 }, wayOf, HOLE);
  expect(steps[5]).toMatchObject({ at: [9, 2.36, ROOT[2]], sparks: true });
  // The cable to a pod that answers badly is red itself.
  const bad = journeyOf(
    { host: "a", legs: [door, { ...front, ok: false }], status: 500 },
    wayOf,
    HOLE,
  );
  expect(bad.find((s) => s.kind === "cable")).toMatchObject({ ok: false });
});

test("without a rule it never leaves the desk", () => {
  expect(kinds([{ ...door, ok: false }], 404)).toEqual([
    "go waiting",
    "rest waiting",
    "answer",
    "rest bad",
  ]);
});

test("a name that nobody knows fails at the one who asked", () => {
  const lost = { from: "a/pod/front", via: null, to: null, ok: false };
  const steps = journeyOf({ host: "a", legs: [door, front, lost], status: 502 }, wayOf, HOLE);
  expect(steps[4]).toMatchObject({ kind: "rest", at: [6, 2.36, ROOT[2]], mood: "bad" });
});
