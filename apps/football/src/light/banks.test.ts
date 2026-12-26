import { describe, expect, it } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { groundOf } from "../stadium/ground";
import { floodsOf } from "./banks";

describe("floodlights of the grounds", () => {
  for (const club of CLUBS) {
    it(`light ${club.stadium.name} from up to four places over the pitch's edge`, () => {
      const { lamps } = floodsOf(groundOf(club), true);
      expect(lamps.length).toBeGreaterThan(1);
      expect(lamps.length).toBeLessThanOrEqual(4);
      for (let c = 0; c < 3; c++)
        expect(lamps.reduce((sum, lamp) => sum + lamp.color[c]!, 0)).toBeCloseTo(
          [3.3, 3.45, 3.6][c]!,
          5,
        );
      for (const { position, axis, halfLength } of lamps) {
        expect(position[1]).toBeGreaterThan(12);
        expect(Math.hypot(position[0], position[2])).toBeGreaterThan(38);
        expect(Math.hypot(axis[0], axis[2])).toBeCloseTo(1, 5);
        expect(halfLength).toBeGreaterThan(2);
        expect(halfLength).toBeLessThan(60);
      }
    });
  }
  it("are dark by day", () => {
    expect(floodsOf(groundOf(CLUBS[0]!), false).lamps).toEqual([]);
  });
});
