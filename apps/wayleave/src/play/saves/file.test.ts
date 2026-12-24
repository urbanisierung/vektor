import { describe, expect, test } from "vite-plus/test";
import { downloadPicture, pack, unpack, type SaveData } from "./file";

const save: SaveData = {
  name: "Ästby",
  day: 62,
  people: 900,
  money: -40,
  when: 1234,
  picture: "data:image/png;base64,AA==",
  bytes: Uint8Array.of(9, 8, 7, 6),
};

const why = (data: Uint8Array): string => {
  const result = unpack(data);
  return result.ok ? "" : result.why;
};

describe("file", () => {
  test("goes to a file and back", () => {
    const data = pack(save);
    expect(new TextDecoder().decode(data.subarray(0, 4))).toBe("WAYL");
    expect(unpack(data)).toEqual({ ok: true, save });
  });

  test("refuses other versions and garbage with a sentence", () => {
    const newer = pack(save);
    newer[4] = 2;
    expect(why(newer)).toMatch(/newer/);
    newer[4] = 0;
    expect(why(newer)).toMatch(/older/);
    expect(why(Uint8Array.of(1, 2, 3))).toMatch(/not a Wayleave/);
    expect(why(new TextEncoder().encode("hello there, friend"))).toMatch(/not a Wayleave/);
    expect(why(pack(save).slice(0, -1))).toMatch(/damaged/);
    const long = pack(save);
    new DataView(long.buffer).setUint32(8, 1e9, true);
    expect(why(long)).toMatch(/damaged/);
    const junk = pack(save);
    junk[12] = 0;
    expect(why(junk)).toMatch(/damaged/);
  });

  test("a canvas that gives no picture is no error", async () => {
    const empty = { toBlob: (done: BlobCallback) => done(null) };
    expect(await downloadPicture(empty as HTMLCanvasElement, "x")).toBe(false);
  });
});
