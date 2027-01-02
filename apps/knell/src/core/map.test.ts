import { writeFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { CELL, createGround, DEEP, Field, MIN_X, MIN_Z, netOf, WIDE } from "./ground";
import { ARENAS, BOARDS, CRADLES, DOORS, LIFTS, MOULDS, NAMES, POSTS, VISITS } from "./map";

const ground = createGround();
/** Who can be reached from the stair with these doors shut. */
const from = (shut: readonly string[]) => {
  const field = new Field(ground, 0.42);
  field.aim(0, 2.5, (d) => shut.includes(DOORS[d]!.id));
  return (x: number, z: number): boolean =>
    [0, 1, -1].some((i) =>
      [0, 1, -1].some((k) => field.steps[netOf(x + i * 0.75, z + k * 0.75)] !== 65_535),
    );
};
const NOTES = ["sluice", "garth", "great", "crown"];
const LATCHES = ["back", "ropewalk", "lodge", "hollow", "shell"];

test("a picture of the map", () => {
  const out = process.env["MAP"];
  if (!out) return;
  const data = Buffer.alloc(WIDE * DEEP * 3);
  for (let i = 0; i < WIDE * DEEP; i++) {
    const [x, z] = [MIN_X + ((i % WIDE) + 0.5) * CELL, MIN_Z + (Math.floor(i / WIDE) + 0.5) * CELL];
    const n = ground.regions[i]!;
    const c =
      n === 255
        ? [0, 0, 0]
        : [60 + ((n * 67) % 160), 60 + ((n * 131) % 160), 60 + ((n * 29) % 160)];
    data.set(ground.clear(x, z) < 0.3 && n !== 255 ? [255, 255, 255] : c, i * 3);
  }
  for (const [list, c] of [
    [POSTS, [255, 0, 0]],
    [CRADLES, [255, 200, 0]],
    [MOULDS, [0, 255, 0]],
    [NAMES, [0, 255, 255]],
  ] as const)
    for (const p of list)
      for (let k = -2; k < 3; k++)
        for (let i = -2; i < 3; i++)
          data.set(
            c,
            ((Math.floor((p.z - MIN_Z) / CELL) + k) * WIDE + Math.floor((p.x - MIN_X) / CELL) + i) *
              3,
          );
  writeFileSync(out, Buffer.concat([Buffer.from(`P6\n${WIDE} ${DEEP}\n255\n`), data]));
});
test(
  "everything stands on free floor and can be reached once all is open",
  { timeout: 60_000 },
  () => {
    const can = from([]);
    for (const p of [...POSTS, ...VISITS])
      if (!("kind" in p && (p.kind === "cantor" || p.kind === "merrow"))) {
        const name = JSON.stringify(p).slice(0, 60);
        expect(ground.clear(p.x, p.z), name).toBeGreaterThan(0.3);
        expect(can(p.x, p.z), name).toBe(true);
      }
    for (const p of [...CRADLES, ...MOULDS, ...NAMES, ...BOARDS]) {
      expect(ground.regionAt(p.x, p.z), p.id).not.toBeNull();
      expect(can(p.x, p.z), p.id).toBe(true);
    }
    for (const l of LIFTS) for (const [x, z] of l.levers) expect(can(x, z), l.id).toBe(true);
    for (const a of ARENAS) expect(ground.clear(a.x, a.z), a.boss).toBeGreaterThan(2);
  },
);
test("no way leads past the bells", { timeout: 60_000 }, () => {
  const first = from([...NOTES, ...LATCHES, "yard-veil"]);
  const [osmund, merrow, prime, cantor, ashlar] = ARENAS as unknown as typeof ARENAS & {
    0: (typeof ARENAS)[number];
  };
  expect(first(osmund!.x, osmund!.z)).toBe(false);
  expect(first(1.8, -13)).toBe(true);
  // Lifts wait on the far side: from above they cannot be used.
  const second = from([...NOTES, "back", "ropewalk", "lodge", "hollow"]);
  expect(second(osmund!.x, osmund!.z)).toBe(true);
  for (const a of [merrow!, prime!, cantor!, ashlar!]) expect(second(a.x, a.z), a.boss).toBe(false);
  // The undercroft leads to the nave, so its lift must not be there for those who come from below.
  const third = from(["great", "crown", "hollow", "shell", "west-low"]);
  for (const a of [merrow!, prime!]) expect(third(a.x, a.z), a.boss).toBe(true);
  for (const a of [cantor!, ashlar!]) expect(third(a.x, a.z), a.boss).toBe(false);
  expect(from(["crown"])(ashlar!.x, ashlar!.z)).toBe(false);
});
