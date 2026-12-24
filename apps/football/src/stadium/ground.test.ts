import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { locate, oval, rounded, spot } from "./front";
import { groundOf, seatsOf } from "./ground";

test("a place on a front is found again", () => {
  for (const front of [oval(71, 50, 3.6), rounded(61, 43, 10)])
    for (const [s, d] of [
      [3, 0],
      [150, 20],
      [200, 45],
      [front.length - 1, 9],
    ] as const) {
      const p = spot(front, s, d, { x: 0, z: 0, nx: 0, nz: 0 });
      const found = locate(front, p.x, p.z);
      expect(found.s).toBeCloseTo(s, 1);
      expect(found.d).toBeCloseTo(d, 1);
    }
});

for (const club of CLUBS)
  test(`${club.id}: seats, sight and air`, () => {
    const ground = groundOf(club);
    const { count, place, row, tier } = seatsOf(ground);
    const { seats } = club.stadium;
    if (process.env["PRINT"])
      console.log(
        club.id,
        ground.kind,
        seats,
        count,
        ground.gantry,
        ground.top,
        ground.radius,
        ground.free,
        ground.banks.length,
      );
    expect(count).toBeGreaterThan(seats * 0.9);
    expect(count).toBeLessThan(seats * 1.12);
    for (let i = 0; i < count; i += 7) {
      const [x, y, z, yaw] = place.subarray(i * 4) as unknown as [number, number, number, number];
      // Outside the run-off, turned towards the pitch.
      expect(Math.abs(x) > 56 || Math.abs(z) > 38).toBe(true);
      expect(-Math.sin(yaw) * -x + -Math.cos(yaw) * -z).toBeGreaterThan(0);
      // Nobody sits higher than the roof over them lets them stand up.
      const roof = ground.roofAt(x, z);
      if (roof !== null) expect(roof - y).toBeGreaterThan(2.6);
      if (row[i] === 0 && tier[i] === 0) expect(y).toBeLessThan(1.5);
    }
    // The camera over the main stand is above every head before it and under the roof.
    const [, high, back] = ground.gantry;
    const roof = ground.roofAt(0, back);
    if (roof !== null) expect(roof).toBeGreaterThan(high + 1.5);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = place.subarray(i * 4) as unknown as [number, number, number];
      if (Math.abs(x) > 40 || z < 0 || z > back) continue;
      const line = (high * (z - 34)) / (back - 34);
      expect(y + 1.9).toBeLessThan(line + 0.4);
    }
  });
