import { FanSeat } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { thinned } from "./people";

test("a phone keeps fewer spectators, but everybody at work", () => {
  const seats = new Uint32Array(1000 * 4);
  for (let i = 0; i < 1000; i++) {
    seats[i * 4] = i;
    if (i % 10 === 0) seats[i * 4 + 3] = FanSeat.staff << 16;
  }
  const kept = thinned(seats, 600);
  expect(kept.length / 4).toBeGreaterThan(550);
  expect(kept.length / 4).toBeLessThan(650);
  let staff = 0;
  for (let i = 0; i < kept.length; i += 4) {
    if (kept[i + 3]) staff++;
    if (i) expect(kept[i]!).toBeGreaterThan(kept[i - 4]!);
  }
  expect(staff).toBe(100);
  expect(thinned(seats, 1000)).toBe(seats);
});
