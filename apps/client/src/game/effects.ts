import { type Effects, ParticleKind } from "@vektor/engine";
import {
  Ev,
  EVENT_STRIDE,
  EventKind,
  MAX_CARS,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";

const WHEEL_RADIUS = 0.34;
/** Slip from which a tyre smokes and marks. */
const SLIDING = 0.25;
const TELEPORT = 8;

export function createEffects(): {
  update(effects: Effects, sim: Sim, dt: number, events: number, wetness: number): void;
} {
  /** Per car: last position and velocity, from position deltas. */
  const last = new Float64Array(MAX_CARS * 3);
  const velocity = new Float64Array(MAX_CARS * 3);
  const seen = new Uint8Array(MAX_CARS);
  /** Wheels that are currently drawing a mark. */
  const marking = new Uint8Array(MAX_CARS * 4);

  return {
    update(effects, sim, dt, events, wetness) {
      const m = sim.transforms;
      for (let car = 0; car < MAX_CARS; car++) {
        const t = car * TELEMETRY_STRIDE;
        const base = car * PARTS * 16;
        const active = sim.telemetry[t + Tel.active] !== 0;
        let moved = 0;
        if (active) {
          for (let k = 0; k < 3; k++) {
            const delta = m[base + 12 + k]! - last[car * 3 + k]!;
            moved += delta * delta;
          }
        }
        const known = active && seen[car] === 1 && moved <= TELEPORT * TELEPORT;
        for (let k = 0; k < 3; k++) {
          if (!known) velocity[car * 3 + k] = 0;
          else if (dt > 0) velocity[car * 3 + k] = (m[base + 12 + k]! - last[car * 3 + k]!) / dt;
          last[car * 3 + k] = m[base + 12 + k]!;
        }
        seen[car] = active ? 1 : 0;

        const vx = velocity[car * 3]!;
        const vz = velocity[car * 3 + 2]!;
        const speed = Math.hypot(vx, vz);
        const grounded = sim.telemetry[t + Tel.grounded]!;
        for (let w = 0; w < 4; w++) {
          const wheel = car * 4 + w;
          const on = known && (grounded & (1 << w)) !== 0;
          const slip = sim.telemetry[t + Tel.slip + w]!;
          // Under the wheel along the body's up; the wheel's own axes spin.
          const at = base + (1 + w) * 16 + 12;
          const x = m[at]! - m[base + 4]! * WHEEL_RADIUS;
          const y = m[at + 1]! - m[base + 5]! * WHEEL_RADIUS;
          const z = m[at + 2]! - m[base + 6]! * WHEEL_RADIUS;

          if (on && speed > 2 && slip > SLIDING) {
            // Per metre rather than per second, or a fast car leaves separate puffs behind.
            const smoke = slip * (25 + Math.min(speed, 40) * 4) * dt;
            effects.emit(ParticleKind.smoke, x, y, z, vx * 0.15, 0.8, vz * 0.15, smoke);
            effects.skid(wheel, x, y, z, Math.min(1, slip));
            marking[wheel] = 1;
          } else if (marking[wheel]) {
            effects.skid(wheel, x, y, z, 0);
            marking[wheel] = 0;
          }
          if (on && w >= 2 && wetness > 0 && speed > 1.5) {
            // A faint mist when crawling, a rooster tail at speed: more of it, thrown higher.
            const pace = Math.min(speed, 40);
            const amount = wetness * pace * (1.2 + pace * 0.08) * dt;
            const up = 0.2 + pace * 0.13;
            effects.emit(ParticleKind.splash, x, y, z, vx * 0.3, up, vz * 0.3, amount);
          }
        }
      }

      const e = sim.events;
      for (let i = 0; i < events; i++) {
        const at = i * EVENT_STRIDE;
        const kind = e[at + Ev.kind];
        const car = e[at + Ev.car]!;
        const strength = e[at + Ev.strength]!;
        const x = e[at + Ev.pos]!;
        const y = e[at + Ev.pos + 1]!;
        const z = e[at + Ev.pos + 2]!;
        if (kind === EventKind.land) {
          const puff = wetness > 0 ? ParticleKind.splash : ParticleKind.smoke;
          effects.emit(puff, x, y, z, 0, 1, 0, strength * 3);
          continue;
        }
        effects.emit(
          ParticleKind.spark,
          x,
          y,
          z,
          e[at + Ev.normal]! * 2 + velocity[car * 3]! * 0.5,
          e[at + Ev.normal + 1]! * 2 + 1.5,
          e[at + Ev.normal + 2]! * 2 + velocity[car * 3 + 2]! * 0.5,
          strength * (kind === EventKind.crash ? 18 : 9),
        );
      }
    },
  };
}
