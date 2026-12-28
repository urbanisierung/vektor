/** Rain that one sees coming: a grey wall over the hills that stands off, arrives, moves on; and steam over the wet road once the sun is back. */
import { isLean } from "@vektor/engine";
import { Own, OWN_AT } from "@vektor/formula-wasm";
import { L } from "../feel/thrown";
import type { Part, Stage } from "../part";

/** Metres away where it is first seen, and metres a second: it takes the two minutes that the forecast looks ahead. */
const FAR = 6000;
const COMES = 50;
/** Nearer than this one stands in it. */
const HERE = 700;
/** Puffs of steam a second around the camera, on a road that is warm and wet all over. */
const PUFFS = 26;
const AROUND = 130;

/**
 * Where the wall stands, metres before the circuit; negative once it has passed, `FAR` and more: gone. `rain` now and `soon`, in two
 * minutes. Between rains it goes back unseen to where it came from.
 */
export function wallAt(at: number, rain: number, soon: number, dt: number): number {
  const goal = rain > 0.02 ? 0 : soon > 0.02 && at > 0 ? HERE : at <= HERE ? -FAR : FAR;
  if (goal === -FAR && at <= -FAR + 1) return FAR;
  const step = COMES * dt;
  return Math.abs(goal - at) <= step ? goal : at + Math.sign(goal - at) * step;
}
/** 0..1: wet road without rain steams, most while it is half dry. */
export const steaming = (wet: number, rain: number): number =>
  Math.max(0, 1 - rain * 14) * Math.min(1, Math.max(0, (wet - 0.06) * 3.2));

/** How wide it is, and how high its clouds hang. */
const WIDE = 5200;
const HIGH = 850;
/** Pieces of it a second; each lives for some 18 s. */
const PIECES = 14;

export function createStorm({ engine, road, sim, circuit, session, still }: Stage): Part {
  if (!circuit.venue.storms) return { update() {} };
  // It comes over the hills that one sees from the grid.
  const from = (285 * Math.PI) / 180;
  const [ax, az] = [Math.sin(from), -Math.cos(from)];
  let at = FAR;
  let owed = 0;
  const puffs = isLean(engine.context.quality.tier) ? PUFFS * 0.4 : PUFFS;
  return {
    update(dt) {
      const { floats } = sim;
      const { camera, effects, environment } = engine;
      const rain = floats[OWN_AT + Own.rain]!;
      const soon = floats[OWN_AT + Own.forecast]!;
      if (still) at = rain > 0.02 ? 0 : soon > 0.02 ? 2600 : at;
      else if (!session.paused) at = wallAt(at, rain, soon, dt);
      if (!session.paused && Math.abs(at) > HERE && Math.abs(at) < FAR) {
        const many = PIECES * dt;
        // Densest in the middle; each one falls as it comes along.
        const across = (Math.random() + Math.random() - 1) * (WIDE / 2);
        const deep = at + (Math.random() - 0.5) * 700;
        const y = Math.random() * HIGH;
        const [x, z] = [ax * deep - az * across, az * deep + ax * across];
        effects.plume(L.veil, x, y, z, -ax * COMES, -14, -az * COMES, many, -60);
      }

      const all = session.paused ? 0 : steaming(floats[OWN_AT + Own.wet]!, rain);
      if (all < 0.03) return;
      const [cx, cz] = [camera.position[0]!, camera.position[2]!];
      const [wx, wz] = environment.wind;
      owed += puffs * all * dt;
      // Of random places on the lap only those near the camera count: ask the nodes, that costs nothing.
      const { nodes } = road;
      for (let tries = 0; owed > 1 && tries < 400; tries++) {
        const { pos, right, left } = nodes[Math.floor(Math.random() * nodes.length)]!;
        if (Math.hypot(pos[0] - cx, pos[2] - cz) > AROUND) continue;
        owed -= 1;
        const off = Math.random() * 7;
        const turn = Math.random() * Math.PI * 2;
        const wide = Math.min(right.wall, left.wall, off);
        effects.plume(
          L.steam,
          pos[0] + Math.sin(turn) * wide,
          pos[1] + 0.1,
          pos[2] + Math.cos(turn) * wide,
          wx * 0.3,
          0.5,
          wz * 0.3,
          1,
          pos[1],
        );
      }
      owed = Math.min(owed, 2);
    },
  };
}
