import {
  MAX_HEAT,
  type Engine,
  type Environment,
  type Feature,
  type Frame,
  type Lens,
  type Quality,
  type Slot,
  SLOTS,
  type Stats,
  type Tier,
} from "../api";
import { isWebKit, requestDevice } from "../gpu/device";
import { createFramePace, paceOf } from "../gpu/pace";
import { compileAside } from "../gpu/pipelines";
import { createSurface } from "../gpu/surface";
import { createTimestamps } from "../gpu/timestamps";
import { createLights } from "../lights";
import { createOutdoor } from "../outdoor";
import { createBreath } from "../outdoor/breath";
import { createFall } from "../outdoor/fall";
import { loadParts, need, type Part } from "../parts";
import { createParticles } from "../particles";
import { isPhone } from "../phone";
import { createPost } from "../post";
import { createScreenSpace } from "../screen";
import { createDaylight } from "./daylight";
import { createBeams } from "./beams";
import { createFloodAir } from "./floodair";
import { createFloodLight, createFloods } from "./floods";
import { commonFor, createGlobals } from "./globals";
import { createImpostors } from "./impostor";
import { createLightGrid } from "./lightgrid";
import { MIRROR_SCALE } from "./mirror";
import { qualityFor } from "./quality";
import { createScene } from "./scene";
import { createShadowResources, createShadows } from "./shadows";
import { createSky } from "./sky";
import { createSun } from "./sun";
import { measureSun } from "./sunprobe";
import { createVolume } from "./volume";
import { createSight } from "./sight";
import { createTargets, type OwnedTargets } from "./targets";

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  quality?: Partial<Quality>;
  /**
   * The large parts that the scene needs; the others are not even downloaded. Default: all of them. A small scene saves
   * 120 kB (gzip) with `[]`. What belongs to a part that is missing throws and says which one it is.
   */
  parts?: readonly Part[];
  /** Room for `Picture`s, in pages of 2048 x 2048 texels (21 MiB each) by tier. Default 1 to 4. */
  picturePages?: Readonly<Record<Tier, number>>;
  /**
   * All work of the first frames at once, whatever it takes: for stills, which then show the same on every computer.
   * Otherwise shadow maps and reflections come bit by bit, so that the computer stays usable.
   */
  still?: boolean;
  /** The GPU device is gone and nothing more will be drawn. Default: a message over the canvas. */
  onLost?: (message: string, why: string) => void;
  /** The GPU refused something: a shader, a pipeline, a pass. The picture may be black. */
  onError?: (message: string) => void;
}

/** The first slot whose passes sample the depth they test. */
const AFTER_OPAQUE: Slot = "composite";
/**
 * WebKit on a Mac: its queue has died, `device.lost` says nothing, and every frame from now on stays black (Deck 9,
 * 2026-12-28).
 */
const NO_ENCODER = /CommandEncoder is null/;
const LOST = "The graphics device was lost. Reload the page.";

function showMessage(canvas: HTMLCanvasElement, message: string): void {
  const box = document.createElement("div");
  box.role = "alert";
  box.textContent = message;
  box.style.cssText =
    "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:10;" +
    "padding:1em 1.5em;border-radius:6px;background:#151a22;color:#fff;font:16px/1.5 system-ui,sans-serif;text-align:center";
  canvas.after(box);
}

