import { FanSeat } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { thin } from "./people";

const staff = (all: Uint32Array) => all.filter((v, i) => i % 4 === 3 && v !== 0).length;

test("a phone gets fewer spectators, but every marshal and mechanic", () => {
  const seats = Uint32Array.from({ length: 4000 }, (_, i) =>
    i % 4 === 3 ? ((i >> 2) % 10 ? 0 : FanSeat.staff) << 16 : i,
  );
  const some = thin(seats, 0.6);
  expect(staff(some)).toBe(100);
  expect(some.length % 4).toBe(0);
  expect((some.length / 4 - 100) / 900).toBeCloseTo(0.6, 1);
  // Each is still the one they were.
  for (let i = 0; i < some.length; i += 4)
    expect([some[i + 1]! - some[i]!, some[i + 2]! - some[i]!]).toEqual([1, 2]);
});
