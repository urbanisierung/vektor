import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { groundOf } from "./ground";
import { HOMES } from "./homes";
import { buildStands } from "./stands";

for (const club of CLUBS)
  for (const lean of [false, true])
    test(`${club.id}${lean ? ", lean" : ""}: sound, and within its budget`, () => {
      const pieces = buildStands(groundOf(club), HOMES[club.id]!, club, lean);
      let triangles = 0;
      for (const { vertices, indices, many } of pieces) {
        expect(vertices.every(Number.isFinite)).toBe(true);
        if (!many) triangles += indices.length / 3;
      }
      if (process.env["PRINT"])
        process.stderr.write(`${club.id} ${lean} ${triangles} ${pieces.length}\n`);
      // About half of it is in view at once.
      expect(triangles).toBeLessThan(lean ? 90_000 : 420_000);
      // Nothing stands on the pitch.
      for (const { vertices } of pieces.filter(({ many }) => !many))
        for (let i = 0; i < vertices.length; i += 8) {
          const [x, y, z] = vertices.subarray(i) as unknown as [number, number, number];
          if (Math.abs(x) < 56 && Math.abs(z) < 37) expect(y).toBeGreaterThan(15);
        }
    });
