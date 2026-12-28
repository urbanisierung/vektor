import { describe, expect, it } from "vite-plus/test";
import { type Engine, LIGHT_FLOATS, type MeshData, MAX_LIGHTS } from "@vektor/engine";
import { LEG_STRIDE, Plane } from "@vektor/hudson-wasm";
import type { Craft } from "../craft";
import type { Making } from "../index";
import { createRig, type Joint } from "../rig";
import { createOutside } from ".";
import { EYE, WINDOWS } from "./shape";

interface Batch {
  visible: boolean;
  mesh: MeshData;
  joint: number;
}

function make(search = "") {
  const meshes: MeshData[] = [];
  const batches: Batch[] = [];
  const panes: { visible: boolean; matrix: Float32Array; look: Float32Array }[] = [];
  let written: Float32Array = new Float32Array(0);
  let materials = 0;
  const lights = { data: new Float32Array(MAX_LIGHTS * LIGHT_FLOATS), count: 0 };
  const engine = {
    lights,
    createTransforms: () => ({ write: (data: Float32Array) => (written = data) }),
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    addMaterial: () => materials++,
    addBatch: (desc: { mesh: number; instances: Uint32Array }) => {
      const batch = { visible: true, mesh: meshes[desc.mesh]!, joint: desc.instances[0]! };
      batches.push(batch);
      return batch;
    },
    addPane: () => {
      const pane = { visible: true, matrix: new Float32Array(16), look: new Float32Array(16) };
      panes.push(pane);
      return pane;
    },
  } as unknown as Engine;
  const floats = new Float32Array(512);
  floats[Plane.load] = 1;
  floats[Plane.collective] = 0.5;
  const craft = {
    axes: new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    position: new Float64Array(3),
    brake: false,
    lights: null,
    view: {
      inside: false,
      eye: new Float64Array(3),
      forward: new Float64Array(3),
      up: new Float64Array(3),
    },
    floats,
    weather: { rain: 0, lamps: 0 },
    roll: 0,
    pull: 0,
    turns: 0,
    airspeed: 30,
    dt: 1 / 60,
    time: 0.3,
  };
  const rig = createRig(engine, craft as unknown as Craft);
  const wasp = createOutside({
    engine,
    rig,
    craft: craft as unknown as Craft,
    params: new URLSearchParams(search),
  } as unknown as Making);
  const frame = (): void => {
    lights.count = 0;
    wasp.update();
    rig.update();
  };
  frame();
  const shown = (): Batch[] => batches.filter((b) => b.visible && written[b.joint * 16 + 15] === 1);
  /** Where the vertices of a joint's batches are now. */
  const points = (joint: Joint): [number, number, number][] => {
    const out: [number, number, number][] = [];
    const m = written.subarray(joint.index * 16, joint.index * 16 + 16);
    for (const { mesh } of batches.filter((b) => b.visible && b.joint === joint.index))
      for (let o = 0; o < mesh.vertices.length; o += 8) {
        const [x, y, z] = [mesh.vertices[o]!, mesh.vertices[o + 1]!, mesh.vertices[o + 2]!];
        out.push([
          m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
          m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
          m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
        ]);
      }
    return out;
  };
  return { wasp, craft, floats, batches, panes, lights, frame, shown, points };
}

const mean = (points: readonly (readonly number[])[], c: number): number =>
  points.reduce((sum, p) => sum + p[c]!, 0) / points.length;

