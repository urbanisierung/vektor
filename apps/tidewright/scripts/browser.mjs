// A headless browser with WebGPU in software. Needs Playwright, like shot.mjs.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
export const launch = () =>
  chromium.launch({
    args: [
      "--enable-unsafe-webgpu",
      "--enable-features=Vulkan",
      "--use-vulkan=swiftshader",
      "--use-angle=swiftshader",
    ],
  });

/** For `addInitScript`: draws only while `window.drawing` is true, everything else runs. */
export const mute = () => {
  window.drawing = false;
  // What is dispatched before the first draw paints the surfaces, and is let through.
  let loading = true;
  for (const [pass, methods] of [
    [GPURenderPassEncoder, ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]],
    [GPUComputePassEncoder, ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]],
  ]) {
    for (const name of methods) {
      const real = pass.prototype[name];
      pass.prototype[name] = function (...args) {
        if (name.startsWith("draw")) loading = false;
        if (window.drawing || loading) real.apply(this, args);
      };
    }
  }
  const request = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (...args) {
    return (window.device = await request.apply(this, args));
  };
  const next = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (call) => {
    const { budget } = window;
    if (!budget || budget.left-- > 0) return next(call);
    // The terminal asks for frames, too: every call is kept.
    budget.held.push(call);
    budget.done();
    return 0;
  };
  // A canvas picture that is never drawn keeps the browser's compositor busy: hand out a spare one.
  const current = GPUCanvasContext.prototype.getCurrentTexture;
  const configure = GPUCanvasContext.prototype.configure;
  let config;
  let spare;
  GPUCanvasContext.prototype.configure = function (c) {
    // Another world comes with a device of its own.
    if (config?.device !== c.device) spare = undefined;
    config = c;
    configure.call(this, c);
  };
  GPUCanvasContext.prototype.getCurrentTexture = function () {
    if (window.drawing) return current.call(this);
    const { width, height } = this.canvas;
    if (spare?.width !== width || spare.height !== height)
      spare = config.device.createTexture({
        size: [width, height],
        format: config.format,
        usage: config.usage ?? GPUTextureUsage.RENDER_ATTACHMENT,
      });
    return spare;
  };
};
