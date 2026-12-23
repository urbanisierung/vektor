import { Area, COVER_SIDE, HALF, readLand } from "@vektor/newyork";
import { describe, expect, it } from "vite-plus/test";
import { boatRecords, PIERS } from "./boats";
import { Lane, LANES } from "./table";

// The app has no Node types: a specifier that is not a literal leaves these untyped.
const { readFileSync } = await import("node:fs" as string);
const { gunzipSync } = await import("node:zlib" as string);

const { data, min, max } = boatRecords();
const bits = new Uint32Array(data.buffer);
const records = Array.from({ length: data.length / 8 }, (_, i) => ({
  from: [data[i * 8]!, data[i * 8 + 2]!] as const,
  y: data[i * 8 + 1]!,
  s: data[i * 8 + 3]!,
  to: [data[i * 8 + 4]!, data[i * 8 + 6]!] as const,
  place: bits[i * 8 + 7]! & 0xffff,
  lane: (bits[i * 8 + 7]! >>> 16) & 0xff,
  motion: bits[i * 8 + 7]! >>> 24,
}));
const segments = records.filter((r) => r.place === 0);
const length = (r: (typeof records)[number]) =>
  Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);

describe("boatRecords", () => {
  it("has every kind of boat on lanes at sea level", () => {
    for (const lane of [Lane.ferry, Lane.smallFerry, Lane.tug, Lane.sail, Lane.ship]) {
      expect(records.some((r) => r.lane === lane)).toBe(true);
    }
    expect(records.every((r) => r.motion === 0 && r.y === 0)).toBe(true);
  });

  it("flows along closed routes, s adding up, with the lane's places", () => {
    for (let i = 0; i < segments.length; i++) {
      const here = segments[i]!;
      const places = records.filter(
        (r) => r.from[0] === here.from[0] && r.s === here.s && r.lane === here.lane,
      );
      expect(places.length).toBeGreaterThanOrEqual(
        Math.max(1, Math.ceil(length(here) / LANES[here.lane]!.gap)),
      );
      if (here.s === 0) continue;
      const before = segments[i - 1]!;
      expect(here.from[0]).toBeCloseTo(before.to[0], 1);
      expect(here.from[1]).toBeCloseTo(before.to[1], 1);
      expect(here.s).toBeCloseTo(before.s + length(before), 0);
    }
    const starts = segments.filter((r) => r.s === 0);
    for (const start of starts) {
      let end = segments.indexOf(start);
      while (segments[end + 1] && segments[end + 1]!.s !== 0) end++;
      expect(segments[end]!.to[0]).toBeCloseTo(start.from[0], 1);
      expect(segments[end]!.to[1]).toBeCloseTo(start.from[1], 1);
    }
  });

  it("stays on the water, except at the piers", () => {
    const land = readLand(
      new Uint8Array(
        gunzipSync(
          readFileSync(new URL("../../../../packages/newyork/data/land.bin", import.meta.url)),
        ),
      ),
    );
    const dry: string[] = [];
    for (const r of segments) {
      const n = Math.max(1, Math.ceil(length(r) / 40));
      for (let k = 0; k <= n; k++) {
        const x = r.from[0] + ((r.to[0] - r.from[0]) * k) / n;
        const z = r.from[1] + ((r.to[1] - r.from[1]) * k) / n;
        if (PIERS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 250)) continue;
        const at = Math.round((z + HALF) / 20) * COVER_SIDE + Math.round((x + HALF) / 20);
        if (land.cover[at] !== Area.water) {
          dry.push(
            `lane ${r.lane}: ${(x / 84358 - 73.97).toFixed(4)}, ${(40.73 - z / 111050).toFixed(4)}`,
          );
        }
      }
    }
    expect(dry).toEqual([]);
  });

  it("is enclosed with room to wander", () => {
    for (const r of records) {
      for (const [x, z] of [r.from, r.to]) {
        expect(x - 29.9).toBeGreaterThanOrEqual(min[0]);
        expect(x + 29.9).toBeLessThanOrEqual(max[0]);
        expect(z - 29.9).toBeGreaterThanOrEqual(min[2]);
        expect(z + 29.9).toBeLessThanOrEqual(max[2]);
      }
    }
  });
});
