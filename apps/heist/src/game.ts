import { addLight, createDevices, type Engine, LightKind, type MaterialId } from "@vektor/engine";
import {
  Button,
  Kind,
  Seat,
  SEAT_STRIDE,
  SEATS,
  Role,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  NODES,
} from "@vektor/heist-wasm";
import { Kit, type Part } from "./art/kit";
import { createLook, type GameParts, type Session, type Sim, solidsMesh } from "@vektor/shell";

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Writes a rotation xyzw and a position from `floats` as a matrix. */
export function pose(out: Float32Array, floats: Float32Array, rot: number, pos: number): void {
  const x = floats[rot]!;
  const y = floats[rot + 1]!;
  const z = floats[rot + 2]!;
  const w = floats[rot + 3]!;
  out[0] = 1 - 2 * (y * y + z * z);
  out[1] = 2 * (x * y + z * w);
  out[2] = 2 * (x * z - y * w);
  out[4] = 2 * (x * y - z * w);
  out[5] = 1 - 2 * (x * x + z * z);
  out[6] = 2 * (y * z + x * w);
  out[8] = 2 * (x * z + y * w);
  out[9] = 2 * (y * z - x * w);
  out[10] = 1 - 2 * (x * x + y * y);
  for (let k = 0; k < 3; k++) out[12 + k] = floats[pos + k]!;
  out[15] = 1;
}

/** A bare hall, slabs for drones and both cameras. The workstream replaces it. */
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const material = (r: number, g: number, b: number, roughness: number, opacity = 1): MaterialId =>
    engine.addMaterial({ baseColor: [r, g, b], roughness, opacity });
  const wall = material(0.5, 0.48, 0.45, 0.8);
  const steel = material(0.3, 0.31, 0.33, 0.35);
  const glass = material(0.5, 0.7, 0.75, 0.05, 0.25);
  const looks: Record<number, MaterialId> = {
    [Kind.marble]: material(0.55, 0.53, 0.5, 0.15),
    [Kind.wall]: wall,
    [Kind.steel]: steel,
    [Kind.glass]: glass,
    [Kind.pane]: glass,
    [Kind.door]: steel,
    [Kind.rack]: steel,
    [Kind.duct]: steel,
    [Kind.plinth]: wall,
    [Kind.case]: glass,
    [Kind.exhibit]: steel,
    [Kind.bench]: steel,
    [Kind.ramp]: steel,
  };
  const fixed = engine.createTransforms(1);
  fixed.write(IDENTITY);
  for (const kind of Object.values(Kind)) {
    if (import.meta.env["VITE_LAB"] && kind > Kind.wall) continue;
    const data = solidsMesh(sim.solids, (k) => k === kind);
    if (!data) continue;
    engine.addBatch({
      mesh: engine.addMesh(data),
      material: looks[kind]!,
      transforms: fixed,
      instances: new Uint32Array([0]),
    });
  }
  const slab = solidsMesh(
    new Float32Array([0, 0, 0, 0.28, 0.05, 0.28, 0, 0, 0, 1, 0, 0]),
    () => true,
  );
  const matrices = new Float32Array(SEATS * 16);
  const drones = engine.createTransforms(SEATS);
  engine.addBatch({
    mesh: engine.addMesh(slab!),
    material: material(0.05, 0.05, 0.06, 0.4),
    transforms: drones,
    instances: Uint32Array.from({ length: SEATS }, (_, i) => i),
  });
  const { environment, camera, lights } = engine;
  environment.ambient = [0.02, 0.022, 0.03];
  environment.rain = environment.wetness = 0;
  for (let i = 0; i < 4; i++) {
    addLight(lights, {
      kind: LightKind.point,
      position: [i % 2 ? 8 : -8, 5.4, i < 2 ? 6 : -6],
      direction: [0, -1, 0],
      color: [14, 13, 11],
      range: 14,
    });
  }

  const lab: string | undefined = import.meta.env["VITE_LAB"];
  if (lab) {
    const rooms = import.meta.glob<{ build(kit: Kit, sim: Sim): Part }>("./lab/*.ts");
    engine.lights.count = 0;
    const kit = new Kit(engine);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + 0.5;
      const [x, z] = [Math.sin(a) * 3.5, Math.cos(a) * 3.5];
      const d = Math.hypot(x, 3, z);
      kit.lamp({
        kind: LightKind.spot,
        position: [x, 4, z],
        direction: [-x / d, -3 / d, -z / d],
        color: i === 2 ? [30, 38, 55] : [60, 50, 38],
        range: 12,
        inner: 0.3,
        outer: 0.6,
        castsShadow: true,
      });
    }
    environment.exposure = 1.25;
    const part = (await rooms[`./lab/${lab}.ts`]!()).build(kit, sim);
    kit.flush();
    return {
      controls: () => {},
      update(frame) {
        kit.begin();
        part.update(frame);
      },
    };
  }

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
        (keys.has("Space") ? Button.up : 0) |
        (keys.has("ControlLeft") ? Button.down : 0) |
        (keys.has("KeyE") ? Button.special : 0) |
        (view.buttons & 1 ? Button.fire : 0);
      for (let i = 0; i < NODES; i++)
        if (keys.has(`Digit${i + 1}`)) out.buttons |= (i + 1) << Button.nodeShift;
      out.yaw = view.yaw;
      out.pitch = view.pitch;
    },
    update() {
      const { floats, seat } = sim;
      for (let i = 0; i < SEATS; i++) {
        const at = i * SEAT_STRIDE;
        const out = matrices.subarray(i * 16, i * 16 + 16);
        if (floats[at + Seat.role] !== Role.drone || !floats[at + Seat.alive]) out.fill(0);
        else pose(out, floats, at + Seat.rot, at + Seat.pos);
      }
      drones.write(matrices);
      const own = seat * SEAT_STRIDE;
      const flying = floats[own + Seat.role] === Role.drone;
      const yaw = still ? floats[own + Seat.yaw]! : view.yaw;
      const pitch = still ? floats[own + Seat.pitch]! : view.pitch;
      const x = -Math.sin(yaw) * Math.cos(pitch);
      const y = Math.sin(pitch);
      const z = -Math.cos(yaw) * Math.cos(pitch);
      const gun = GUNS_AT + floats[own + Seat.node]! * GUN_STRIDE;
      const from = flying ? own + Seat.pos : gun + Gun.pos;
      const back = flying ? 1.6 : 0;
      camera.target[0] = floats[from]! + x;
      camera.target[1] = floats[from + 1]! + y + (flying ? 0.35 : 0);
      camera.target[2] = floats[from + 2]! + z;
      camera.position[0] = floats[from]! - x * back;
      camera.position[1] = floats[from + 1]! - y * back + (flying ? 0.35 : 0);
      camera.position[2] = floats[from + 2]! - z * back;
    },
  };
}
