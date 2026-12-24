import { readFileSync } from "node:fs";
import { Kit, loadCity } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { TALES } from "./index";

const city = await loadCity(
  readFileSync(new URL("../../../../packages/wayleave-wasm/dist/sim.wasm", import.meta.url)),
);

for (const [number, tale] of Object.entries(TALES)) {
  test(`${tale.title} has a text for everything that can happen`, () => {
    const kit = city.kit(Number(number)).words.slice();
    expect(tale.steps.length).toBe(kit[Kit.steps]);
    expect(tale.goals.length).toBe(kit[Kit.goals]);
    expect(tale.places.length).toBe(kit[Kit.places]);
    expect(tale.endings.length).toBe(4 + kit[Kit.lost]!);
    const questions = Array.from(kit.slice(Kit.answers, Kit.answers + kit[Kit.questions]!));
    expect(tale.questions.map((q) => q.answers.length)).toEqual(questions);
    const quiet = Array.from(kit.slice(Kit.answers + questions.length));
    expect(tale.events.map((lines) => Number(lines.length === 0))).toEqual(quiet);
  });
  test(`${tale.title} is said by people who are introduced, and short enough to be read`, () => {
    const lines = [
      ...tale.opening,
      ...tale.steps.map((s) => s.wish),
      ...tale.events.flat(),
      ...tale.questions.flatMap((q) => [q.asks, ...q.answers.map((a) => a.after)]),
      ...tale.endings.flatMap((e) => e.lines),
    ];
    for (const [who, text] of lines) {
      expect(who === "" || who in tale.voices, who).toBe(true);
      expect(text.length, text).toBeLessThan(200);
    }
    for (const who of Object.keys(tale.voices))
      expect(
        lines.some((l) => l[0] === who),
        who,
      ).toBe(true);
  });
}
