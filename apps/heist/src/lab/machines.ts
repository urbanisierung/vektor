import { LightKind } from "@vektor/engine";
import {
  Bolt,
  BOLT_STRIDE,
  BOLTS_AT,
  CueKind,
  FIRST_PANE,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  Match,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  terminals,
} from "@vektor/heist-wasm";
import { createSurfaceTextures, Cue, CUE_STRIDE, type Sim, SOLID_STRIDE } from "@vektor/shell";
import { createDrones } from "../art/drones";
import { createGlass } from "../art/glass";
import type { Kit, Part } from "../art/kit";
import { SIZES } from "../art/materials";
import { createRovers } from "../art/rovers";
import { createTerminals } from "../art/terminals";
import paint from "../art/textures.wgsl?raw";
import { createTurrets } from "../art/turrets";
import { createWeapons } from "../art/weapons";

/** A drone at `pos` with yaw, then pitch, then roll. */
function drone(
  floats: Float32Array,
  seat: number,
  pos: readonly number[],
  yaw: number,
  pitch = 0,
  roll = 0,
  more: Partial<Record<"health" | "cloaked" | "alive" | "stunned" | "vx", number>> = {},
): void {
  const at = seat * SEAT_STRIDE;
  floats[at + Seat.role] = Role.drone;
  floats[at + Seat.alive] = more.alive ?? 1;
  floats.set(pos, at + Seat.pos);
  const [cy, sy] = [Math.cos(yaw / 2), Math.sin(yaw / 2)];
  const [cp, sp] = [Math.cos(pitch / 2), Math.sin(pitch / 2)];
  const [cr, sr] = [Math.cos(roll / 2), Math.sin(roll / 2)];
  floats.set(
    [
      cy * sp * cr + sy * cp * sr,
      sy * cp * cr - cy * sp * sr,
      cy * cp * sr - sy * sp * cr,
      cy * cp * cr + sy * sp * sr,
    ],
    at + Seat.rot,
  );
  floats[at + Seat.vel] = more.vx ?? 0;
  floats[at + Seat.health] = more.health ?? 1;
  floats[at + Seat.cloaked] = more.cloaked ?? 0;
  floats[at + Seat.stunned] = more.stunned ?? 0;
}

/** Panes of the lab: one front, one behind to break, and a case on a plinth. */
function panes(): Float32Array<ArrayBuffer> {
  const solids = new Float32Array((FIRST_PANE + 46) * SOLID_STRIDE);
  const put = (i: number, at: number[], half: number[], kind: number): void =>
    solids.set([...at, ...half, 0, 0, 0, 1, kind, 255], i * SOLID_STRIDE);
  put(FIRST_PANE, [-4, 1.25, -2], [0.02, 1.25, 0.95], 4);
  put(FIRST_PANE + 1, [-4, 1.25, 0.1], [0.02, 1.25, 0.95], 4);
  put(FIRST_PANE + 22, [3.6, 1.4, -0.6], [0.5, 0.5, 0.5], 9);
  return solids;
}

/**
 * Every machine around the origin, fed with made-up values. In the query: `fire` shows a shot,
 * `emp` a flying EMP, `burst`, `crash`, `stun` and `ping` their effects, `break` breaks the panes,
 * `age` frames before the still.
 */
