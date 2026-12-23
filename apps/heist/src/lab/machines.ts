import { LightKind } from "@vektor/engine";
import {
  Match,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  TERMINALS,
  TERMINALS_AT,
  Turret,
  TURRET_STRIDE,
  TURRETS_AT,
} from "@vektor/heist-wasm";
import type { Sim } from "@vektor/shell";
import { createDrones } from "../art/drones";
import type { Kit, Part } from "../art/kit";
import { createRovers } from "../art/rovers";
import { createTerminals } from "../art/terminals";
import { createTurrets } from "../art/turrets";

/** Every machine around the origin, fed with made-up values. */
export function build(kit: Kit, sim: Sim): Part {
  const floats = new Float32Array(sim.floats.length);
  const words = new Uint32Array(sim.words.length);
  const fake: Sim = { ...sim, floats, words, view: () => {} };

  const drone = (
    seat: number,
    pos: readonly number[],
    yaw: number,
    pitch: number,
    roll: number,
    more: { health?: number; cloaked?: number; alive?: number; stunned?: number; vx?: number },
  ): void => {
    const at = seat * SEAT_STRIDE;
    floats[at + Seat.role] = Role.drone;
    floats[at + Seat.alive] = more.alive ?? 1;
    floats.set(pos, at + Seat.pos);
    // Yaw, then pitch, then roll.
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
  };
  // Nose towards the camera side (+Z) for the first one.
  drone(0, [0, 1.2, 0], Math.PI - 0.55, 0, 0, {});
  drone(1, [-0.85, 1.35, -0.2], Math.PI + 0.5, -0.35, 0.3, { vx: 4 });
  drone(2, [0.85, 1.3, -0.15], -0.7, 0.05, -0.1, { health: 0.2 });
  drone(3, [0.3, 1.75, -0.6], 2.8, 0, 0, { cloaked: 1 });
  drone(4, [-0.45, 0.095, 0.5], 2.2, 0, 0, { alive: 0, health: 0 });
  drone(5, [-0.25, 1.8, -0.6], 3.6, 0, 0, { stunned: 1 });

  const rover = (i: number, x: number, z: number, yaw: number, ready: number, operator: number) => {
    const at = ROVERS_AT + i * ROVER_STRIDE;
    floats.set([x, 0.23, z], at + Rover.pos);
    floats.set([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], at + Rover.rot);
    floats[at + Rover.ready] = ready;
    floats[at + Rover.operator] = operator;
  };
  rover(0, 1.25, -0.2, Math.PI - 0.75, 1, 1);
  rover(1, -1.45, -0.5, Math.PI + 0.9, 0, 0);

  const turret = (i: number, pos: number[], yaw: number, pitch: number, operator: number) => {
    const at = TURRETS_AT + i * TURRET_STRIDE;
    floats.set(pos, at + Turret.pos);
    floats[at + Turret.yaw] = yaw;
    floats[at + Turret.pitch] = pitch;
    floats[at + Turret.operator] = operator;
    floats.set([0.4, 0.02, 0.9], at + Turret.end);
  };
  turret(0, [-1.1, 2.3, -0.8], Math.PI + 0.75, -0.5, 1);
  turret(1, [1.3, 2.3, -0.9], Math.PI - 0.9, -0.45, 0);

  // Terminals: 0, 45 (rising) and 100 percent, then two more.
  [
    [0, 1.2, -1.6],
    [-1.3, 1.2, -1.4],
    [1.3, 1.2, -1.4],
    [-6, 1.2, -6],
    [6, 1.2, -6],
  ]
    .slice(0, TERMINALS)
    .forEach((at, i) => floats.set(at, TERMINALS_AT + i * 3));
  words.set([45, 0, 100, 7, 80], Match.terminals);

  kit.lamp({
    kind: LightKind.point,
    position: [0.5, 2.6, 2],
    direction: [0, -1, 0],
    color: [5, 5, 5.5],
    range: 9,
  });

  const parts = [
    createDrones(kit, fake),
    createRovers(kit, fake),
    createTurrets(kit, fake),
    createTerminals(kit, fake),
  ];
  // `fire=1` in the query shows a shot.
  const fire = new URLSearchParams(location.search).has("fire");
  let frames = 0;
  return {
    update(frame) {
      // A shot near the end of a 20 tick still, and data flowing into the first terminal.
      frames++;
      floats[TURRETS_AT + Turret.shots] = fire && frames >= 19 ? 1 : 0;
      words[Match.terminals] = frames > 4 ? 45 : 44;
      for (const part of parts) part.update(frame);
    },
  };
}
