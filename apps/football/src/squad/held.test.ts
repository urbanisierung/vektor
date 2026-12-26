import { bone } from "@vektor/people";
import { expect, test } from "vite-plus/test";
import { boneRest, OFFICIAL } from "./body/person";
import { palmOf } from "./held";

test("things sit in the right palm, whatever the size", () => {
  const rest = boneRest(OFFICIAL, 1);
  const palm = palmOf(rest);
  const wrist = rest.subarray(bone("handR") * 3, bone("handR") * 3 + 3);
  expect(Math.hypot(...palm.map((x, i) => x - wrist[i]!))).toBeLessThan(0.08);
  expect(palm[0]).toBeGreaterThan(0.2);
  expect(palm[1]).toBeLessThan(wrist[1]!);
  const tall = palmOf(rest.map((v) => v * 1.1));
  expect(tall[1]).toBeCloseTo(palm[1] * 1.1, 2);
});
