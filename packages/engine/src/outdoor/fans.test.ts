import { expect, test } from "vite-plus/test";
import { FAN_SEAT_WORDS, FAN_TYPES, FanSeat } from "../api";
import { planLists } from "./fans";

/** Seats with these flags; the last word holds them from bit 16, the colour of the card from bit 24. */
const seats = (...kinds: [flags: number, card?: number][]): Uint32Array => {
  const words = new Uint32Array(kinds.length * FAN_SEAT_WORDS);
  kinds.forEach(([flags, card = 0], i) => {
    words[(i + 1) * FAN_SEAT_WORDS - 1] = (flags << 16) | (card << 24);
  });
  return words;
};
const room = (ranges: Uint32Array, list: number): number => ranges[list * 2 + 1]!;

test("lists lie one after another and have room for everybody they may get", () => {
  const taken = seats([0], [0, 2], [FanSeat.flag], [FanSeat.staff], [FanSeat.empty, 3]);
  const { ranges, instances } = planLists(taken, { nears: 2, middles: 3 } as never);
  let first = 0;
  for (let i = 0; i < ranges.length; i += 2) {
    expect(ranges[i]).toBeGreaterThanOrEqual(first);
    // 32 bytes each, and a binding starts at a multiple of 256.
    expect(ranges[i]! % 8).toBe(0);
    first = ranges[i]! + ranges[i + 1]!;
  }
  expect(instances).toBeGreaterThanOrEqual(first);
  expect(room(ranges, 0)).toBe(2);
  // Those who work beside the pitch always have a body.
  expect(room(ranges, FAN_TYPES)).toBe(3 + 1);
  const [pictures, specks, cards, flags] = [0, 1, 2, 3].map((i) => room(ranges, 2 * FAN_TYPES + i));
  expect([pictures, specks, cards, flags]).toEqual([4, 4, 1, 1]);
});

test("an empty stadium still has buffers", () => {
  const { ranges } = planLists(seats([FanSeat.empty]), { nears: 9, middles: 9 } as never);
  for (let i = 1; i < ranges.length; i += 2) expect(ranges[i]).toBe(1);
});
