import { expect, test } from "vite-plus/test";
import { runLine } from "../../evaluate";
import { PLACES, type TalkOption } from "../../format";
import { createStage } from "../../testing";
import { DARIO } from "./index";

const { props = [], errands = [], smalltalk = [] } = DARIO;
const flat = (options: readonly TalkOption[]): TalkOption[] =>
  options.flatMap((o) => [o, ...flat(o.then ?? [])]);

test("every place has things to find", () => {
  for (const place of PLACES)
    expect(props.filter((p) => p.place === place).length, place).toBeGreaterThanOrEqual(5);
  for (const p of props) expect(p.text ?? p.inspect, p.id).toBeTruthy();
});

test("errands lead to things and answers that exist", () => {
  for (const { id, steps } of errands)
    for (const step of steps) {
      if ("find" in step)
        expect(
          props.map((p) => p.id),
          id,
        ).toContain(step.find);
      if ("say" in step)
        expect(
          flat(step.talk.options).map((o) => o.id),
          id,
        ).toContain(step.say);
    }
});

test("no answer has the id of another", () => {
  const talks = [
    ...smalltalk,
    ...errands.flatMap((e) => e.steps.flatMap((s) => ("talk" in s ? [s.talk] : []))),
  ];
  const ids = talks.flatMap((t) => flat(t.options)).map((o) => o.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test("the player may run what errands ask for, on a good day", async () => {
  const stage = await createStage();
  stage.cluster.advance(60);
  const laptop = stage.terminal("laptop");
  for (const { steps } of errands)
    for (const step of steps)
      if ("type" in step)
        expect(await runLine(stage.cluster, laptop, step.type), step.type).toMatchObject({
          code: 0,
          err: "",
        });
});
