/** What spectators bring, by the thousand: chairs and parasols on the hills, camp sites and car parks. Placed once, drawn by the crowd. */
import { type CrowdShape, type CrowdThing, isLean, type Rgb } from "@vektor/engine";
import type { Part, Stage } from "../part";
import { brought, camping, headingOf, type Item, Kind, parking } from "./field-place";
import { fieldShapes } from "./field-shapes";
import { heightAt } from "./ground";
import type { Spot, Venue } from "./plan";

/** `CROWD_RECORD_FLOATS` of the engine. */
const RECORD = 8;
/** Records are handed over by squares of this many metres, so that what is out of sight is left out early. */
const CHUNK = 256;
/** Metres the near shape is used to, and the far one; one shape alone is shown to the first. */
const SEEN: Readonly<Record<keyof typeof Kind, readonly number[]>> = {
  chair: [90],
  parasol: [500],
  dome: [80, 900],
  tunnel: [80, 900],
  caravan: [110, 1200],
  camper: [110, 1200],
  estate: [90, 1200],
  hatch: [90, 1200],
  van: [90, 1200],
  pavilion: [110, 900],
  flag: [500],
};

const hex = (...list: number[]): Rgb[] =>
  list.map((n): Rgb => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
/** As in any car park: a third white or silver, a third grey or black, the rest colours. */
const carPaint = (first: number, second: number): Rgb[] =>
  hex(0xe9eaea, 0xaeb3b8, 0x55595e, 0x16171a, first, second);
const CANVAS = hex(0x2f6b3c, 0x1f4f8f, 0xd2601a, 0xb3261e, 0x6b7a86, 0xc9b23a, 0x2a2e36, 0x3f8f8a);
const TINTS: Readonly<Record<keyof typeof Kind, Rgb[]>> = {
  chair: CANVAS,
  parasol: hex(0xd4145a, 0x0d5fa8, 0xe8a200, 0x0c4a22, 0xc22a10, 0x5a0a78),
  dome: CANVAS,
  tunnel: CANVAS,
  caravan: hex(0x9a3a2a, 0x2a4a7a, 0x4a6a58, 0x6a6e74),
  camper: hex(0x8a2a22, 0x23456e, 0x55585e, 0xb07a2a),
  estate: carPaint(0x1d3f7a, 0x8a1c1c),
  hatch: carPaint(0xb82318, 0x2f7ab0),
  van: carPaint(0x20502f, 0xc86a12),
  pavilion: hex(0xecece8, 0x1f4f8f, 0xc22a10, 0x0c4a22),
  flag: hex(0xe08a10, 0xd21e2b, 0x0a2a72, 0x0b7f78, 0x5a0a78),
};

export function createField(
  stage: Stage,
  venue: Venue,
  people: { chairs: Spot[]; parasols: Spot[] },
): Part {
  const { engine, ground } = stage;
  const still: Part = { update() {} };
  if (!ground) return still;
  const lean = isLean(engine.context.quality.tier);
  const items: Item[] = [
    ...brought(people, lean),
    ...venue.fields.flatMap((field, i) =>
      field.kind === "parking" ? parking(field, lean, 101 + i) : camping(field, lean, 101 + i),
    ),
  ];
  if (!items.length) return still;

  const counts = new Map<number, number>();
  for (const { kind } of items) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const meshes = fieldShapes();
  const shapes: CrowdShape[] = [];
  const things: CrowdThing[] = [];
  for (const [name, kind] of Object.entries(Kind) as [keyof typeof Kind, number][]) {
    const levels = meshes[kind]!.map((mesh, level) => {
      // Only what is near throws a shadow worth its triangles.
      shapes.push({
        ...mesh,
        capacity: Math.max(1, counts.get(kind) ?? 0),
        castsShadow: level === 0,
      });
      return { shape: shapes.length - 1, to: SEEN[name][level]! };
    });
    things[kind] = { levels, tints: TINTS[name] };
  }
  const crowd = engine.addCrowd({
    shapes,
    things,
    // Nothing drives here, but the engine cannot bind an empty table.
    lanes: [{ speed: 0, gap: 1, density: 0, stop: 0, things: [{ thing: 0, share: 1 }] }],
  });

  const chunks = new Map<string, Item[]>();
  for (const item of items) {
    const key = `${Math.floor(item.x / CHUNK)} ${Math.floor(item.z / CHUNK)}`;
    const list = chunks.get(key);
    if (list) list.push(item);
    else chunks.set(key, [item]);
  }
  for (const list of chunks.values()) {
    const data = new Float32Array(list.length * RECORD);
    const bits = new Uint32Array(data.buffer);
    const min: [number, number, number] = [Infinity, Infinity, Infinity];
    const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    list.forEach(({ kind, x, z, yaw, size, seed }, i) => {
      const y = heightAt(ground, x, z);
      data.set([x, y, z, seed, headingOf(yaw), size, 0], i * RECORD);
      // Motion 1: it stands.
      bits[i * RECORD + 7] = ((kind << 16) | (1 << 24)) >>> 0;
      min[0] = Math.min(min[0], x - 4);
      min[1] = Math.min(min[1], y - 1);
      min[2] = Math.min(min[2], z - 4);
      max[0] = Math.max(max[0], x + 4);
      max[1] = Math.max(max[1], y + 6);
      max[2] = Math.max(max[2], z + 4);
    });
    crowd.add(data, min, max);
  }
  return still;
}
