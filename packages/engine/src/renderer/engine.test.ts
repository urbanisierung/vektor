import { afterAll, beforeAll, expect, test, vi } from "vite-plus/test";
import { createEngine } from "./engine";

const made = vi.hoisted(() => ({
  targets: [] as [number, number][],
  resized: 0,
  complain: undefined as undefined | ((error: unknown) => void),
}));

vi.mock("../gpu/device", () => ({
  isWebKit: () => true,
  requestDevice: async () => ({
    lost: new Promise(() => {}),
    addEventListener: (_: string, heard: (e: unknown) => void) => void (made.complain = heard),
    limits: { maxTextureDimension2D: 8192 },
  }),
}));
vi.mock("../gpu/timestamps", () => ({ createTimestamps: () => ({}) }));
vi.mock("./globals", () => ({ commonFor: () => "", createGlobals: () => ({}) }));
vi.mock("./daylight", () => ({ createDaylight: () => ({}) }));
vi.mock("./floodair", () => ({
  createFloodAir: () => ["air", "glare"].map((name) => ({ name, passes: {} })),
}));
vi.mock("./floods", () => ({
  createFloodLight: () => ({ desc: null }),
  createFloods: () => ({ feature: { name: "floods", passes: {} } }),
}));
vi.mock("./sun", () => ({ createSun: () => ({ feature: { name: "sun", passes: {} } }) }));
vi.mock("./sky", () => ({ createSky: () => ({ feature: { name: "sky", passes: {} } }) }));
vi.mock("./volume", () => ({ createVolume: () => ({ feature: { name: "volume", passes: {} } }) }));
vi.mock("./shadows", () => ({
  createShadowResources: () => ({}),
  createShadows: () => ({ feature: { name: "shadows", passes: {} } }),
}));
vi.mock("./scene", () => ({
  createScene: () => ({ feature: { name: "scene", passes: {}, resize: () => made.resized++ } }),
}));
vi.mock("./beams", () => ({
  createBeams: () => ({ feature: { name: "beams", passes: {} } }),
}));
vi.mock("./lightgrid", () => ({ createLightGrid: () => ({ name: "grid", passes: {} }) }));
vi.mock("../particles", () => ({
  createParticles: () => ({ feature: { name: "particles", passes: {} } }),
}));
vi.mock("../outdoor/panes", () => ({
  createPanes: () => ({ feature: { name: "panes", passes: {} } }),
}));
vi.mock("../screen", () => ({ createScreenSpace: () => [] }));
vi.mock("../post", () => ({ createPost: () => [] }));
vi.mock("./targets", () => ({
  createTargets: (_: unknown, width: number, height: number) => {
    made.targets.push([width, height]);
    return { width, height, destroy() {} };
  },
}));

beforeAll(() => vi.stubGlobal("navigator", { gpu: { getPreferredCanvasFormat: () => "bgra8" } }));
afterAll(() => void vi.unstubAllGlobals());

test("setRenderScale rebuilds the targets without touching the canvas", async () => {
  let writes = 0;
  let width = 0;
  const canvas = {
    height: 0,
    get width() {
      return width;
    },
    set width(value) {
      writes++;
      width = value;
    },
    getContext: () => ({ configure() {} }),
  };
  const engine = await createEngine({
    canvas: canvas as unknown as HTMLCanvasElement,
    quality: { renderScale: 1 },
  });

  engine.setRenderScale(0.8); // before the first resize: only remembered
  expect(made.targets).toEqual([]);
  engine.resize(1000, 500);
  engine.setRenderScale(0.5);
  expect(made.targets).toEqual([
    [800, 400],
    [500, 250],
  ]);
  expect(engine.context.quality.renderScale).toBe(0.5);
  expect(writes).toBe(1);
  expect(made.resized).toBe(2);

  engine.setRenderScale(0.5001); // the same pixels
  expect(made.targets.length).toBe(2);
  expect(made.resized).toBe(2);
});

test("a dead queue in WebKit counts as lost graphics, once, though the device says nothing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const canvas = { width: 0, height: 0, getContext: () => ({ configure() {} }) };
  const onLost = vi.fn();
  const onError = vi.fn();
  const engine = await createEngine({
    canvas: canvas as unknown as HTMLCanvasElement,
    onLost,
    onError,
  });
  made.complain!({ error: { message: "some shader" } });
  expect([onError.mock.calls.length, onLost.mock.calls.length, engine.busy]).toEqual([1, 0, false]);
  made.complain!({ error: { message: "computeCommandEncoder is null" } });
  made.complain!({ error: { message: "computeCommandEncoder is null" } });
  expect(onLost).toHaveBeenCalledExactlyOnceWith(
    expect.any(String),
    "computeCommandEncoder is null",
  );
  // No loop goes on: what it makes for a lost device throws.
  expect(engine.busy).toBe(true);
});
