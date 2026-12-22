import { describe, expect, it } from "vite-plus/test";
import { halfSize, mipCount } from "./sizes";

describe("screen sizes", () => {
  it("rounds half resolution up", () => {
    expect(halfSize(2560, 1440)).toEqual([1280, 720]);
    expect(halfSize(961, 1)).toEqual([481, 1]);
  });

  it("builds at most seven mips, fewer for tiny textures", () => {
    expect(mipCount(1280, 720)).toBe(7);
    expect(mipCount(40, 5)).toBe(6);
    expect(mipCount(1, 1)).toBe(1);
  });
});
