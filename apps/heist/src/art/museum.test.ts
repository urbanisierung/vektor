import type { Engine, MeshData } from "@vektor/engine";
import { LIGHT_FLOATS, MAX_BEAMS, MAX_LIGHTS } from "@vektor/engine";
import { Door, doors, LAYOUT, Match, portals, rooms } from "@vektor/heist-wasm";
import { type GameFrame, loadSim, type Sim } from "@vektor/shell";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { Kit } from "./kit";
import { createMuseum } from "./museum";

interface Batch {
  mesh: number;
  visible: boolean;
  room?: number;
}

let sim: Sim;
let built: ReturnType<typeof build>;
beforeAll(async () => {
  // The package has no Node types, so the module name is not a literal to the compiler.
  const fs = (await import("node:fs/promises" as string)) as {
    readFile(at: URL): Promise<Uint8Array<ArrayBuffer>>;
  };
  const wasm = new URL("../../../../packages/heist-wasm/dist/sim.wasm", import.meta.url);
  sim = await loadSim(await fs.readFile(wasm), LAYOUT);
  sim.solo(0, 1, 0, 1);
  built = build();
}, 120_000);

function build() {
  const meshes: MeshData[] = [];
  const batches: Batch[] = [];
  const open = new Uint8Array(portals.length).fill(1);
  let materials = 0;
  const engine = {
    lights: { count: 0, data: new Float32Array(MAX_LIGHTS * LIGHT_FLOATS) },
    beams: { count: 0, data: new Float32Array(MAX_BEAMS * 12) },
    environment: {},
    addMaterial: () => materials++,
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    createTransforms: () => ({ write: () => {} }),
    addBatch: (desc: { mesh: number; room?: number }) => {
      const batch = { mesh: desc.mesh, room: desc.room, visible: true };
      batches.push(batch);
      return batch;
    },
    setReflectionProbes: () => {},
    setMirror: () => {},
    setRooms: () => ({ open }),
  } as unknown as Engine;
  const kit = new Kit(engine);
  const part = createMuseum(kit, sim);
  kit.flush();
  const fixed = engine.lights.count;
  const frame: GameFrame = { engine, sim, dt: 0.05, time: 1, cues: 0, drawn: true };
  const run = (frames: number): void => {
    for (let i = 0; i < frames; i++) {
      kit.begin();
      frame.time += frame.dt;
      part.update(frame);
    }
  };
  return { engine, meshes, batches, open, fixed, run };
}

/** Every door in one state. */
const bits = (state: number) => doors.reduce((w, _, i) => w | (state << (2 * i)), 0) >>> 0;

describe("museum", () => {
  it("keeps to the lamp budget and lights every room", () => {
    const { engine, fixed } = built;
    const d = engine.lights.data;
    let shadows = 0;
    const lit = new Set<number>();
    for (let i = 0; i < fixed; i++) {
      const o = i * LIGHT_FLOATS;
      if (d[o + 13]) shadows++;
      rooms.forEach(({ min, max }, r) => {
        if ([0, 1, 2].every((a) => d[o + a]! >= min[a]! - 0.05 && d[o + a]! <= max[a]! + 0.05))
          lit.add(r);
      });
    }
    expect(fixed).toBeLessThanOrEqual(110);
    expect(shadows).toBeLessThanOrEqual(14);
    expect(rooms.map((_, r) => r).filter((r) => !lit.has(r))).toEqual([]);
  });

  it("builds finite meshes in known rooms", () => {
    const { meshes, batches } = built;
    let triangles = 0;
    for (const b of batches) {
      const mesh = meshes[b.mesh]!;
      triangles += mesh.indices.length / 3;
      expect(mesh.vertices.every(Number.isFinite)).toBe(true);
      expect(b.room === undefined || (b.room >= 0 && b.room < rooms.length)).toBe(true);
    }
    console.info(`museum: ${triangles} triangles in ${batches.length} batches`);
    expect(triangles).toBeGreaterThan(0);
  });

  it("closes a portal only behind a wholly shut door", () => {
    const { open, run } = built;
    const behind = portals.flatMap((p, i) => (p.door === null ? [] : [i]));
    sim.words[Match.doors] = bits(Door.open);
    run(1);
    expect(behind.every((i) => open[i] === 1)).toBe(true);
    sim.words[Match.doors] = bits(Door.closed);
    run(3);
    expect(behind.every((i) => open[i] === 1)).toBe(true);
    run(10);
    expect(behind.every((i) => open[i] === 0)).toBe(true);
    sim.words[Match.doors] = bits(Door.open);
    run(1);
    expect(behind.every((i) => open[i] === 1)).toBe(true);
  });

  it("adds strobes on alert and beams for the grids that are on", () => {
    const { engine, fixed, run } = built;
    sim.words[Match.alert] = 0;
    sim.words[Match.lasers] = 0b11;
    run(10);
    expect(engine.beams.count).toBe(12);
    const quiet = engine.lights.count;
    sim.words[Match.alert] = 1;
    run(1);
    expect(engine.lights.count).toBe(quiet + 8);
    expect(quiet).toBeGreaterThanOrEqual(fixed);
  });
});
