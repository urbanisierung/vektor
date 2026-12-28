import { afterAll, describe, expect, it } from "vite-plus/test";
import { type Engine, LIGHT_FLOATS, type MeshData, MAX_LIGHTS } from "@vektor/engine";
import { LEG_STRIDE, Plane } from "@vektor/hudson-wasm";
import type { Craft } from "../craft";
import type { Making } from "../index";
import { createRig, type Joint } from "../rig";
import { createKite } from ".";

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
    rudder: 0,
    flaps: 0,
    turns: 0,
    angle: 0,
    airspeed: 50,
    dt: 1 / 60,
    time: 0.3,
  };
  const rig = createRig(engine, craft as unknown as Craft);
  const kite = createKite({
    engine,
    rig,
    craft: craft as unknown as Craft,
    params: new URLSearchParams(search),
  } as unknown as Making);
  const frame = (): void => {
    lights.count = 0;
    kite.update();
    rig.update();
  };
  frame();
  const shownBatches = (): Batch[] =>
    batches.filter((b) => b.visible && written[b.joint * 16 + 15] === 1);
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
  return {
    kite,
    craft,
    floats,
    batches,
    panes,
    lights,
    frame,
    shownBatches,
    points,
    joints: kite.joints,
    written: () => written,
  };
}

/** The point furthest back. */
const trailing = (points: readonly (readonly [number, number, number])[]) =>
  points.reduce((a, b) => (b[2] > a[2] ? b : a));
const mean = (points: readonly (readonly number[])[], c: number) =>
  points.reduce((sum, p) => sum + p[c]!, 0) / points.length;

describe("the Kite's outside", () => {
  const kite = make();
  afterAll(() => kite.frame());

  it("stays within its triangles and shares its vertices", () => {
    const triangles = kite.shownBatches().reduce((n, b) => n + b.mesh.indices.length / 3, 0);
    console.log(`${triangles} triangles, ${kite.shownBatches().length} draws`);
    expect(triangles).toBeLessThan(80_000);
    expect(triangles).toBeGreaterThan(30_000);
    const vertices = kite.shownBatches().reduce((n, b) => n + b.mesh.vertices.length / 8, 0);
    expect(vertices).toBeLessThan(triangles * 1.6);
  });

  it("has no broken numbers and stays inside the hull the sim knows", () => {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (const batch of kite.batches) expect(batch.mesh.vertices.every(Number.isFinite)).toBe(true);
    const seen = new Set(kite.shownBatches().map((b) => b.joint));
    for (const index of seen)
      for (const p of kite.points({ index } as Joint))
        for (let c = 0; c < 3; c++) {
          low[c] = Math.min(low[c]!, p[c]!);
          high[c] = Math.max(high[c]!, p[c]!);
        }
    expect(low[0]).toBeGreaterThan(-5.5);
    expect(high[0]).toBeLessThan(5.5);
    expect(low[1]).toBeGreaterThan(-1.37);
    expect(low[1]).toBeLessThan(-1.33);
    expect(high[1]).toBeLessThan(1.68);
    expect(low[2]).toBeGreaterThan(-2.48);
    expect(high[2]).toBeLessThan(5.15);
  });

  it("moves its control surfaces the right way", () => {
    const k = make();
    const { wings, tail } = k.joints;
    const [right, left] = wings.ailerons;
    const at = (j: Joint) => trailing(k.points(j));
    const rest = {
      right: at(right),
      left: at(left),
      elevator: at(tail.elevator),
      flap: at(wings.flaps[0]),
    };
    const rudder = mean(k.points(tail.rudder), 0);

    k.craft.roll = 1;
    k.frame();
    // Right wing down: right aileron up, left one down, and up further than down.
    const up = at(right)[1] - rest.right[1];
    const down = at(left)[1] - rest.left[1];
    expect(up).toBeGreaterThan(0.05);
    expect(down).toBeLessThan(-0.03);
    expect(up).toBeGreaterThan(-down);

    k.craft.pull = 1;
    k.craft.rudder = 1;
    k.craft.flaps = 1;
    k.frame();
    expect(at(tail.elevator)[1]).toBeGreaterThan(rest.elevator[1] + 0.08);
    expect(mean(k.points(tail.rudder), 0)).toBeGreaterThan(rudder + 0.05);
    expect(at(wings.flaps[0])[1]).toBeLessThan(rest.flap[1] - 0.1);
  });

  it("bends its wings up under load and springs its legs", () => {
    const k = make();
    const tip = (): number => Math.max(...k.points(k.joints.wings.flex[0]).map((p) => p[1]));
    const wheel = k.joints.gear.wheels[2];
    const before = { tip: tip(), wheel: mean(k.points(wheel), 1) };
    k.floats[Plane.load] = 3;
    k.floats[Plane.legs + 2 * LEG_STRIDE] = 0.1;
    k.frame();
    expect(tip() - before.tip).toBeGreaterThan(0.03);
    expect(k.joints.wings.flex[0].angle).toBeLessThanOrEqual((0.8 * Math.PI) / 180 + 1e-9);
    expect(mean(k.points(wheel), 1) - before.wheel).toBeGreaterThan(0.06);
  });

  it("shows blades when slow and the pane when fast", () => {
    const k = make();
    const disc = k.panes.at(-1)!;
    expect(k.joints.propeller.blades.visible).toBe(true);
    expect(disc.visible).toBe(false);
    k.craft.turns = 30;
    k.frame();
    expect(k.joints.propeller.blades.visible).toBe(false);
    expect(disc.visible).toBe(true);
  });

  it("has three liveries of the same shapes", () => {
    const k = make("livery=1");
    expect(k.kite.livery).toBe(1);
    const sets = [0, 1, 2].map((i) => {
      k.kite.setLivery(i);
      k.frame();
      return k.shownBatches().map((b) => b.mesh);
    });
    expect(sets[1]).toEqual(sets[0]);
    expect(sets[2]).toEqual(sets[0]);
  });

  it("lights its lamps after dusk and only flashes by day", () => {
    const k = make();
    k.craft.weather.lamps = 1;
    k.craft.time = 0;
    k.frame();
    expect(k.lights.count).toBeGreaterThan(5);
    expect(k.lights.data.subarray(0, k.lights.count * LIGHT_FLOATS).every(Number.isFinite)).toBe(
      true,
    );
    k.craft.weather.lamps = 0;
    k.craft.time = 0.3;
    k.frame();
    expect(k.lights.count).toBe(0);
  });
});
