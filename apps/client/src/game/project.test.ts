import { expect, test } from "vite-plus/test";
import { clearOfThumbs, createProjector } from "./project";

const camera = {
  position: new Float32Array([0, 0, 0]),
  target: new Float32Array([0, 0, -10]),
  fov: Math.PI / 2,
  near: 0.1,
  roll: 0,
};

const at = (x: number, y: number, z: number) => {
  const p = createProjector();
  p.view(camera, 800, 600);
  p.point(x, y, z, 40);
  return { x: p.x, y: p.y, off: p.off };
};

test("a point ahead lands in the middle", () => {
  expect(at(0, 0, -10)).toEqual({ x: 400, y: 300, off: false });
});

test("right is right and up is up", () => {
  const p = at(2, 2, -10);
  expect(p.x).toBeGreaterThan(400);
  expect(p.y).toBeLessThan(300);
});

test("off screen clamps to the edge", () => {
  expect(at(100, 0, -10)).toMatchObject({ x: 760, y: 300, off: true });
  expect(at(-100, 0, -10)).toMatchObject({ x: 40, y: 300, off: true });
});

test("behind the camera stays on its side", () => {
  expect(at(3, 0, 10)).toMatchObject({ x: 760, off: true });
  expect(at(0, 0, 10)).toMatchObject({ x: 400, y: 560, off: true });
});

test("marks keep above the thumbs at the sides", () => {
  expect(clearOfThumbs(830, 300, 874, 352)).toBe(158);
  expect(clearOfThumbs(44, 300, 874, 352)).toBe(158);
  expect(clearOfThumbs(437, 308, 874, 352)).toBe(308);
  expect(clearOfThumbs(830, 100, 874, 352)).toBe(100);
});
