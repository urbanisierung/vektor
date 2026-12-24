import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { buildFacade } from "./facade";
import { locate } from "./front";
import { crown, groundOf } from "./ground";
import { HOMES } from "./homes";
import { Kit } from "./kit";

for (const club of CLUBS)
  for (const lean of [false, true])
    test(`${club.id}${lean ? ", lean" : ""}: an outside within its budget, clear of city and water`, () => {
      const ground = groundOf(club);
      const kit = new Kit(lean);
      buildFacade(kit, ground, HOMES[club.id]!);
      if (process.env["PRINT"]) process.stderr.write(`${club.id} ${lean} ${kit.triangles}\n`);
      expect(kit.triangles).toBeLessThanOrEqual(lean ? 12_000 : 90_000);
      expect(kit.triangles).toBeGreaterThan(lean ? 3000 : 25_000);
      for (const { vertices } of kit.pieces()) {
        expect(vertices.every(Number.isFinite)).toBe(true);
        for (let i = 0; i < vertices.length; i += 8) {
          const [x, z] = [vertices[i]!, vertices[i + 2]!];
          // Past the city's edge there is only what hugs a stand that itself reaches that far.
          if (
            Math.hypot(x, z) > 138 &&
            process.env["PRINT"] &&
            !ground.stands.some((s) => locate(s.front, x, z).d < crown(s).d + 6)
          )
            process.stderr.write(
              `out ${club.id} ${x.toFixed(1)} ${vertices[i + 1]!.toFixed(1)} ${z.toFixed(1)} ${ground.stands.map((s) => (locate(s.front, x, z).d - crown(s).d).toFixed(1)).join()}\n`,
            );
          if (Math.hypot(x, z) > 138)
            expect(
              ground.stands.some((stand) => locate(stand.front, x, z).d < crown(stand).d + 6),
            ).toBe(true);
          if (ground.kind === "harbour") expect(x).toBeLessThan(98);
        }
      }
    });
