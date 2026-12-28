import { expect, test } from "vite-plus/test";
import { compilers, createFramePace, createPace, gate } from "./pace";

/** A GPU that is done when the test says so. */
function fake() {
  const waiting: (() => void)[] = [];
  let time = 0;
  return {
    queue: {
      onSubmittedWorkDone: () => new Promise<undefined>((go) => waiting.push(() => go(undefined))),
    },
    now: () => time,
    async after(ms: number, finish = 1) {
      time += ms;
      for (let i = 0; i < finish; i++) waiting.shift()?.();
      await new Promise((go) => setTimeout(go));
    },
  };
}

test("half the cores compile, at least two and at most six", () => {
  expect([1, 4, 8, 32].map(compilers)).toEqual([2, 2, 4, 6]);
});

test("a gate lets some in and the others in turn, a failed one, too", async () => {
  const enter = gate(2);
  const ends: (() => void)[] = [];
  const begun: number[] = [];
  const jobs = [0, 1, 2, 3].map((i) =>
    enter(() => {
      begun.push(i);
      return new Promise<void>((go, fail) => ends.push(i === 0 ? () => fail(new Error()) : go));
    }).catch(() => {}),
  );
  await Promise.resolve();
  expect(begun).toEqual([0, 1]);
  ends[0]!();
  await jobs[0];
  expect(begun).toEqual([0, 1, 2]);
  ends[1]!();
  ends[2]!();
  await jobs[2];
  expect(begun).toEqual([0, 1, 2, 3]);
});

test("work aside goes on piece by piece, and one can wait for all of it", async () => {
  const gpu = fake();
  const pace = createPace(gpu.queue);
  const log: string[] = [];
  const job = (name: string) => async () => {
    log.push(`${name}1`);
    await pace.turn();
    log.push(`${name}2`);
  };
  pace.aside(job("a"));
  pace.aside(job("b"));
  let over = false;
  void pace.count(pace.settled());
  expect(pace.work).toEqual({ asked: 1, done: 0 });
  void pace.settled().then(() => (over = true));
  await gpu.after(1, 0);
  expect(log).toEqual(["a1"]);
  await gpu.after(1);
  expect(log).toEqual(["a1", "a2", "b1"]);
  expect(over).toBe(false);
  await gpu.after(1);
  expect(over).toBe(true);
  expect(pace.work).toEqual({ asked: 1, done: 1 });
});

test("on hold no turn ends, and one can see how long a piece takes", async () => {
  const gpu = fake();
  const pace = createPace(gpu.queue, gpu.now);
  let over = false;
  void pace.turn().then(() => (over = true));
  await gpu.after(700, 0);
  expect(pace.late).toBe(700);
  pace.hold(true);
  await gpu.after(1);
  expect([over, pace.late]).toEqual([false, 0]);
  pace.hold(false);
  await gpu.after(0, 0);
  expect(over).toBe(true);
});

test("a slow GPU gets one frame at a time, in pieces, with little extra work", async () => {
  const gpu = fake();
  const pace = createFramePace(gpu.queue, false, gpu.now);
  expect([pace.busy, pace.pieces, pace.share]).toEqual([false, true, 1 / 32]);
  pace.submitted();
  expect(pace.busy).toBe(true);
  await gpu.after(300, 0);
  expect(pace.late).toBe(300);
  await gpu.after(100);
  expect([pace.busy, pace.pieces, pace.share, pace.took]).toEqual([false, true, 1 / 32, 400]);
});

test("a fast one gets three, whole, and soon all the extra work", async () => {
  const gpu = fake();
  const pace = createFramePace(gpu.queue, false, gpu.now);
  for (let i = 0; i < 5; i++) {
    pace.submitted();
    await gpu.after(8);
  }
  expect([pace.pieces, pace.share]).toEqual([false, 1]);
  pace.submitted();
  pace.submitted();
  expect(pace.busy).toBe(false);
  pace.submitted();
  expect(pace.busy).toBe(true);
  // Three that wait for each other took 10 each, not 10, 20 and 30.
  await gpu.after(10);
  await gpu.after(10);
  expect(pace.took).toBe(10);
});

test("a browser that never answers does not stop the picture, and a still knows no limits", async () => {
  const gpu = fake();
  const pace = createFramePace(gpu.queue, false, gpu.now);
  pace.submitted();
  await gpu.after(6000, 0);
  expect(pace.busy).toBe(false);
  const still = createFramePace(gpu.queue, true, gpu.now);
  still.submitted();
  expect([still.busy, still.pieces, still.share]).toEqual([false, false, 1]);
});
