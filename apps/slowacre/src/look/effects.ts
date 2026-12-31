/** What flies: smoke from chimneys, dust under her feet, drops, snow and leaves, sparks over the fire. */
import { type Engine, ParticleKind } from "@vektor/engine";
import { houseAt, type Happening } from "../core/world";
import type { FarmSim } from "../core/sim";
import type { Scene } from "../scene";
import { FIXED, HUT } from "../core/world";

export interface Effects {
  show(e: Happening): void;
  update(dt: number, time: number): void;
}
export function createEffects(engine: Engine, scene: Scene, sim: FarmSim): Effects {
  const { effects } = engine;
  const at = new Float32Array(3);
  /** From the shell's metres to the world's. */
  const to = (x: number, y: number, z: number): Float32Array => {
    const { shell } = scene.kit;
    for (let r = 0; r < 3; r++) at[r] = shell[r]! * x + shell[4 + r]! * y + shell[8 + r]! * z + shell[12 + r]!; // prettier-ignore
    return at;
  };
  const puff = (
    kind: 0 | 1 | 2,
    x: number,
    y: number,
    z: number,
    vy: number,
    amount: number,
    wide = 0.6,
  ): void => {
    // prettier-ignore
    const p = to(x, y, z);
    effects.emit(kind, p[0]!, p[1]!, p[2]!, (Math.random() - 0.5) * wide, vy, (Math.random() - 0.5) * wide, amount); // prettier-ignore
  };
  const { smoke, spark, splash } = ParticleKind;
  return {
    show({ what, x, z }) {
      const y = scene.farm.high(x, z);
      if (what === "water" || what === "pour" || what === "fill") for (let i = 0; i < 7; i++) puff(splash, x, y + 0.6, z, 0.6, 1.4, 2); // prettier-ignore
      else if (what === "sow") puff(smoke, x, y + 0.15, z, 0.3, 0.5);
      else if (what === "scratch") for (let i = 0; i < 3; i++) puff(smoke, x, y + 0.15, z, 0.5, 0.5, 1.5);
      else if (what === "build") for (let i = 0; i < 26; i++) puff(smoke, x + (Math.random() - 0.5) * 5, y + 0.3, z + (Math.random() - 0.5) * 5, 0.8, 0.9, 2); // prettier-ignore
      else if (what === "pick" || what === "plate" || what === "sigh" || what === "gather") for (let i = 0; i < 9; i++) puff(spark, x, y + 0.4, z, 2.4, 1, 2.4); // prettier-ignore
    },
    update(dt, time) {
      const { s } = sim.world;
      const near = 1.5 * dt;
      // Chimneys: the hut's always, the bakery's nearly always.
      puff(smoke, HUT.x - 0.88, scene.farm.high(0, 0) + 4.3, HUT.z + 0.78, 0.7, 5 * near, 0.2);
      if (Math.sin(time * 9) > 0.6) puff(spark, FIXED.hearth.x, scene.farm.high(3, -2) + 0.5, FIXED.hearth.z, 1.6, 5 * near, 0.7); // prettier-ignore
      s.berths.forEach((who, i) => {
        if (who !== "rusk" && who !== "marguerite") return;
        const { x, z } = houseAt(i);
        puff(smoke, x, scene.farm.high(x, z) + 4.2, z, 0.7, 4 * near, 0.2);
      });
      const { feet, landed } = scene.tortoise;
      const { land } = scene;
      for (let i = 0; i < 4; i++) {
        if (!landed[i]) continue;
        const [x, y, z] = [feet[i * 3]!, feet[i * 3 + 1]!, feet[i * 3 + 2]!];
        const wet = land.water !== null && y < land.water;
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * 6.283;
          effects.emit(wet ? splash : smoke, x + Math.sin(a) * 3, (wet ? land.water! : y) + 0.2, z + Math.cos(a) * 3, Math.sin(a) * 3.5, wet ? 4.5 : 0.8, Math.cos(a) * 3.5, wet ? 3 : 1.3); // prettier-ignore
        }
      }
    },
  };
}
