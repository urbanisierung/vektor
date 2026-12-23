import { expect, test } from "vite-plus/test";
import { INCIDENTS, type Incident } from "../format";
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

test.runIf(PACKS.some((p) => p.incidents.length > 0))("the texts and references are right", () => {
  const partial = PACKS.flatMap((p) => p.incidents).length < Object.keys(INCIDENTS).length;
  expect(validatePacks(PACKS, { partial })).toEqual([]);
});
