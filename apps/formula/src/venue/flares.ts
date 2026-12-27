/** Orange smoke over the crowd: while the grid waits, and from the flag on. */
import { isLean } from "@vektor/engine";
import { Course, Phase, Word } from "@vektor/formula-wasm";
import { L } from "../feel/thrown";
import type { Ground, Part, Stage } from "../part";
import { heightAt } from "./ground";
import { behindWall } from "./plan";

/** Ticks after the start until the last torch is out. */
const BURNS = 60 * 25;
/** Metres from the camera within which it is worth its particles. */
const SEEN = 420;
/** Clouds a second from one torch. */
const MANY = 11;
/** Over the heads. */
const HELD = 2.6;

/** 0..1: how much burns `since` ticks after `phase` began. */
export const burning = (phase: number, since: number, course: number): number => {
  if (phase === Phase.lights || course & Course.chequered) return 1;
  return phase === Phase.race ? Math.max(0, 1 - since / BURNS) : 0;
};

export function createFlares({ engine, road, sim, circuit, session }: Stage, ground: Ground): Part {
  const spots = (circuit.venue.flares ?? []).map(({ s, side, behind }) => {
    const spot = behindWall(road, s, side, behind);
    return { ...spot, y: Math.max(spot.y, heightAt(ground, spot.x, spot.z)) + HELD };
  });
  const many = isLean(engine.context.quality.tier) ? MANY * 0.4 : MANY;
  return {
    update(dt, time) {
      if (!spots.length || session.paused) return;
      const { words } = sim;
      const { camera, effects, environment } = engine;
      const { [Word.phase]: phase, [Word.since]: since, [Word.course]: course } = words;
      const all = burning(phase!, since!, course!) * (1 - Math.min(1, environment.rain * 4));
      if (all < 0.05) return;
      const [wx, wz] = environment.wind;
      for (let i = 0; i < spots.length; i++) {
        const { x, y, z } = spots[i]!;
        if (Math.hypot(x - camera.position[0]!, z - camera.position[2]!) > SEEN) continue;
        // Torches flare up and die down, each at its own time.
        const own = all * Math.max(0, 0.35 + 0.75 * Math.sin(time * 0.23 + i * 2.1));
        const sway = Math.sin(time * 1.7 + i) * 0.8;
        effects.plume(L.flare, x + sway, y, z, wx * 0.45, 1.6, wz * 0.45, many * own * dt, y - 2);
      }
    },
  };
}
