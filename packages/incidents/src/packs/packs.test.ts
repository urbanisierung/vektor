import { expect, test } from "vite-plus/test";
import { INCIDENTS, type Incident, type Problem } from "../format";
import { play } from "../testing";
import { validatePacks } from "../validate";
import { PACKS } from "./index";

test("the fixed order leaves a choice", () => {
  const incidents = Object.entries(INCIDENTS).map(
    ([id, fixed]) =>
      ({
        ...fixed,
        id,
        briefing: "",
        problems: [],
        opening: [],
        ending: [],
      }) as unknown as Incident,
  );
  const says = validatePacks([{ author: "", incidents }]).map((f) => f.say);
  expect(says.filter((s) => /after|fixed/.test(s))).toEqual([]);
});

/** `ONLY=friday-deploy` plays one incident. */
const only = process.env["ONLY"];
const incidents = PACKS.flatMap((p) => p.incidents).filter((i) => !only || i.id === only);
const waits = (p: Problem): boolean => p.waitsFor !== undefined;

test.runIf(PACKS.some((p) => p.incidents.length > 0))("the texts and references are right", () => {
  const partial = PACKS.flatMap((p) => p.incidents).length < Object.keys(INCIDENTS).length;
  expect(validatePacks(PACKS, { partial })).toEqual([]);
});

for (const incident of incidents) {
  test(`${incident.number} ${incident.id} can be played to the end`, async () => {
    const report = await play({
      ...incident,
      problems: incident.problems.filter((p) => !waits(p)),
    });
    expect(report.findings).toEqual([]);
    // Ten problems, and for each alternative all the problems before it once more.
  }, 300_000);
  for (const p of incident.problems.filter(waits)) test.todo(`${p.id} waits for: ${p.waitsFor}`);
}
