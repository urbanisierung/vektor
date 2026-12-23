import { type Camera, createDevices, type Engine, type MaterialId } from "@vektor/engine";
import { createLook, type GameParts, type Session, type Sim, solidsMesh } from "@vektor/shell";
import { Button, Kind, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** The first-person camera of the runner at `own` in `floats`. */
export function eye(
  camera: Pick<Camera, "position" | "target">,
  floats: Float32Array,
  own: number,
  yaw: number,
  pitch: number,
): void {
  const { position, target } = camera;
  for (let k = 0; k < 3; k++) position[k] = floats[own + Runner.pos + k]!;
  position[1]! += floats[own + Runner.height]! - 0.15;
  target[0] = position[0]! - Math.sin(yaw) * Math.cos(pitch);
  target[1] = position[1]! + Math.sin(pitch);
  target[2] = position[2]! - Math.cos(yaw) * Math.cos(pitch);
}

/** A bare courtyard, boxes for runners and the first-person camera. The workstream replaces it. */
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const material = (r: number, g: number, b: number, opacity = 1): MaterialId =>
    engine.addMaterial({ baseColor: [r, g, b], roughness: 0.85, opacity });
  const look: Record<number, MaterialId> = {
    [Kind.plaza]: material(0.3, 0.29, 0.27),
    [Kind.concrete]: material(0.42, 0.41, 0.39),
    [Kind.steel]: material(0.12, 0.13, 0.14),
    [Kind.glass]: material(0.6, 0.75, 0.75, 0.3),
  };
  const fixed = engine.createTransforms(1);
  fixed.write(IDENTITY);
  for (const kind of Object.values(Kind)) {
    const data = solidsMesh(sim.solids, (k) => k === kind);
    if (!data) continue;
    engine.addBatch({
      mesh: engine.addMesh(data),
      material: look[kind]!,
      transforms: fixed,
      instances: new Uint32Array([0]),
    });
  }
  const unit = solidsMesh(
    new Float32Array([0, 0.9, 0, 0.3, 0.9, 0.2, 0, 0, 0, 1, 0, 0]),
    () => true,
  );
  const matrices = new Float32Array(SEATS * 16);
  const bodies = engine.createTransforms(SEATS);
  engine.addBatch({
    mesh: engine.addMesh(unit!),
    material: material(0.8, 0.35, 0.1),
    transforms: bodies,
    instances: Uint32Array.from({ length: SEATS }, (_, i) => i),
  });
  const { environment, camera } = engine;
  environment.ambient = [0.5, 0.55, 0.65];
  environment.rain = environment.wetness = 0;
  environment.fogDensity = 0.001;

  const devices = createDevices();
  const canvas = document.getElementById("view")!;
  const view = createLook(canvas, (locked) => (session.paused = !locked));
  if (!still) canvas.addEventListener("click", () => view.lock());
  session.online = true;

  return {
    controls(out) {
      const { keys } = devices;
      out.x = +keys.has("KeyD") - +keys.has("KeyA");
      out.y = +keys.has("KeyW") - +keys.has("KeyS");
      out.buttons =
        (keys.has("Space") ? Button.jump : 0) | (keys.has("ControlLeft") ? Button.crouch : 0);
      out.yaw = view.yaw;
      out.pitch = view.pitch;
    },
    update() {
      const { floats, seat } = sim;
      for (let i = 0; i < SEATS; i++) {
        const at = i * RUNNER_STRIDE;
        const out = matrices.subarray(i * 16, i * 16 + 16);
        out.fill(0);
        if (!floats[at + Runner.active] || i === seat) continue;
        const yaw = floats[at + Runner.yaw]!;
        out[0] = out[10] = Math.cos(yaw);
        out[8] = Math.sin(yaw);
        out[2] = -out[8]!;
        out[5] = out[15] = 1;
        for (let k = 0; k < 3; k++) out[12 + k] = floats[at + Runner.pos + k]!;
      }
      bodies.write(matrices);
      const own = seat * RUNNER_STRIDE;
      const yaw = still ? floats[own + Runner.yaw]! : view.yaw;
      const pitch = still ? floats[own + Runner.pitch]! : view.pitch;
      eye(camera, floats, own, yaw, pitch);
    },
  };
}
