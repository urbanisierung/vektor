import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { WING } from "./wing";

test("the blade lies clear of what stands on the roof, few triangles, one bay wide", () => {
  for (const { build } of WING["pits-wing"]!.levels) {
    const kit = new Kit();
    build(kit);
    expect(kit.triangles).toBeLessThan(150);
    for (const { vertices, stuff } of kit.pieces())
      for (let i = 0; i < vertices.length; i += 8) {
        const [x, y] = [vertices[i]!, vertices[i + 1]!];
        expect(Math.abs(x)).toBeLessThanOrEqual(9.001);
        if (stuff.surface === "sheet") {
          expect(y).toBeGreaterThan(13.4);
          expect(vertices[i + 4]!).toBeGreaterThan(0.8);
        }
      }
  }
});
