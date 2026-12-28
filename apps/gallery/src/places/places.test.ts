import { readFileSync } from "node:fs";
import type { Engine } from "@vektor/engine";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { WORKS } from "../art/catalogue";
import type { Stop } from "../art/hang";
import { createStream } from "../art/stream";
import { boxes } from "../build/solids";
import { Kit } from "../look/kit";
import { paintOf } from "../look/materials";
import { createCollider, STEP } from "../walk/collide";
import { FLOORS, type PlaceId, RECIPES } from "./floors";
import { CABIN, inCabin, liftDoor, liftWalls } from "./lift";
import { type Built, createTools } from "./place";
import { local } from "../plan";

/** What an engine is asked for while a place is built, without a graphics card. */
function dry() {
  const seen = { meshes: 0, bad: 0, wide: 0, materials: 0, pictured: new Set<number>() };
  const triangles: number[] = [];
  const engine = {
    context: {
      quality: { tier: "high" },
      device: { queue: { onSubmittedWorkDone: async () => {} } },
    },
    environment: {},
    lens: { focus: 0, aperture: 0 },
    lights: { data: new Float32Array(256 * 16), count: 0 },
    beams: { data: new Float32Array(256 * 12), count: 0 },
    addMaterial(m: { picture?: unknown }) {
      if (m.picture) seen.pictured.add(seen.materials);
      return seen.materials++;
    },
    addMesh({ vertices, indices }: { vertices: Float32Array; indices: Uint32Array }) {
      if (!vertices.every(Number.isFinite)) seen.bad++;
      if (indices.some((i) => i * 8 >= vertices.length)) seen.bad++;
      triangles.push(indices.length / 3);
      return seen.meshes++;
    },
    addBatch({ mesh, material }: { mesh: number; material: number }) {
      if (seen.pictured.has(material)) seen.wide = Math.max(seen.wide, triangles[mesh]!);
      return {};
    },
    createTransforms: () => ({ write() {} }),
    createPicture: () => ({ update() {}, destroy() {} }),
    setPicture() {},
    setMirror() {},
    setReflectionProbes() {},
  };
  return { engine: engine as unknown as Engine, seen };
}

const real = { ...globalThis };
beforeAll(() => {
  const nothing = (): unknown => new Proxy(() => nothing, { get: () => () => ({ width: 1 }) });
  Object.assign(globalThis, {
    fetch: async (url: string) =>
      new Response(readFileSync(new URL(`../../public/${url}`, import.meta.url))),
    createImageBitmap: async () => ({ width: 640, height: 480, close() {} }),
    OffscreenCanvas: class {
      width = 1;
      height = 1;
      getContext = nothing;
    },
  });
});
afterAll(() => void Object.assign(globalThis, { fetch: real.fetch }));

async function erect(
  id: PlaceId,
): Promise<{ built: Built; seen: ReturnType<typeof dry>["seen"]; kit: Kit }> {
  const recipe = await RECIPES[id]();
  const { engine, seen } = dry();
  const kit = new Kit(engine, recipe.surfaces);
  const textures = { load: async () => {} } as unknown as Parameters<typeof createTools>[2];
  const built = await recipe.build(
    createTools(kit, createStream(engine), textures, recipe.scans, false),
  );
  kit.flush();
  for (const s of recipe.surfaces) expect(paintOf(s).index, s).toBeGreaterThanOrEqual(0);
  return { built, seen, kit };
}

/** Every spot that one gets to on foot from the cabin with its doors open. */
function walked({ solids, lift, loop = 0 }: Built): { x: number; y: number; z: number }[] {
  const all = boxes([...solids, ...liftWalls(lift), liftDoor(lift)]);
  const passable = new Uint8Array(all.length ? solids.length + liftWalls(lift).length + 1 : 0);
  passable[passable.length - 1] = 1;
  const collider = createCollider(all, passable);
  const cell = 0.3;
  const spots = new Map<string, { x: number; y: number; z: number }>();
  const [sx, , sz] = local(lift.at, lift.yaw, 0, 0, (CABIN.front + CABIN.back) / 2);
  expect(inCabin(lift, sx, sz)).toBe(true);
  const queue = [{ x: sx, y: 0, z: sz }];
  const at = new Float64Array(3);
  while (queue.length) {
    const from = queue.pop()!;
    const key = `${Math.round(from.x / cell)},${Math.round(from.z / cell)},${Math.round(from.y / 0.2)}`;
    if (spots.has(key)) continue;
    spots.set(key, from);
    for (const [dx, dz] of [
      [cell, 0],
      [-cell, 0],
      [0, cell],
      [0, -cell],
    ] as const) {
      at.set([from.x + dx, from.y, from.z + dz]);
      collider.push(at, 1.8);
      if (Math.hypot(at[0]! - from.x - dx, at[2]! - from.z - dz) > 0.02) continue;
      const y = collider.ground(at[0]!, at[2]!, from.y, 1.8);
      if (y > from.y + STEP + 1e-3 || !(y > -1)) continue;
      if (loop && Math.abs(at[2]!) > loop / 2) at[2]! -= Math.sign(at[2]!) * loop;
      queue.push({ x: at[0]!, y, z: at[2]! });
    }
  }
  return [...spots.values()];
}

const before = (stop: Stop, { x, z }: { x: number; z: number }): boolean => {
  const [dx, dz] = [x - stop.at[0], z - stop.at[2]];
  const out = stop.round ? 1 : dx * Math.sin(stop.yaw) + dz * Math.cos(stop.yaw);
  return out > 0.3 && Math.hypot(dx, dz) < 4 + (stop.far ?? stop.half[0]);
};

const known = new Set(WORKS.map((w) => w.id));
for (const { id, name } of FLOORS)
  if (id !== "museum")
    test(
      `${name}: sound, and every work can be reached from the lift`,
      { timeout: 60_000 },
      async () => {
        const { built, seen, kit } = await erect(id);
        expect(seen.bad).toBe(0);
        expect(seen.meshes).toBeGreaterThan(20);
        // The engine draws no larger meshes with pictures.
        expect(seen.wide).toBeLessThanOrEqual(4096);
        // The lift brings two more, the visitor a torch.
        expect(kit.lamps.length).toBeLessThan(240);
        const ways = walked(built);
        expect(ways.length).toBeGreaterThan(300);
        expect(built.stops.length).toBeGreaterThan(2);
        for (const stop of built.stops) {
          const { work } = stop;
          expect(
            ways.some((p) => before(stop, p)),
            work.title,
          ).toBe(true);
          expect(work.text.length, work.title).toBeGreaterThan(60);
          expect(work.text, work.title).not.toMatch(/—|\s-\s/);
          expect([...stop.at, ...stop.half].every(Number.isFinite)).toBe(true);
        }
        expect(built.stops.some((s) => !known.has(s.work.id))).toBe(true);
        // It moves for a minute without falling over.
        for (let i = 0; i < 600; i++) built.update(0.1, 1, i / 100);
      },
    );

test("the lid of the tin on the desk can be climbed", { timeout: 60_000 }, async () => {
  const { built } = await erect("desk");
  expect(walked(built).some((p) => p.y > 1.8)).toBe(true);
});

test("the Ring comes back to where it began", async () => {
  const { AROUND, bent, R } = await import("./ring");
  const [a, b, c] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ] as [number[], number[], number[]];
  bent(1, 0, -AROUND / 2, a);
  bent(1, 0, AROUND / 2, b);
  bent(1, 0, AROUND / 4, c);
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));
  expect(a[1]).toBeCloseTo(2 * R, 6);
  expect(c[1]).toBeCloseTo(R, 6);
});
