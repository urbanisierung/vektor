import { expect, test } from "vite-plus/test";
import { createHistory } from "./transforms";

/** A history with stand-ins for the two GPU buffers. */
function rig() {
  const history = createHistory(2);
  const gpu = [new Float32Array(2), new Float32Array(2)] as const;
  let uploads = 0;
  return {
    write: (v: number) => history.write(new Float32Array([v, v])),
    frame: () =>
      history.flush((which, data) => {
        gpu[which].set(data);
        uploads++;
      }),
    seen: () => [gpu[0][0], gpu[1][0]],
    uploads: () => uploads,
  };
}

test("the first write has no motion", () => {
  const r = rig();
  r.write(1);
  r.frame();
  expect(r.seen()).toEqual([1, 1]);
  r.frame();
  expect(r.uploads()).toBe(2);
});

test("previous is what was drawn last frame, however many writes came between", () => {
  const r = rig();
  r.write(1);
  r.frame();
  r.write(2);
  r.write(3);
  r.frame();
  expect(r.seen()).toEqual([3, 1]);
  r.write(4);
  r.frame();
  expect(r.seen()).toEqual([4, 3]);
});

test("previous catches up one frame after the last write, then nothing is uploaded", () => {
  const r = rig();
  r.write(1);
  r.frame();
  r.write(2);
  r.frame();
  r.frame();
  expect(r.seen()).toEqual([2, 2]);
  const uploads = r.uploads();
  r.frame();
  expect(r.uploads()).toBe(uploads);
});

test("nothing is uploaded before the first write", () => {
  const r = rig();
  r.frame();
  expect(r.uploads()).toBe(0);
});

test("a transforms buffer is static until it is written a second time", () => {
  const history = createHistory(2);
  expect(history.isStatic()).toBe(true);
  history.write(new Float32Array(2));
  history.flush(() => {});
  expect(history.isStatic()).toBe(true);
  history.write(new Float32Array(2));
  expect(history.isStatic()).toBe(false);
});
