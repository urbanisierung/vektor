import { EVENT_STRIDE, Ev, EventKind, Phase } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { createHaptics } from "./haptics";

const events = (car: number, kind: number) => {
  const out = new Float32Array(EVENT_STRIDE);
  out[Ev.car] = car;
  out[Ev.kind] = kind;
  return out;
};

test("shakes for an own crash, being marked and the end of a match, once each", () => {
  const felt: unknown[] = [];
  const haptics = createHaptics((p) => felt.push(p));
  const frame = (count: number, car: number, kind: number, phase: number, marked: number) =>
    haptics.update(0.1, events(car, kind), count, 1, phase, marked);

  frame(1, 0, EventKind.crash, Phase.playing, 0); // someone else's
  frame(1, 1, EventKind.scrape, Phase.playing, 0);
  expect(felt).toHaveLength(0);
  frame(1, 1, EventKind.crash, Phase.playing, 0);
  frame(1, 1, EventKind.crash, Phase.playing, 0); // too soon after
  expect(felt).toHaveLength(1);
  frame(0, 0, 0, Phase.playing, 0b10);
  frame(0, 0, 0, Phase.playing, 0b10);
  expect(felt).toHaveLength(2);
  frame(0, 0, 0, Phase.results, 0b10);
  frame(0, 0, 0, Phase.results, 0b10);
  expect(felt).toHaveLength(3);
});
