import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { forgetModules } from "./modules";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function fake() {
  const made: { code: string }[] = [];
  const pipeline = vi.fn((desc: object) => desc);
  const device = {
    createShaderModule: ({ code }: { code: string }) => {
      const module = { code };
      made.push(module);
      return module;
    },
    createRenderPipeline: pipeline,
    createRenderPipelineAsync: pipeline,
    createComputePipeline: pipeline,
    createComputePipelineAsync: pipeline,
  } as unknown as GPUDevice;
  forgetModules(device);
  return { device, made, pipeline };
}

test("a module is made with its first pipeline, shared within the task and made again later", () => {
  const { device, made, pipeline } = fake();
  const module = device.createShaderModule({ label: "a", code: "x" });
  expect(made).toHaveLength(0);
  const desc: GPURenderPipelineDescriptor = {
    layout: "auto",
    vertex: { module },
    fragment: { module, targets: [] },
  };
  device.createRenderPipeline(desc);
  device.createComputePipeline({ layout: "auto", compute: { module } });
  expect(made).toHaveLength(1);
  expect(pipeline.mock.calls[0]![0]).toMatchObject({
    vertex: { module: made[0] },
    fragment: { module: made[0], targets: [] },
  });
  expect(desc.vertex.module).toBe(module);
  vi.runAllTimers();
  device.createRenderPipeline(desc);
  expect(made).toHaveLength(2);
});
