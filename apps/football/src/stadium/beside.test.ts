import type { MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { buildBeside } from "./beside";
import { boardMeshes, boardState, CHANGES, CYCLE, MOVE } from "./boards";
import { BRANDS } from "./brands";
import { groundOf, type V3 } from "./ground";
import { minutes, screenMeshes, screenMode } from "./screens";

const triangles = (meshes: readonly MeshData[]): number =>
  meshes.reduce((sum, m) => sum + m.indices.length / 3, 0);

/** Finite, not on the pitch or its margin, and not before the main camera wherever it slides. */
function check(meshes: readonly MeshData[], [, gy, gz]: V3): string[] {
  const bad = new Set<string>();
  for (const { vertices, indices } of meshes)
    for (const i of indices) {
      const [x, y, z] = vertices.subarray(i * 8, i * 8 + 3) as unknown as [number, number, number];
      const where = `${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`;
      if (!vertices.subarray(i * 8, i * 8 + 8).every(Number.isFinite)) bad.add(`nan ${where}`);
      if (Math.abs(x) < 55 && Math.abs(z) < 36.5) bad.add(`pitch ${where}`);
      // Under the line from the lens to the near touchline, and nothing close before the lens.
      if (Math.abs(x) <= 52 && z > 36.5 && z < gz + 0.2) {
        if (y > (gy * (z - 34)) / (gz - 34)) bad.add(`sight ${where}`);
        if (z > gz - 12 && y > gy - 3) bad.add(`lens ${where}`);
      }
    }
  return [...bad].slice(0, 5);
}

test("twelve brands of their own", () => {
  expect(BRANDS).toHaveLength(12);
  expect(new Set(BRANDS.map((b) => b.name.toLowerCase())).size).toBe(12);
  for (const b of BRANDS) expect(b.claim.length).toBeGreaterThan(3);
});

test("a brand stands at least five seconds, then the next one comes", () => {
  const state = { now: 0, next: 0, progress: 0, change: CHANGES[0] as (typeof CHANGES)[number] };
  expect(CYCLE).toBe(8);
  expect(CYCLE - MOVE).toBeGreaterThanOrEqual(5);
  expect(boardState(0, false, state)).toMatchObject({ now: 0, next: 1, progress: 0 });
  expect(boardState(CYCLE - MOVE - 0.01, false, state).progress).toBe(0);
  expect(boardState(CYCLE - MOVE / 2, false, state).progress).toBeCloseTo(0.5);
  expect(boardState(CYCLE, false, state)).toMatchObject({ now: 1, progress: 0 });
  expect(boardState(CYCLE * 12, false, state).now).toBe(0);
  const kinds = [0, 1, 2].map((n) => boardState(n * CYCLE, false, state).change);
  expect(new Set(kinds).size).toBe(3);
  expect(boardState(CYCLE, true, state).change).toBe("fade");
});

test("the screens show the goal, then its picture, and now and then a sponsor", () => {
  expect(screenMode(true, 0.5, 34)).toBe("goal");
  expect(screenMode(true, 3, 34)).toBe("replay");
  expect(screenMode(false, 0, 10)).toBe("match");
  expect(screenMode(false, 0, 35)).toBe("sponsor");
  expect(minutes(65.9)).toBe("01:05");
  expect(minutes(5400)).toBe("90:00");
});

for (const club of CLUBS)
  test(`${club.id}: beside the pitch`, () => {
    const ground = groundOf(club);
    const boards = boardMeshes();
    const screens = screenMeshes(ground);
    const beside = buildBeside(ground, club, false);
    const lean = buildBeside(ground, club, true);
    const all = [...boards.pieces, boards.face, ...screens.pieces, screens.face, ...beside];
    if (process.env["PRINT"])
      console.log(
        club.id,
        triangles([...boards.pieces, boards.face]),
        triangles([...screens.pieces, screens.face]),
        triangles(beside),
        triangles(lean),
      );
    expect(triangles([...boards.pieces, boards.face])).toBeLessThanOrEqual(6000);
    expect(triangles([boards.face])).toBeLessThanOrEqual(4096);
    expect(triangles([...screens.pieces, screens.face])).toBeLessThanOrEqual(4000);
    expect(triangles(beside)).toBeLessThanOrEqual(45_000);
    expect(triangles(lean)).toBeLessThanOrEqual(9000);
    expect(check(all, ground.gantry)).toEqual([]);
    expect(check(lean, ground.gantry)).toEqual([]);
  });