describe("the Wasp's outside", () => {
  const wasp = make();
  const { main, tail, skids } = wasp.wasp.joints;

  it("stays within its triangles and shares its vertices", () => {
    const triangles = wasp.shown().reduce((n, b) => n + b.mesh.indices.length / 3, 0);
    console.log(`${triangles} triangles, ${wasp.shown().length} draws`);
    expect(triangles).toBeLessThan(80_000);
    expect(triangles).toBeGreaterThan(30_000);
    const vertices = wasp.shown().reduce((n, b) => n + b.mesh.vertices.length / 8, 0);
    expect(vertices).toBeLessThan(triangles * 1.6);
  });

  it("has no broken numbers and stands on the sim's skids", () => {
    let low = Infinity;
    let tailEnd = -Infinity;
    for (const batch of wasp.batches) expect(batch.mesh.vertices.every(Number.isFinite)).toBe(true);
    for (const index of new Set(wasp.shown().map((b) => b.joint)))
      for (const p of wasp.points({ index } as Joint)) {
        low = Math.min(low, p[1]);
        tailEnd = Math.max(tailEnd, p[2]);
      }
    expect(low).toBeGreaterThan(-1.37);
    expect(low).toBeLessThan(-1.34);
    expect(tailEnd).toBeGreaterThan(5.8);
    expect(tailEnd).toBeLessThan(6.2);
  });

  it("leaves the pilot's view open", () => {
    expect(WINDOWS.screen([EYE[0], 0.2, -1.6])).toBeLessThan(0);
    expect(WINDOWS.front([0.75, EYE[1], EYE[2]])).toBeLessThan(0);
  });

  it("hangs its blades at rest, clear of the tail, and cones them under load", () => {
    const k = make();
    const tip = (): number => {
      const all = k.points(k.wasp.joints.main.blades[0]!.bend);
      return all.reduce((a, b) => (Math.hypot(b[0], b[2]) > Math.hypot(a[0], a[2]) ? b : a))[1];
    };
    const rest = tip();
    expect(rest).toBeLessThan(1.8);
    expect(rest).toBeGreaterThan(1.55);
    k.craft.turns = 3.4;
    k.floats[Plane.load] = 2;
    k.craft.dt = 0;
    k.frame();
    expect(tip()).toBeGreaterThan(rest + 0.05);
  });

  it("tilts the disc and the swashplate with the stick", () => {
    const k = make();
    const { plate, disc } = k.wasp.joints.main;
    k.craft.turns = 6.4;
    k.craft.dt = 0;
    k.floats[Plane.disc] = 0.14;
    k.floats[Plane.disc + 1] = 0.11;
    k.frame();
    // Pulled back: the front higher. To the right: the right side lower.
    expect(disc.x.angle).toBeGreaterThan(0);
    expect(disc.z.angle).toBeLessThan(0);
    expect(plate.x.angle).toBeGreaterThan(0);
    const m = k.panes.at(-2)!.matrix;
    // The disc's axis leans back and to the right.
    expect(m[4]).toBeGreaterThan(0.05);
    expect(m[6]).toBeGreaterThan(0.05);
  });

  it("shows blades when slow and discs when fast", () => {
    const k = make();
    const [disc, small] = k.panes.slice(-2);
    const { blades } = k.wasp.joints.main;
    expect(blades[0]!.inner.visible).toBe(true);
    expect(disc!.visible).toBe(false);
    k.craft.turns = 6.4;
    k.floats[Plane.tailTurns] = 39;
    k.frame();
    expect(blades.every((b) => !b.inner.visible && !b.bend.visible)).toBe(true);
    expect(disc!.visible).toBe(true);
    expect(small!.visible).toBe(true);
    expect(k.wasp.joints.tail.blades.visible).toBe(false);
    expect(main.blades).toHaveLength(3);
    expect(tail.head.index).toBeGreaterThan(0);
  });

  it("springs its skids up", () => {
    const k = make();
    const left = skids.sides[1]!.skid.index;
    const at = () => mean(k.points(k.wasp.joints.skids.sides[1]!.skid), 1);
    const before = at();
    k.floats[Plane.legs] = 0.1;
    k.floats[Plane.legs + 2 * LEG_STRIDE] = 0.1;
    k.frame();
    expect(left).toBeGreaterThan(0);
    expect(at() - before).toBeCloseTo(0.1, 2);
  });

  it("has three liveries of the same shapes", () => {
    const k = make("livery=1");
    expect(k.wasp.livery).toBe(1);
    const sets = [0, 1, 2].map((i) => {
      k.wasp.setLivery(i);
      k.frame();
      return k.shown().map((b) => b.mesh);
    });
    expect(sets[1]).toEqual(sets[0]);
    expect(sets[2]).toEqual(sets[0]);
  });

  it("lights its lamps after dusk", () => {
    const k = make();
    k.craft.weather.lamps = 1;
    k.craft.time = 0;
    k.frame();
    expect(k.lights.count).toBeGreaterThan(4);
    k.craft.weather.lamps = 0;
    k.craft.time = 0.5;
    k.frame();
    expect(k.lights.count).toBe(0);
  });
});
