import { expect, test } from "vite-plus/test";
import { B } from "./blocks";
import { CELLS, cellOf, COLUMNS, columnOf, disc, HIGH, ring, WIDE } from "./grid";
import { Water } from "./water";

/** Level ground at layer 10 in the middle, deep around it. */
function flat(): { blocks: Uint8Array; water: Water } {
  const blocks = new Uint8Array(CELLS);
  for (let c = 0; c < COLUMNS; c++) {
    const q = c % WIDE;
    const r = Math.floor(c / WIDE);
    const high = q > 20 && q < WIDE - 20 && r > 20 && r < 160 ? 10 : 2;
    blocks.fill(B.palestone, cellOf(c, 0), cellOf(c, high));
  }
  const water = new Water(blocks);
  water.settle(8);
  return { blocks, water };
}
const middle = columnOf(80, 90);
const rest = (water: Water, steps = 6000): void => {
  for (let i = 0; i < steps && !water.calm; i++) water.step();
};
const rise = (water: Water, to: number): void => {
  const by = Math.sign(to - water.level) * 0.05;
  while (Math.abs(to - water.level) > 0.06) {
    water.move(water.level + by);
    for (let i = 0; i < 20; i++) water.step();
  }
  water.move(to);
  rest(water);
};
const put = (blocks: Uint8Array, water: Water, cell: number, b: number): void => {
  blocks[cell] = b;
  water.edited(cell);
};

test("the tide floods what is open and spares what is diked", () => {
  const { blocks, water } = flat();
  for (const c of ring(middle, 3)) for (let y = 10; y < 13; y++) blocks[cellOf(c, y)] = B.dike;
  expect(water.at(cellOf(0, 7))).toBe(1);
  rise(water, 11.5);
  expect(water.at(cellOf(middle + 6, 10))).toBe(1);
  expect(water.at(cellOf(middle + 6, 11))).toBeCloseTo(0.5);
  for (const c of disc(middle, 2)) expect(water.isWet(cellOf(c, 10))).toBe(false);
  // One dike less, and it is all under water.
  put(blocks, water, cellOf(ring(middle, 3)[4]!, 10), B.air);
  rest(water);
  for (const c of disc(middle, 2)) expect(water.at(cellOf(c, 10))).toBe(1);
  // The ebb takes it away again through the same hole.
  rise(water, 8);
  for (const c of disc(middle, 2)) expect(water.isWet(cellOf(c, 10))).toBe(false);
}, 60_000);
test("a room dug below the sea stays dry until its wall is opened, and then keeps a pool", () => {
  const { blocks, water } = flat();
  for (const c of disc(middle, 2)) for (let y = 5; y < 10; y++) put(blocks, water, cellOf(c, y), B.air); // prettier-ignore
  rest(water);
  expect(water.isWet(cellOf(middle, 5))).toBe(false);
  rise(water, 10.8);
  expect(water.at(cellOf(middle, 5))).toBe(1);
  expect(water.surface(middle, 5)).toBeCloseTo(10.8);
  rise(water, 7);
  // The sea is lower now, the pit is full to its rim.
  expect(water.sea[cellOf(middle, 5)]).toBe(0);
  expect(water.surface(middle, 5)).toBeCloseTo(10, 0);
  // A pump at the rim empties it.
  put(blocks, water, cellOf(ring(middle, 3)[0]!, 6), B.pump);
  let got = 0;
  for (let i = 0; i < 4000; i++) {
    got += water.lift(cellOf(ring(middle, 3)[0]!, 6), 5);
    water.step();
  }
  expect(got).toBeGreaterThan(19 * 3 * 100);
  expect(water.isWet(cellOf(middle, 6))).toBe(false);
}, 60_000);
test("walls put into the sea cut a pool off, and a pool runs out where it is opened", () => {
  const { blocks, water } = flat();
  rise(water, 11.6);
  for (const c of ring(middle, 2)) for (let y = 10; y < 13; y++) put(blocks, water, cellOf(c, y), B.dike); // prettier-ignore
  expect(water.sea[cellOf(middle, 10)]).toBe(0);
  expect(water.pool[cellOf(middle, 10)]).toBe(100);
  rise(water, 8);
  expect(water.at(cellOf(middle, 10))).toBe(1);
  put(blocks, water, cellOf(ring(middle, 2)[0]!, 10), B.air);
  rest(water, 20000);
  expect(water.at(cellOf(middle, 10))).toBeLessThan(0.05);
}, 60_000);
test("what is worked out step by step is what one finds by looking at it anew", () => {
  const { blocks, water } = flat();
  let h = 5;
  const next = (n: number): number => (h = (Math.imul(h, 1103515245) + 12345) >>> 0) % n;
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < 300; i++) {
      const cell = cellOf(columnOf(70 + next(20), 80 + next(20)), 7 + next(6));
      put(blocks, water, cell, next(3) ? B.air : B.dike);
    }
    rise(water, 8 + next(50) / 10);
    const sea = water.sea.slice();
    const again = new Water(blocks);
    again.settle(water.level);
    let wrong = 0;
    for (let i = 0; i < CELLS; i++) if (sea[i] !== again.sea[i]) wrong++;
    expect(wrong, `round ${round}`).toBe(0);
  }
  expect(HIGH).toBe(56);
}, 60_000);
