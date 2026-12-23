/** Dust, scuffs and sparks. Thin: the courtyard is in full sun. */
import { type Effects, ParticleKind } from "@vektor/engine";
import { Cue, CUE_STRIDE, type Sim } from "@vektor/shell";
import { Kind, Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { CueKind } from "@vektor/tag-wasm";
import { surfaceAt } from "./audio-kit";

const { smoke, spark } = ParticleKind;

/** A ring of dust running outwards along the ground. */
function ring(effects: Effects, x: number, y: number, z: number, each: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6 + Math.random() / 6) * 2 * Math.PI;
    effects.emit(smoke, x, y + 0.05, z, Math.cos(a) * 1.4, 0.4, Math.sin(a) * 1.4, each);
  }
}

function burst(effects: Effects, sim: Sim, at: number): void {
  const c = sim.cues;
  const kind = c[at + Cue.kind]!;
  const strength = c[at + Cue.strength]!;
  const x = c[at + Cue.pos]!;
  const y = c[at + Cue.pos + 1]!;
  const z = c[at + Cue.pos + 2]!;
  const nx = c[at + Cue.dir]!;
  const nz = c[at + Cue.dir + 2]!;
  if (kind === CueKind.land) {
    ring(effects, x, y, z, Math.max(0.3, Math.min(4, strength / 4)));
  } else if (kind === CueKind.wallRun || kind === CueKind.kick) {
    const n = kind === CueKind.kick ? 6 : 3;
    effects.emit(smoke, x + nx * 0.05, y + 0.3, z + nz * 0.05, nx * 1.5, 0.3, nz * 1.5, n);
  } else if (kind === CueKind.lunge || kind === CueKind.slide) {
    effects.emit(smoke, x, y + 0.05, z, 0, 0.6, 0, 3);
  } else if (kind === CueKind.tag) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI;
      const up = 1 + Math.random() * 3;
      effects.emit(spark, x, y + 1.1, z, Math.cos(a) * 3, up, Math.sin(a) * 3, 3);
    }
  }
}

export function createEffects() {
  return {
    update(effects: Effects, sim: Sim, cues: number, strikes: Uint8Array, dt: number): void {
      const f = sim.floats;
      for (let seat = 0; seat < SEATS; seat++) {
        const o = seat * RUNNER_STRIDE;
        if (!f[o + Runner.active]) continue;
        const x = f[o + Runner.pos]!;
        const y = f[o + Runner.pos + 1]!;
        const z = f[o + Runner.pos + 2]!;
        const vx = f[o + Runner.vel]!;
        const vy = f[o + Runner.vel + 1]!;
        const vz = f[o + Runner.vel + 2]!;
        const speed = Math.hypot(vx, vz);
        const move = f[o + Runner.move];

        if (move === Move.slide && speed > 2) {
          const amount = speed * 2.5 * dt;
          effects.emit(smoke, x, y + 0.05, z, vx * 0.15, 0.5, vz * 0.15, amount);
        }
        // The first quarter second of a lunge: `lunge` refills over four.
        const lunge = f[o + Runner.lunge]!;
        if (lunge > 0 && lunge < 0.06 && speed > 8) {
          for (let k = 0; k < 4; k++) {
            const back = (dt * k) / 4;
            const kind = k % 2 ? spark : smoke;
            const px = x - vx * back;
            const py = y + 0.9 - vy * back;
            const pz = z - vz * back;
            effects.emit(kind, px, py, pz, vx * 0.1, 0, vz * 0.1, 20 * dt);
          }
        }
        if (!strikes[seat]) continue;
        if (move === Move.wallLeft || move === Move.wallRight) {
          // The wall's normal points to the other side of the runner.
          const side = move === Move.wallLeft ? 1 : -1;
          const nx = Math.cos(f[o + Runner.yaw]!) * side;
          const nz = -Math.sin(f[o + Runner.yaw]!) * side;
          effects.emit(smoke, x - nx * 0.35, y + 0.2, z - nz * 0.35, nx, 0.2, nz, 2);
        } else if (speed > 4) {
          const kind = surfaceAt(sim, x, y, z);
          if (kind === Kind.concrete || kind === Kind.plaza) {
            effects.emit(smoke, x, y + 0.03, z, -vx * 0.05, 0.3, -vz * 0.05, 1);
          }
        }
      }
      for (let i = 0; i < cues; i++) burst(effects, sim, i * CUE_STRIDE);
    },
  };
}
