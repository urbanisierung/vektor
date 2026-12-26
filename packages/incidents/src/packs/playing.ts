/** For the tests: one test file per incident, so that they run side by side. */
import { expect, test } from "vite-plus/test";
import type { Pack, Problem } from "../format";
import { play } from "../testing";
import { playTwice } from "./repeating";

/** `ONLY=friday-deploy` plays one incident. */
const only = process.env["ONLY"];
const waits = (p: Problem): boolean => p.waitsFor !== undefined;

export function playPack({ author, incidents }: Pack): void {
  const wanted = incidents.filter((i) => !only || i.id === only);
  if (wanted.length === 0) test.skip(`nothing to play by ${author}`, () => {});
  for (const incident of wanted) {
    const problems = incident.problems.filter((p) => !waits(p));
    test(`${incident.number} ${incident.id} can be played to the end`, async () => {
      expect((await play({ ...incident, problems })).findings).toEqual([]);
    }, 600_000);
    test(
      `${incident.id} played twice is twice the same`,
      () => playTwice({ ...incident, problems }),
      600_000,
    );
    for (const p of incident.problems.filter(waits)) test.todo(`${p.id} waits for: ${p.waitsFor}`);
  }
}
