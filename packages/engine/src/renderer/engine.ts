import {
  type Engine,
  type Environment,
  type Feature,
  type Quality,
  SLOTS,
  type Stats,
} from "../api";
import { requestDevice } from "../gpu/device";
import { createLights } from "../lights";
import { createParticles } from "../particles";
import { createPost } from "../post";
import { createScreenSpace } from "../screen";
import { common, createGlobals } from "./globals";
import { qualityFor } from "./quality";
import { createScene } from "./scene";
import { createTargets, type OwnedTargets } from "./targets";

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  quality?: Partial<Quality>;
}

export async function createEngine({ canvas, quality: wanted }: EngineOptions): Promise<Engine> {
  const device = await requestDevice();
  device.addEventListener("uncapturederror", (e) => console.error(e.error.message));
  const surface = canvas.getContext("webgpu");
  if (!surface) throw new Error("The canvas has no WebGPU context.");
  const outputFormat = navigator.gpu.getPreferredCanvasFormat();
  surface.configure({ device, format: outputFormat });

  const quality = { ...qualityFor(wanted?.tier ?? "high"), ...wanted };
  const environment: Environment = {
    ambient: [0.02, 0.024, 0.03],
    fogColor: [0.02, 0.025, 0.035],
    fogDensity: 0.01,
    exposure: 1,
    wetness: 1,
    rain: 1,
  };
  const globals = createGlobals(device);
  const context = {
    device,
    outputFormat,
    quality,
    environment,
    globalsLayout: globals.layout,
    common,
  };
  const stats: Stats = { drawCalls: 0, gpu: new Map() };
  const lights = createLights();
  const camera = {
    position: new Float32Array([0, 2, 6]),
    target: new Float32Array([0, 1, 0]),
    fov: 1.05,
    near: 0.1,
    roll: 0,
  };

  const scene = createScene(context, stats);
  const particles = createParticles(context);
  const features: Feature[] = [
    scene.feature,
    ...createScreenSpace(context),
    particles.feature,
    ...createPost(context),
  ];

  let targets: OwnedTargets | undefined;
  let index = 0;
  let time = 0;

  return {
    context,
    camera,
    lights,
    environment,
    effects: particles.effects,
    stats,
    addMesh: scene.addMesh,
    addMaterial: scene.addMaterial,
    createTransforms: scene.createTransforms,
    addBatch: scene.addBatch,
    setMaterialTextures() {}, // ws/render
    resize(width, height) {
      canvas.width = Math.max(1, Math.min(width, device.limits.maxTextureDimension2D));
      canvas.height = Math.max(1, Math.min(height, device.limits.maxTextureDimension2D));
      targets?.destroy();
      targets = createTargets(
        device,
        Math.max(1, Math.round(canvas.width * quality.renderScale)),
        Math.max(1, Math.round(canvas.height * quality.renderScale)),
      );
      for (const f of features) f.resize?.(targets);
    },
    render(dt) {
      if (!targets) return;
      time += dt;
      globals.write(camera, environment, lights, targets, { index, time, dt });
      const encoder = device.createCommandEncoder();
      const frame = {
        encoder,
        globals: globals.group,
        targets,
        output: surface.getCurrentTexture().createView(),
        index,
        dt,
        time,
        timestamps: () => ({}), // ws/render
      };
      for (const slot of SLOTS) for (const f of features) f.passes[slot]?.(frame);
      device.queue.submit([encoder.finish()]);
      index++;
    },
    destroy() {
      for (const f of features) f.destroy?.();
      targets?.destroy();
      globals.destroy();
      device.destroy();
    },
  };
}
