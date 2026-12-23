import { expect, test } from "vite-plus/test";
import { EXAMPLE } from "./example";
import type { Incident, Pack, Problem } from "./format";
import { validatePacks } from "./validate";

const says = (packs: readonly Pack[]) => validatePacks(packs).map((f) => f.say);
const one = EXAMPLE.incidents[0]!;
const change = (incident: Partial<Incident>, problem: Partial<Problem> = {}): Pack[] => [
  {
    ...EXAMPLE,
    incidents: [
      { ...one, problems: [{ ...one.problems[0]!, ...problem }, one.problems[1]!], ...incident },
    ],
  },
];

test("the example is sound", () => {
  expect(validatePacks([EXAMPLE])).toEqual([]);
});

test("finds what an author got wrong", () => {
  expect(says([EXAMPLE, EXAMPLE]).join("\n")).toContain("used twice");
  expect(says(change({ number: 11, briefing: "short", after: ["nope"] })).join("\n")).toMatch(
    /number[\s\S]*briefing[\s\S]*nope/i,
  );
  const wrong = says(
    change(
      {},
      {
        pages: ["no-page"],
        teaches: ["etcd", "juggling"],
        hints: ["a", "", "c"],
        solved: [{ who: "nobody", text: "?" }],
        props: [{ id: "x", kind: "postit", place: "desk", where: "here", text: "x".repeat(91) }],
      },
    ),
  ).join("\n");
  for (const part of ["no-page", "etcd", "juggling", "hint", "nobody", "90", "kubectl get"])
    expect(wrong).toContain(part);
});

const copy = (id: string, number: number, after: string[]): Incident => ({
  ...one,
  id,
  number,
  after,
  problems: one.problems.map((p) => ({ ...p, id: `${id}-${p.id}` })),
});
const pack = (incidents: Incident[]): Pack[] => [{ ...EXAMPLE, incidents }];

test("keeps two incidents open and `after` free of cycles", () => {
  expect(says(pack([copy("a", 1, []), copy("b", 2, ["a"]), copy("c", 3, ["b"])])).join()).toContain(
    "open",
  );
  expect(says(pack([copy("a", 1, []), copy("b", 2, ["c"]), copy("c", 3, ["b"])])).join()).toContain(
    "cycle",
  );
});

test("smalltalk is with somebody who exists", () => {
  const talk = { id: "hi", with: "nobody", options: [] };
  expect(says([{ ...EXAMPLE, smalltalk: [talk] }]).join()).toContain("`nobody` is not a character");
});