export function build(kit: Kit, sim: Sim): Part {
  const { engine } = kit;
  engine.setMaterialTextures(createSurfaceTextures(engine.context.device, paint, SIZES, 1024));
  const params = new URLSearchParams(location.search);
  const floats = new Float32Array(sim.floats.length);
  const words = new Uint32Array(sim.words.length);
  const cues = new Float32Array(sim.cues.length);
  const solids = panes();
  const fake: Sim = {
    ...sim,
    floats,
    words,
    cues,
    solids,
    solidCount: solids.length / SOLID_STRIDE,
    seat: 0,
    view: () => {},
  };

  // The room's lamps, turned down to a museum at night.
  const lamps = engine.lights.data;
  const dim = Number(params.get("light") ?? 0.22);
  for (let i = 0; i < engine.lights.count; i++)
    for (let c = 4; c < 7; c++) lamps[i * 16 + c]! *= dim;
  engine.environment.exposure = 1.3;
  kit.lamp({
    kind: LightKind.spot,
    position: [0.6, 3, 1.6],
    direction: [-0.17, -0.8, -0.57],
    color: [9, 8.6, 8],
    range: 8,
    inner: 0.5,
    outer: 0.9,
    castsShadow: true,
  });
  kit.lamp({
    kind: LightKind.spot,
    position: [-1.5, 2.6, -2],
    direction: [0.45, -0.6, 0.66],
    color: [3, 5, 9],
    range: 8,
    inner: 0.5,
    outer: 1,
  });

  const solo = params.get("only") === "drone";
  if (solo) drone(floats, 0, [0, 1.2, 0], 0);
  else {
    drone(floats, 0, [0, 1.2, 0], 0);
    drone(floats, 1, [-0.8, 1.35, -0.3], Math.PI + 0.5, -0.25, 0.2, { vx: 4 });
    drone(floats, 2, [0.85, 1.3, -0.2], -0.7, 0.05, -0.1, { health: 0.2 });
    drone(floats, 3, [0.3, 1.75, -0.8], 2.8, 0, 0, { cloaked: 1 });
    drone(floats, 4, [-0.5, 0.06, 0.6], 2.2, 0, 0, { alive: 0, health: 0 });
    drone(floats, 5, [-0.3, 1.75, -0.7], 3.6, 0, 0, { stunned: params.has("stun") ? 1 : 0 });
  }

  const rover = (i: number, x: number, z: number, yaw: number, operator: number) => {
    const at = ROVERS_AT + i * ROVER_STRIDE;
    floats.set([x, 0.34, z], at + Rover.pos);
    floats.set([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], at + Rover.rot);
    floats.set([0.25, 0.25, 0.25, 0.25], at + Rover.wheels);
    const gun = GUNS_AT + (8 + i) * GUN_STRIDE;
    floats.set([x, 0.68, z], gun + Gun.pos);
    floats[gun + Gun.yaw] = yaw - 0.3;
    floats[gun + Gun.pitch] = 0.05;
    floats[gun + Gun.operator] = operator;
    floats[gun + Gun.emp] = 1;
    floats.set([x - Math.sin(yaw - 0.3) * 2, 0.78, z - Math.cos(yaw - 0.3) * 2], gun + Gun.end);
  };
  if (!solo) {
    rover(0, 1.5, 0.1, Math.PI - 0.75, 1);
    rover(1, -1.6, -0.6, Math.PI + 2.2, 0);
  }
  const turret = (i: number, pos: number[], yaw: number, pitch: number, operator: number) => {
    const at = GUNS_AT + i * GUN_STRIDE;
    floats.set(pos, at + Gun.pos);
    floats[at + Gun.yaw] = yaw;
    floats[at + Gun.pitch] = pitch;
    floats[at + Gun.operator] = operator;
    floats[at + Gun.emp] = 1;
    floats.set([0.4, 0.02, 0.9], at + Gun.end);
  };
  if (!solo) {
    turret(0, [-1.1, 2.3, -0.8], Math.PI + 0.75, -0.5, 1);
    turret(1, [1.3, 2.3, -0.9], Math.PI - 0.9, -0.45, 0);
    if (params.has("emp")) {
      floats[BOLTS_AT + Bolt.from] = 1;
      floats.set([-0.2, 1.5, 0.1], BOLTS_AT + Bolt.pos);
      floats.set([0.7, -0.35, 0.62], BOLTS_AT + Bolt.dir);
      floats[BOLTS_AT + BOLT_STRIDE] = 0;
    }
  }
  words.set([45, 0, 100, 7, 80], Match.terminals);

  const parts = [
    createDrones(kit, fake),
    createGlass(kit, fake),
    createRovers(kit, fake),
    createTurrets(kit, fake),
    createTerminals(kit, fake),
    createWeapons(kit, fake),
  ];
  // Stands for the plinth under the case, and frames for the panes.
  kit.mesh(kit.materials.darkMarble, 255).box([3.6, 0.45, -0.6], [0.55, 0.45, 0.55], 0.01);

  // The first terminal stands outside the lab's walls: a floor and a lamp of its own.
  kit.mesh(kit.materials.darkMarble, 255).box([-18.5, -0.2, -8], [2.2, 0.2, 3]);
  kit.lamp({
    kind: LightKind.spot,
    position: [-18.6, 3.2, -6.4],
    direction: [0.3, -0.83, -0.47],
    color: [8, 8, 9],
    range: 7,
    inner: 0.5,
    outer: 0.9,
    castsShadow: true,
  });

  const ticks = Number(params.get("ticks") ?? 30);
  // The effects start this many frames before the still.
  const start = ticks - Number(params.get("age") ?? 4);
  let frames = 0;
  let count = 0;
  const cue = (kind: number, seat: number, pos: readonly number[], dir = [0, 0, 0]) => {
    const o = count++ * CUE_STRIDE;
    cues[o + Cue.kind] = kind;
    cues[o + Cue.seat] = seat;
    cues.set(pos, o + Cue.pos);
    cues.set(dir, o + Cue.dir);
    cues[o + Cue.strength] = 1;
  };
  return {
    update(frame) {
      frames++;
      count = 0;
      const now = frames === start;
      floats[GUNS_AT + Gun.shots] = params.has("fire") && frames >= ticks - 1 ? 1 : 0;
      floats[GUNS_AT + 8 * GUN_STRIDE + Gun.shots] = floats[GUNS_AT + Gun.shots]!;
      floats[GUNS_AT + Gun.charge] = params.has("charge") ? 0.8 : 0;
      words[Match.terminals] = frames > 4 ? 45 : 44;
      if (now && params.has("break")) {
        words[Match.panes] = 1 | (1 << 22);
        cue(CueKind.glass, 0, [-4, 1.25, -2], [1, -0.1, 0.15]);
        cue(CueKind.glass, 22, [3.6, 1.4, -0.6]);
      }
      if (now && params.has("burst")) cue(CueKind.empBurst, 0, [0.6, 1.4, 0.5]);
      if (now && params.has("crash")) cue(CueKind.crash, 2, [0.85, 1.3, -0.2]);
      if (now && params.has("hit")) cue(CueKind.hit, 1, [-0.8, 1.35, -0.3]);
      if (now && params.has("ping")) {
        cue(CueKind.ping, 0, terminals[0]!);
        cue(CueKind.escape, 1, [0.4, 1, 0.6]);
      }
      const faked = { ...frame, sim: fake, cues: count };
      for (const part of parts) part.update(faked);
    },
  };
}
