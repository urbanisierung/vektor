import { expect, test, vi } from "vite-plus/test";
import { compileAside } from "./pipelines";

/** A device whose pipelines are ready when the test says so. */
function fake(lost: Promise<unknown> = new Promise(() => {}), most = 9) {
  const used: unknown[] = [];
  class Pass {
    setPipeline(pipeline: unknown): void {
      used.push(pipeline);
    }
  }
  class Encoder {
    beginRenderPass = undefined as never;
  }
  Object.assign(Encoder.prototype, {
    beginComputePass: () => new Pass(),
  });
  const encoderOf = () => {
    const encoder = Object.create(Encoder.prototype) as GPUCommandEncoder;
    Object.getPrototypeOf(encoder).beginRenderPass = () => new Pass();
    return encoder;
  };
  const jobs: { done: () => void; fail: () => void }[] = [];
  const later = vi.fn(
    ({ label }: { label: string }) =>
      new Promise((done, fail) => {
        jobs.push({ done: () => done(`later ${label}`), fail: () => fail(new Error("refused")) });
      }),
  );
  const now = vi.fn(({ label }: { label: string }) => `now ${label}`);
  const device = {
    lost,
    createRenderPipeline: now,
    createRenderPipelineAsync: later,
    createComputePipeline: now,
    createComputePipelineAsync: later,
    createCommandEncoder: encoderOf,
    createRenderBundleEncoder: () => new Pass(),
  } as unknown as GPUDevice;
  const ready = compileAside(device, most);
  const make = (label: string, layout: unknown = {}) =>
    device.createRenderPipeline({ label, layout } as GPURenderPipelineDescriptor);
  const draw = (pipeline: GPURenderPipeline): unknown => {
    device.createCommandEncoder().beginRenderPass({ colorAttachments: [] }).setPipeline(pipeline);
    return used.at(-1);
  };
  return { device, ready, jobs, now, later, make, draw, used };
}

test("pipelines are compiled aside, and passes draw with them once they are ready", async () => {
  const { ready, jobs, now, make, draw } = fake();
  const [a, b] = [make("a"), make("b")];
  let over = false;
  const all = ready().then(() => (over = true));
  jobs[0]!.done();
  await Promise.resolve();
  expect(over).toBe(false);
  jobs[1]!.done();
  await all;
  expect(draw(a)).toBe("later a");
  expect(draw(b)).toBe("later b");
  expect(now).not.toHaveBeenCalled();
});

test("ready waits for those asked for meanwhile, too", async () => {
  const { ready, jobs, make } = fake();
  make("a");
  let over = false;
  const all = ready().then(() => (over = true));
  make("b");
  jobs[0]!.done();
  await new Promise((done) => setTimeout(done));
  expect(over).toBe(false);
  jobs[1]!.done();
  await all;
});

test("one that is needed before it is ready is made at once, and only once", async () => {
  const { ready, jobs, now, make, draw } = fake();
  const a = make("a");
  expect(draw(a)).toBe("now a");
  expect(draw(a)).toBe("now a");
  jobs[0]!.done();
  await ready();
  expect(draw(a)).toBe("now a");
  expect(now).toHaveBeenCalledTimes(1);
});

test("only some compile at once, and one that was needed before its turn is not compiled again", async () => {
  const { device, jobs, draw, later } = fake(undefined, 2);
  const make = (label: string) =>
    device.createRenderPipeline({ label, layout: {} } as unknown as GPURenderPipelineDescriptor);
  const [, , c] = ["a", "b", "c", "d"].map(make);
  expect(jobs).toHaveLength(2);
  expect(draw(c!)).toBe("now c");
  jobs[0]!.done();
  await new Promise((go) => setTimeout(go));
  expect(later.mock.calls.map(([{ label }]) => label)).toEqual(["a", "b", "d"]);
});

test("a refused one is made again the usual way, so that the device reports it", async () => {
  const { ready, jobs, now, make, draw } = fake();
  const a = make("a");
  jobs[0]!.fail();
  await ready();
  expect(now).toHaveBeenCalledTimes(1);
  expect(draw(a)).toBe("now a");
});

test("a pipeline that makes its own layout is asked for that at once: it is a real one", async () => {
  const { ready, jobs, make } = fake();
  expect(make("a", "auto")).toBe("now a");
  expect(jobs).toHaveLength(0);
  await ready();
});

test("compute passes and bundles find theirs, and pipelines from elsewhere pass through", async () => {
  const { device, ready, jobs, used } = fake();
  const c = device.createComputePipeline({
    label: "c",
    layout: {},
  } as GPUComputePipelineDescriptor);
  jobs[0]!.done();
  await ready();
  device.createCommandEncoder().beginComputePass().setPipeline(c);
  const own = {} as GPURenderPipeline;
  device.createRenderBundleEncoder({ colorFormats: [] }).setPipeline(own);
  expect(used).toEqual(["later c", own]);
});

test("a lost device ends the waiting", async () => {
  const { ready, make } = fake(Promise.resolve({}));
  make("a");
  await ready();
});
