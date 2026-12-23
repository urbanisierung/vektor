/** Dust and sparks. Rare: in full sun a lone puff on a clean wall looks like cotton wool. */
import { type Effects, ParticleKind } from "@vektor/engine";
import { Cue, CUE_STRIDE, type Sim } from "@vektor/shell";
import { CueKind, Move, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";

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
  if (kind === CueKind.land) {
    ring(effects, x, y, z, Math.min(1, Math.max(0, strength - 6) / 10));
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
    update(effects: Effects, sim: Sim, cues: number, dt: number): void {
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
          const amount = speed * 1.2 * dt;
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
      }
      for (let i = 0; i < cues; i++) burst(effects, sim, i * CUE_STRIDE);
    },
  };
}
