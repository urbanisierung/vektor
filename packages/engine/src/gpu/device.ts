import { forgetModules } from "./modules";
import { sendInParts } from "./steady";

export class WebGpuUnavailable extends Error {}

/** Features the engine uses when present. Every use needs a fallback. */
const OPTIONAL: GPUFeatureName[] = [
  "timestamp-query",
  "indirect-first-instance",
  "rg11b10ufloat-renderable",
  "float32-filterable",
  "shader-f16",
  "clip-distances",
  "texture-compression-etc2",
];

const BROKEN_IN_SOFTWARE: GPUFeatureName[] = ["clip-distances", "texture-compression-etc2"];

/**
 * WebKit offers clip distances since Safari 27, but its Metal code cannot assign the whole array: every pipeline with
 * them fails, and with it the frame of each game that casts shadows.
 */
const BROKEN_IN_WEBKIT: GPUFeatureName[] = ["clip-distances"];

/** Safari, and every browser on an iPhone or iPad. */
export const isWebKit = (agent: string): boolean =>
  agent.includes("AppleWebKit/") && !/Chrome\/|Chromium\//.test(agent);

/** What to ask the device for. */
export const usable = (
  has: Pick<GPUSupportedFeatures, "has">,
  software: boolean,
  webkit: boolean,
): GPUFeatureName[] =>
  OPTIONAL.filter(
    (f) =>
      has.has(f) &&
      !(software && BROKEN_IN_SOFTWARE.includes(f)) &&
      !(webkit && BROKEN_IN_WEBKIT.includes(f)),
  );

/** All meshes lie in one buffer. The guaranteed 128 MB are too little for an open world, and most cards have more. */
const BUFFER = 2 ** 30;

export async function requestDevice(): Promise<GPUDevice> {
  if (!navigator.gpu) throw new WebGpuUnavailable("This browser has no WebGPU.");
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw new WebGpuUnavailable("No WebGPU adapter was found.");
  // SwiftShader draws parts of clipped triangles outside their tile, which fills the shadow atlas, and reads packed
  // textures as black.
  const software = adapter.info.architecture === "swiftshader";
  const webkit = isWebKit(navigator.userAgent);
  const device = await adapter.requestDevice({
    requiredFeatures: usable(adapter.features, software, webkit),
    requiredLimits: {
      maxStorageBufferBindingSize: Math.min(BUFFER, adapter.limits.maxStorageBufferBindingSize),
      maxBufferSize: Math.min(BUFFER, adapter.limits.maxBufferSize),
    },
  });
  if (webkit) {
    forgetModules(device);
    sendInParts(device.queue);
  }
  return device;
}
