import { expect, test } from "vite-plus/test";
import { Kit, type Piece } from "../kit";
import { CITIES } from "./index";

const made = (club: string, lean: boolean): { pieces: Piece[]; ms: number; triangles: number } => {
  const started = performance.now();
  const kit = new Kit(lean, { castsShadow: false });
  CITIES[club]!.build(kit);
  const pieces = kit.pieces();
  return { pieces, ms: performance.now() - started, triangles: kit.triangles };
};

test("lanterns has a city", () => expect(Object.keys(CITIES)).toContain("lanterns"));
test("Rome, Vienna and Athens have cities", () =>
  expect(Object.keys(CITIES)).toEqual(expect.arrayContaining(["pigna", "prater", "glafka"])));

for (const club of Object.keys(CITIES))
  test(`${club}: budgets, bounds and the same twice`, () => {
    for (const lean of [false, true]) {
      const { pieces, ms, triangles } = made(club, lean);
      const stuffs = new Set(pieces.map((p) => JSON.stringify(p.stuff))).size;
      if (process.env["PRINT"])
        console.log(club, lean ? "lean" : "full", triangles, stuffs, Math.round(ms));
      expect(triangles).toBeGreaterThan(5000);
      expect(triangles).toBeLessThanOrEqual(lean ? 14_000 : 90_000);
      expect(stuffs).toBeLessThanOrEqual(40);
      let bad = 0;
      let inside = 0;
      let far = 0;
      for (const { vertices: v } of pieces)
        for (let i = 0; i < v.length; i += 8) {
          const [x, y, z] = [v[i]!, v[i + 1]!, v[i + 2]!];
          for (let k = 0; k < 8; k++) if (!Number.isFinite(v[i + k]!)) bad++;
          if (y > 0 && Math.hypot(x, z) < 118) inside++;
          far = Math.max(far, Math.abs(x), Math.abs(y), Math.abs(z));
        }
      expect({ bad, inside }).toEqual({ bad: 0, inside: 0 });
      expect(far).toBeLessThanOrEqual(3000);
      const second = made(club, lean);
      // Catches a runaway only: a busy machine takes several times the usual 200 ms.
      expect(Math.min(ms, second.ms)).toBeLessThan(5000);
      const again = second.pieces;
      expect(again.map((p) => p.vertices)).toEqual(pieces.map((p) => p.vertices));
    }
  });

test("the cities of belvedere, verbena, tramuntana and isar exist", () =>
  expect(Object.keys(CITIES)).toEqual(
    expect.arrayContaining(["belvedere", "verbena", "tramuntana", "isar"]),
  ));
