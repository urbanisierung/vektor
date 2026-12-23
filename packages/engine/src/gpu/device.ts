export class WebGpuUnavailable extends Error {}

/** Features the engine uses when present. Every use needs a fallback. */
const OPTIONAL: GPUFeatureName[] = [
  "timestamp-query",
  "indirect-first-instance",
  "rg11b10ufloat-renderable",
  "float32-filterable",
  "shader-f16",
  "clip-distances",
];

/** All meshes lie in one buffer. The guaranteed 128 MB are too little for an open world, and most cards have more. */
const BUFFER = 2 ** 30;

export async function requestDevice(): Promise<GPUDevice> {
  if (!navigator.gpu) throw new WebGpuUnavailable("This browser has no WebGPU.");
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw new WebGpuUnavailable("No WebGPU adapter was found.");
  // SwiftShader draws parts of clipped triangles outside their tile, which fills the shadow atlas.
  const software = adapter.info.architecture === "swiftshader";
  return adapter.requestDevice({
    requiredFeatures: OPTIONAL.filter(
      (f) => adapter.features.has(f) && !(software && f === "clip-distances"),
    ),
    requiredLimits: {
      maxStorageBufferBindingSize: Math.min(BUFFER, adapter.limits.maxStorageBufferBindingSize),
      maxBufferSize: Math.min(BUFFER, adapter.limits.maxBufferSize),
    },
  });
}
