import { expect, test } from "vite-plus/test";
import { speedOf, Stopped, within } from "./speed";

const go = new AbortController().signal;
const pause = async (): Promise<void> => {};

/** A card that does `rate` groups a millisecond; notes how long each burst took. */
function card(rate: number, noise: (i: number) => number = () => 1) {
  const took: number[] = [];
  return {
    took,
    burst: async (rows: number): Promise<number> => {
      const ms = ((rows * 128) / rate) * noise(took.length);
      took.push(ms);
      return ms;
    },
  };
}

test("finds the speed of slow and fast cards", async () => {
  for (const rate of [100, 2000, 1e6]) {
    const { burst } = card(rate);
    expect(await speedOf(burst, () => {}, go, pause)).toBeCloseTo(rate, 3);
  }
});

test("no burst is long, on whatever card", async () => {
  for (const rate of [20, 100, 2000, 1e6, 1e9]) {
    const { burst, took } = card(rate);
    await speedOf(burst, () => {}, go, pause);
    expect(Math.max(...took)).toBeLessThan(10);
  }
});

test("a busy moment does not make a card slow", async () => {
  const { burst } = card(2000, (i) => (i % 3 ? 2.5 : 1));
  expect(await speedOf(burst, () => {}, go, pause)).toBeCloseTo(2000, 3);
});

test("progress only grows and ends at 1", async () => {
  const parts: number[] = [];
  await speedOf(card(2000).burst, (p) => parts.push(p), go, pause);
  expect(parts).toEqual(parts.toSorted((a, b) => a - b));
  expect(parts.at(-1)).toBe(1);
});

test("a stop ends it at once, also while the card is silent", async () => {
  const stop = new AbortController();
  const run = speedOf(
    () => new Promise(() => {}),
    () => {},
    stop.signal,
    pause,
  );
  stop.abort();
  await expect(run).rejects.toBeInstanceOf(Stopped);
});

test("a card that never answers is an error", async () => {
  await expect(within(new Promise(() => {}), go, 5)).rejects.toThrow("no answer");
});
