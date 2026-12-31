import type { Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { SKILLS, Traveller } from "../core/bot";
import { Chance } from "../core/chance";
import { createSim } from "../core/sim";
import { createEye, mayBe } from "./eye";

test(
  "the camera is never in a wall, whoever turns it and wherever one goes",
  { timeout: 60_000 },
  () => {
    const camera = { position: [0, 0, 0], target: [0, 0, 0], fov: 1, roll: 0, near: 0.1 };
    const engine = {
      camera,
      lens: {},
      context: { quality: { tier: "high" } },
    } as unknown as Engine;
    const sim = createSim();
    const eye = createEye(engine, sim);
    eye.home = false;
    eye.cut();
    const bot = new Traveller(sim.world, SKILLS.good, 4);
    const chance = new Chance(8);
    let [turn, up, bad, close] = [0, 0, 0, 0];
    const regions = new Set<string>();
    const where: string[] = [];
    const ticks = 60 * 60 * 14;
    for (let i = 0; i < ticks; i++) {
      bot.think();
      sim.world.step();
      sim.world.eventCount = 0;
      if (i % 2) continue;
      if (i % 90 === 0) [turn, up] = [chance.between(-3, 3), chance.between(-0.6, 0.6)];
      eye.yaw += turn / 30;
      eye.pitch += up / 30;
      eye.update(1 / 30, i / 60, 1.7);
      const [x, y, z] = camera.position as [number, number, number];
      const w = sim.world;
      // Shaking may take it some centimetres further.
      if (!mayBe(w, x, y, z, 0.03)) {
        bad++;
        if (where.length < 6)
          where.push([x, y, z, w.x, w.y, w.z].map((v) => v.toFixed(1)).join(" "));
      }
      if (Math.hypot(x - w.x, y - w.y - 1.4, z - w.z) < 0.8) close++;
      regions.add(`${Math.round(w.x / 20)} ${Math.round(w.z / 20)}`);
    }
    expect(where).toEqual([]);
    expect(bad).toBe(0);
    expect(close / (ticks / 2)).toBeLessThan(0.06);
    expect(regions.size).toBeGreaterThan(12);
  },
);