export async function createEngine({
  canvas,
  quality: wanted,
  parts: wantedParts,
  picturePages,
  still = false,
  onLost = (message) => showMessage(canvas, message),
  onError,
}: EngineOptions): Promise<Engine> {
  const loading = loadParts(wantedParts);
  loading.catch(() => {}); // heard below, once the device is there
  const device = await requestDevice();
  const parts = await loading;
  const webkit = isWebKit(navigator.userAgent);
  // Not in Safari: a module lives there until its pipeline is ready, and all at once are too much for a phone.
  const compiled = webkit ? null : compileAside(device);
  const start = paceOf(device);
  const pace = createFramePace(device.queue, still);
  let held = false;
  const share = (): number => pace.share;
  let lost = false;
  let closed = false;
  void device.lost.then(({ reason, message }) => {
    // Our own destroy(), but not by its reason: an iPhone that takes the graphics away says "destroyed", too.
    if (closed) return;
    lost = true;
    console.warn(`WebGPU device lost: ${reason} ${message}`);
    onLost(LOST, `${reason} ${message}`.trim());
  });
  const outputFormat = navigator.gpu.getPreferredCanvasFormat();
  // Before all pipelines: they keep Safari's GPU process busy.
  const gone = (why: string): void => {
    if (closed || lost) return;
    lost = true;
    onLost(LOST, why);
  };
  const surface = createSurface(canvas, device, outputFormat, (why) => gone(`canvas: ${why}`));
  device.addEventListener("uncapturederror", (e) => {
    console.error(e.error.message);
    if (webkit && NO_ENCODER.test(e.error.message)) return gone(e.error.message);
    if (!surface.heard(e.error.message)) onError?.(e.error.message);
  });

  const quality = { ...qualityFor(wanted?.tier ?? (isPhone() ? "phone" : "high")), ...wanted };
  const environment: Environment = {
    sun: { direction: [0, 1, 0], color: [0, 0, 0] },
    sky: 0,
    ambient: [0.02, 0.024, 0.03],
    fogColor: [0.02, 0.025, 0.035],
    fogDensity: 0,
    exposure: 1,
    wetness: 0,
    rain: 0,
    night: 0,
    lamps: 0,
    clouds: 0.35,
    drift: [0, 0],
    mist: { density: 0, height: 0, depth: 10 },
    wind: [2, 1],
    air: null,
  };
  const daylight = createDaylight(device);
  const common = commonFor(quality.tier === "phone");
  const floodLight = createFloodLight(device, daylight);
  const stadium = (): boolean => floodLight.desc !== null;
  const shadowResources = createShadowResources(device, quality);
  const globals = createGlobals(device, shadowResources, daylight);
  const context = {
    device,
    outputFormat,
    quality,
    environment,
    globalsLayout: globals.layout,
    common,
  };
  const stats: Stats = {
    drawCalls: 0,
    culled: 0,
    rooms: 0,
    lamps: 0,
    triangles: 0,
    gpu: new Map(),
    gpuFrame: new Map(),
    gpuFrames: 0,
    gpuSpan: 0,
  };
  const lights = createLights();
  const camera = {
    position: new Float32Array([0, 2, 6]),
    target: new Float32Array([0, 1, 0]),
    up: new Float32Array([0, 1, 0]),
    fov: 1.05,
    near: 0.1,
    roll: 0,
  };

  const lens: Lens = {
    focus: 0,
    aperture: 0,
    shutter: 0,
    speed: 1,
    rush: 0,
    heat: new Float32Array(MAX_HEAT * 4),
    heats: 0,
    cut: false,
    shade: [0, 0, 0],
    lit: [0, 0, 0],
    contrast: 0,
    saturation: 0,
  };

  const sight = createSight(camera, lights, stats, MIRROR_SCALE[quality.tier] > 0);
  const beams = createBeams(context);
  const sky = createSky(context, daylight, camera, lens);
  const scene = createScene(
    context,
    stats,
    camera,
    globals,
    sight,
    beams.drawMirrored,
    sky,
    () => sky.version + volume.version,
    picturePages?.[quality.tier],
    share,
  );
  const floods = createFloods(context, floodLight, scene, stats);
  const sun = createSun(context, daylight, scene, camera, stats, () => outdoor.ground, sky, floods);
  const volume = createVolume(context, daylight, scene, stats);
  const shadows = createShadows(
    context,
    shadowResources,
    scene,
    lights,
    camera,
    globals.box,
    stats,
    sight,
    () => floodLight.desc,
    share,
  );
  const particles = createParticles(context, stadium, camera);
  const impostors = createImpostors(context, scene, stats);
  const bend = new Float32Array(4); // who walks through the grass
  const panes = parts.panes?.createPanes(context, stats);
  const nets = parts.pitch?.createNets(context, stats);
  const outdoor = createOutdoor(parts, context, scene, camera, particles.effects, stats, bend);
  const clouds = parts.clouds?.createClouds(context, daylight, sky, camera, () => sun.city, lens);
  const [stadiumAir, glare] = createFloodAir(context, floodLight) as [Feature, Feature];
  const overlay = parts.overlay?.createOverlay(context);
  // In this order within a slot: the shadow maps need this frame's geometry, the grid needs them.
  const all: (Feature | undefined)[] = [
    outdoor.feature, // first: it moves what the scene uploads
    clouds?.feature, // over the water, under the glass
    scene.feature,
    sun.feature,
    floods.feature, // in the layers behind the sun's
    clouds?.shade,
    sky.feature,
    volume.feature,
    shadows.feature,
    createLightGrid(device, common, globals.buffers, shadowResources, shadows),
    ...createScreenSpace(context, lens, stadium),
    stadiumAir,
    nets?.feature,
    panes?.feature, // over the scene's glass
    beams.feature, // over the glass, under the particles
    createBreath(context, floodLight),
    createFall(context, camera, floodLight),
    particles.feature,
    glare,
    ...createPost(context, lens, camera),
    overlay?.feature, // over the finished picture
  ];
  const features = all.filter((feature) => feature !== undefined);

  let targets: OwnedTargets | undefined;
  let index = 0;
  let time = 0;
  const timestamps = createTimestamps(device, stats);
  // Reused every frame.
  let frame: { -readonly [K in keyof Frame]: Frame[K] } | undefined;

  const scaled = (pixels: number): number => Math.max(1, Math.round(pixels * quality.renderScale));
  const rebuild = (): void => {
    targets?.destroy();
    targets = createTargets(device, scaled(canvas.width), scaled(canvas.height), canvas, quality);
    for (const f of features) f.resize?.(targets);
  };

  /** Asks for the pipelines that the next frame needs. */
  const warm = (): void => {
    if (!targets || lost) return;
    if (environment.air) need(clouds, "clouds", "Environment.air");
    sun.prepare();
    sky.feature.warm!(); // clouds.ts wants its noise
    volume.prepare(sky.version, floods.version());
    for (const f of features) f.warm?.();
  };
  const ready = async (): Promise<void> => {
    await start.settled();
    if (!compiled) return;
    // Twice: what a game loads meanwhile may need others.
    for (let round = 0; round < 2; round++) {
      warm();
      await compiled();
    }
    await start.settled();
  };

  return {
    context,
    camera,
    lights,
    environment,
    effects: particles.effects,
    beams: beams.beams,
    lens,
    stats,
    addMesh: (data) => scene.addMesh(data),
    reserveMeshes: scene.reserveMeshes,
    addMaterial: scene.addMaterial,
    createPicture: scene.createPicture,
    setPictureDetails: scene.setPictureDetails,
    setPicture: scene.setPicture,
    createTransforms: scene.createTransforms,
    addBatch: scene.addBatch,
    removeBatch: scene.removeBatch,
    removeMesh: scene.removeMesh,
    addImpostor: impostors.add,
    setMaterialTextures: scene.setMaterialTextures,
    setReflectionProbes: scene.setReflectionProbes,
    setLightVolume: volume.set,
    setMirror: scene.setMirror,
    setRooms(rooms, portals) {
      sight.reset();
      return sight.rooms.set(rooms, portals);
    },
    setFloods(desc) {
      if (desc) for (const feature of features) feature.prepare?.();
      return floodLight.set(desc);
    },
    get floods() {
      return floodLight.floods;
    },
    ...outdoor.calls,
    bend,
    addPane: (desc) => need(panes, "panes", "addPane").add(desc),
    addNet: (desc) => need(nets, "pitch", "addNet").add(desc),
    addOverlay: (capacity) => need(overlay, "overlay", "addOverlay").add(capacity),
    get overlayField() {
      return need(overlay, "overlay", "overlayField").field;
    },
    resize(width, height) {
      const most = device.limits.maxTextureDimension2D;
      surface.resize(Math.max(1, Math.min(width, most)), Math.max(1, Math.min(height, most)));
      rebuild();
    },
    setRenderScale(scale) {
      quality.renderScale = scale;
      if (!targets) return; // the first resize uses it
      if (scaled(canvas.width) !== targets.width || scaled(canvas.height) !== targets.height)
        rebuild();
    },
    ready,
    work: start.work,
    get busy() {
      return lost || held || pace.busy;
    },
    get late() {
      return Math.max(pace.late, start.late);
    },
    get took() {
      return pace.took;
    },
    get unfinished() {
      return index === 0 || shadows.waiting || scene.waiting();
    },
    hold(value) {
      held = value;
      start.hold(value);
    },
    render(dt) {
      if (!targets || lost || held) return;
      const output = surface.view();
      if (!output) return;
      time += dt;
      stats.drawCalls = 0;
      sun.prepare();
      sky.prepare();
      volume.prepare(sky.version, floods.version());
      sight.update(targets.width, targets.height, scene.upcomingProbe());
      globals.write(camera, environment, lights, targets, { index, time, dt }, quality.taa, sight);
      let encoder = device.createCommandEncoder();
      frame ??= {
        encoder,
        globals: globals.group,
        targets,
        output,
        index,
        dt,
        time,
        timestamps: timestamps.pass,
      };
      frame.encoder = encoder;
      frame.globals = globals.group;
      frame.targets = targets;
      frame.output = output;
      frame.index = index;
      frame.dt = dt;
      frame.time = time;
      for (const slot of SLOTS) {
        if (slot === AFTER_OPAQUE && targets.sampledDepth !== targets.depth)
          encoder.copyTextureToTexture(
            { texture: targets.depth },
            { texture: targets.sampledDepth },
            targets.depth, // as large
          );
        for (const f of features) f.passes[slot]?.(frame);
        // Not in Safari, which stumbles over many submits under way.
        if (webkit || !pace.pieces) continue;
        device.queue.submit([encoder.finish()]);
        frame.encoder = encoder = device.createCommandEncoder();
      }
      daylight.upload();
      timestamps.resolve(encoder);
      device.queue.submit([encoder.finish()]);
      pace.submitted();
      timestamps.read();
      index++;
      lens.cut = false;
    },
    measureSun: (points) => measureSun(context, globals.group, points),
    destroy() {
      closed = true;
      for (const f of features) f.destroy?.();
      impostors.destroy();
      timestamps.destroy();
      targets?.destroy();
      globals.destroy();
      daylight.destroy();
      floodLight.destroy();
      shadowResources.destroy();
      device.destroy();
    },
  };
}
