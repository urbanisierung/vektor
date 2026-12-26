/** Two television helicopters: one waits on its pad, the other one follows the leader. */
import { type Engine, PaneLook } from "@vektor/engine";
import { Car, CAR_STRIDE, Word } from "@vektor/formula-wasm";
import { Mesher } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { heightAt } from "./ground";
import type { Placed } from "./index";
import { ROTOR } from "./models/paddock";

/** Metres over the ground, beside the leader, and how quickly it comes along, per second. */
const HIGH = 62;
const BESIDE = 75;
const FOLLOWS = 0.55;
const FASTEST = 75;

function rotor(engine: Engine, parked: Float32Array<ArrayBuffer>): void {
  const blades = new Mesher();
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + (i * Math.PI) / 2;
    const r = ROTOR.radius / 2;
    blades.box([Math.sin(a) * r, ROTOR.y, Math.cos(a) * r], [0.14, 0.02, r - 0.2], 0, a);
  }
  const transforms = engine.createTransforms(1);
  transforms.write(parked);
  engine.addBatch({
    mesh: engine.addMesh(blades.build()),
    material: engine.addMaterial({ baseColor: [0.03, 0.03, 0.034], roughness: 0.5 }),
    transforms,
    instances: new Uint32Array([0]),
    far: 600,
  });
}

export function createHelicopter(stage: Stage, placed: Placed | undefined): Part {
  const { engine, sim, still } = stage;
  const ground = stage.ground;
  if (!placed || !ground) return { update() {} };
  const { transforms, matrices } = placed;
  rotor(engine, matrices.slice(0, 16));
  const n = 32;
  const vertices = new Float32Array((n + 1) * 2 * 8);
  const indices: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const u of [0, 1])
      vertices.set(
        [
          Math.cos(a) * u * ROTOR.radius,
          ROTOR.y,
          Math.sin(a) * u * ROTOR.radius,
          0,
          1,
          0,
          u,
          i / n,
        ],
        (i * 2 + u) * 8,
      );
    if (i < n) indices.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3);
  }
  const pane = engine.addPane({
    kind: "blades",
    mesh: { vertices, indices: new Uint32Array(indices) },
  });
  const { look } = pane;
  look.set([0.03, 0.03, 0.035], PaneLook.color);
  look[PaneLook.opacity] = 0.5;
  look[PaneLook.speed] = 6;
  look[PaneLook.worn] = 0.055;
  look[PaneLook.inside] = 4;

  const at = [0, 0, 0];
  const speed = [0, 0, 0];
  let yaw = 0;
  let begun = false;
  return {
    update(dt, time) {
      const { floats, words } = sim;
      const o = words[Word.order]! * CAR_STRIDE;
      const [x, z] = [floats[o]!, floats[o + 2]!];
      const [vx, vz] = [floats[o + Car.vel]!, floats[o + Car.vel + 2]!];
      // Towards the middle of the circuit, a little ahead, and never quite still.
      const out = Math.hypot(x, z) || 1;
      const wx = x - (x / out) * BESIDE + vx * 0.8 + Math.sin(time * 0.21) * 9;
      const wz = z - (z / out) * BESIDE + vz * 0.8 + Math.cos(time * 0.17) * 9;
      const wy =
        Math.max(heightAt(ground, wx, wz), floats[o + 1]!) + HIGH + Math.sin(time * 0.3) * 3;
      if (!begun || still) {
        begun = true;
        at[0] = wx;
        at[1] = wy;
        at[2] = wz;
        speed.fill(0);
      }
      const goal = [wx, wy, wz];
      for (let k = 0; k < 3; k++) {
        const want = Math.max(-FASTEST, Math.min(FASTEST, (goal[k]! - at[k]!) * FOLLOWS));
        speed[k] = speed[k]! + (want - speed[k]!) * Math.min(1, dt * 1.6);
        at[k] = at[k]! + speed[k]! * dt;
      }
      // The camera ball is under the nose, so the nose points past the car, and it leans into its way.
      const face = Math.atan2(-(x - at[0]!), -(z - at[2]!)) + 0.5;
      const turn = Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw));
      yaw += turn * (still ? 1 : Math.min(1, dt * 0.9));
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      const ahead = -(speed[0]! * s + speed[2]! * c);
      const right = speed[0]! * c - speed[2]! * s;
      // Nose down is a turn about x to the negative, a lean to the right one about z.
      const [cp, sp] = [Math.cos(-ahead * 0.005), Math.sin(-ahead * 0.005)];
      const [cr, sr] = [Math.cos(-right * 0.006), Math.sin(-right * 0.006)];
      const m = matrices;
      // Yaw, then pitch, then roll.
      m[16] = c * cr + s * sp * sr;
      m[17] = cp * sr;
      m[18] = -s * cr + c * sp * sr;
      m[20] = -c * sr + s * sp * cr;
      m[21] = cp * cr;
      m[22] = s * sr + c * sp * cr;
      m[24] = s * cp;
      m[25] = -sp;
      m[26] = c * cp;
      m[28] = at[0]!;
      m[29] = at[1]!;
      m[30] = at[2]!;
      transforms.write(m);
      for (let i = 0; i < 16; i++) pane.matrix[i] = m[16 + i]!;
      look[PaneLook.mirrored] = (time * 6 * Math.PI * 2) % (Math.PI * 2);
      const e = engine.camera.position;
      pane.visible = Math.hypot(at[0]! - e[0]!, at[1]! - e[1]!, at[2]! - e[2]!) < 700;
    },
  };
}
