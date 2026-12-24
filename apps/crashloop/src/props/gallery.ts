/**
 * All drawings on one page, or a model from close by. For the makers of props, not part of the game:
 *   node scripts/gallery.mjs out.png "draw=postit,poster" 1400x900
 *   node scripts/gallery.mjs out.png "model=duck,coffeemachine" 960x540
 */
import { addLight, createEngine, LightKind } from "@vektor/engine";
import { FINISHES, type Finish } from "./finish";
import { seeded } from "./random";
import { SAMPLES } from "./samples";
import { MODELS } from "./things";
import type { Drawing, Model } from "./types";

const params = new URLSearchParams(location.search);
const paint = (d: Drawing, density: number, seed: string): OffscreenCanvas => {
  const canvas = new OffscreenCanvas(Math.ceil(d.width * density), Math.ceil(d.height * density));
  const c = canvas.getContext("2d")!;
  c.scale(canvas.width / d.width, canvas.height / d.height);
  d.paint(c, seeded(seed), 12);
  return canvas;
};

function drawings(wanted: string): void {
  const width = Number(params.get("width") ?? 300);
  for (const [name, d] of Object.entries(SAMPLES)) {
    if (!wanted.split(",").some((w) => name.startsWith(w))) continue;
    const made = paint(d, width / d.width, name);
    const shown = document.createElement("canvas");
    [shown.width, shown.height] = [made.width, made.height];
    shown.getContext("2d")!.drawImage(made, 0, 0);
    const figure = document.createElement("figure");
    figure.append(shown, name);
    document.body.append(figure);
  }
}

async function models(names: readonly string[]): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100vw;height:100vh";
  document.body.append(canvas);
  const engine = await createEngine({ canvas, quality: { tier: "low", renderScale: 1 } });
  const { camera, environment, lights } = engine;
  Object.assign(environment, { wetness: 0, rain: 0, fogDensity: 0, exposure: 1.2 });
  environment.ambient = [0.12, 0.125, 0.14];
  const instances = new Uint32Array([0]);
  const at = (x: number, y = 0, z = 0, k = 1) => {
    const t = engine.createTransforms(1);
    t.write(new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, x, y, z, 1]));
    return t;
  };
  const made: Model[] = names.map((n) =>
    MODELS[n]!.make({ random: seeded(n), ...MODELS[n]!.sample }),
  );
  const gap = 0.15 * Math.max(...made.map((m) => m.size[0]));
  const total = made.reduce((sum, m) => sum + m.size[0] + gap, -gap);
  const tall = Math.max(...made.map((m) => m.size[1]));
  const reach = Math.max(total / 1.6, tall) * Number(params.get("zoom") ?? 1);
  let x = -total / 2;
  const materials = new Map<Finish, ReturnType<typeof engine.addMaterial>>();
  const material = (f: Finish) => {
    if (!materials.has(f)) materials.set(f, engine.addMaterial(FINISHES[f]));
    return materials.get(f)!;
  };
  made.forEach((m, i) => {
    const transforms = at(x + m.size[0] / 2);
    x += m.size[0] + gap;
    for (const [finish, mesher] of m.parts)
      engine.addBatch({
        mesh: engine.addMesh(mesher.build(40)),
        material: material(finish),
        transforms,
        instances,
      });
    for (const { mesh, drawing, finish, glow } of m.sheets) {
      const source = paint(
        drawing,
        Math.min(drawing.density ?? 2.4, 1900 / Math.max(drawing.width, drawing.height)),
        names[i]!,
      );
      const picture = engine.createPicture(source.width, source.height);
      picture.update(source);
      engine.addBatch({
        mesh: engine.addMesh(mesh),
        material: engine.addMaterial({
          ...FINISHES[finish],
          picture,
          ...(glow && { emissive: [glow, glow, glow] }),
        }),
        transforms,
        instances,
      });
    }
  });
  const ground = engine.addMaterial({ baseColor: [0.22, 0.2, 0.18], roughness: 0.7 });
  const { panel } = await import("./shapes");
  const floor = panel(40 * reach, 40 * reach);
  for (let i = 0; i < floor.vertices.length; i += 8) {
    [floor.vertices[i + 1], floor.vertices[i + 2]] = [0, -floor.vertices[i + 1]!];
    floor.vertices.set([0, 1, 0], i + 3);
  }
  engine.addBatch({ mesh: engine.addMesh(floor), material: ground, transforms: at(0), instances });
  const r = reach;
  const lamp = (px: number, py: number, pz: number, c: readonly number[]) =>
    addLight(lights, {
      kind: LightKind.point,
      position: [px * r, py * r, pz * r],
      direction: [0, -1, 0],
      color: [c[0]! * r * r, c[1]! * r * r, c[2]! * r * r],
      range: 12 * r,
      castsShadow: true,
    });
  lamp(-1.2, 2.2, 1.6, [9, 8.5, 7.8]);
  lamp(1.8, 1.4, 0.8, [2.4, 2.8, 3.6]);
  const yaw = Number(params.get("yaw") ?? 25) * (Math.PI / 180);
  const up = Number(params.get("up") ?? 0.45);
  camera.fov = 0.6;
  camera.near = 0.01;
  camera.target.set([0, tall * 0.45, 0]);
  camera.position.set([Math.sin(yaw) * 2 * r, tall * 0.45 + up * 2 * r, Math.cos(yaw) * 2 * r]);
  engine.resize(canvas.clientWidth, canvas.clientHeight);
  for (let i = 0; i < 12; i++) {
    engine.render(1 / 60);
    await engine.context.device.queue.onSubmittedWorkDone();
  }
}

const draw = params.get("draw");
if (draw !== null) drawings(draw);
const model = params.get("model");
if (model) await models(model.split(","));
document.documentElement.dataset["shot"] = "ready";
