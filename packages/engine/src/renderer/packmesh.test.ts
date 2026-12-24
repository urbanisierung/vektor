import { describe, expect, it } from "vite-plus/test";
import { PACK_HEADER, packIndices, packVertices, PACKED_WORDS } from "./packmesh";

const signed = (v: number): number => Math.max(((v << 16) >> 16) / 32767, -1);

/** What `pull` in vertex.wgsl does. */
function unpack(words: Uint32Array<ArrayBuffer>, i: number): number[] {
  const f = new Float32Array(words.buffer);
  const w = PACK_HEADER + i * PACKED_WORDS;
  const [step, uv] = [2 ** -(words[3]! & 255), 2 ** -((words[3]! >> 8) & 255)];
  const low = (k: number) => words[w + k]! & 0xffff;
  const high = (k: number) => words[w + k]! >>> 16;
  let [x, y] = [signed(low(2)), signed(high(2))];
  const z = 1 - Math.abs(x) - Math.abs(y);
  const t = Math.max(-z, 0);
  x += x >= 0 ? -t : t;
  y += y >= 0 ? -t : t;
  const l = Math.hypot(x, y, z);
  return [
    f[0]! + low(0) * step,
    f[1]! + high(0) * step,
    f[2]! + low(1) * step,
    x / l,
    y / l,
    z / l,
    f[4]! + (low(3) + ((words[w + 1]! >>> 16) & 255) * 65536) * uv,
    f[5]! + (high(3) + (words[w + 1]! >>> 24) * 65536) * uv,
  ];
}

describe("packed vertices", () => {
  it("come back within a millimetre, a fiftieth of a degree and a fraction of a texel", () => {
    const vertices = new Float32Array(500 * 8);
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      const n = [random() - 0.5, random() - 0.5, random() - 0.5];
      const l = Math.hypot(...n);
      vertices.set(
        [
          random() * 40 - 700,
          random() * 9,
          random() * 30,
          ...n.map((v) => v / l),
          random() * 900 - 5,
          random(),
        ],
        i * 8,
      );
    }
    const packed = packVertices(vertices)!;
    for (let i = 0; i < 500; i++) {
      const was = vertices.subarray(i * 8, i * 8 + 8);
      const is = unpack(packed, i);
      for (let c = 0; c < 3; c++) expect(Math.abs(is[c]! - was[c]!)).toBeLessThan(0.001);
      expect(is[3]! * was[3]! + is[4]! * was[4]! + is[5]! * was[5]!).toBeGreaterThan(1 - 6e-8);
      for (let c = 6; c < 8; c++) expect(Math.abs(is[c]! - was[c]!)).toBeLessThan(0.0003);
    }
  });

  it("keep whole numbers whole, which the shade of crowns needs", () => {
    const vertices = new Float32Array([0, 0, 0, 0, 0, -1, 3, 0.3, 1, 1, 1, 0, 0, -1, 7.7, 1]);
    const packed = packVertices(vertices)!;
    expect(unpack(packed, 0)[6]).toBe(3);
    expect(unpack(packed, 0)[5]).toBe(-1);
    expect(unpack(packed, 1).slice(0, 3)).toEqual([1, 1, 1]);
  });

  it("leaves alone what would be too coarse", () => {
    expect(
      packVertices(new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 0])),
    ).toBeNull();
    expect(
      packVertices(new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 4, 0, 0, 0, 1, 0, 9000, 0])),
    ).toBeNull();
    expect(packVertices(new Float32Array(0))).toBeNull();
  });
});

describe("packed indices", () => {
  it("lie two to a word", () => {
    expect([...packIndices(new Uint32Array([1, 65535, 2]), 65536)!]).toEqual([0xffff0001, 2]);
    expect(packIndices(new Uint32Array([0]), 65537)).toBeNull();
  });
});
