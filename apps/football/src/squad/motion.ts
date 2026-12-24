/** What a body does for what the sim says. Now a plain run; workstream `motion` owns this file and its neighbours `moves/`. */
import { Body } from "@vektor/football-wasm";
import { FOOT, HAND, Hand, P } from "@vektor/people";
import type { Figure } from "./index";

/** Writes the pose of this frame and gives back the yaw to stand at. `f`, `w`: where the player's floats and words begin. */
export function move(
  figure: Figure,
  floats: Float32Array,
  f: number,
  _words: Uint32Array,
  _w: number,
  dt: number,
): number {
  const { pose, rest } = figure;
  pose.set(rest);
  const speed = Math.hypot(floats[f + Body.vel]!, floats[f + Body.vel + 2]!);
  const share = Math.min(1, speed / 8);
  figure.stride += dt * (2.2 + speed * 1.55);
  const swing = Math.min(1, speed / 1.5);
  for (const s of [0, 1]) {
    const a = figure.stride + s * Math.PI;
    const foot = P.foot + s * FOOT;
    const reach = (0.16 + 0.42 * share) * swing;
    pose[foot + 2]! += -Math.cos(a) * reach;
    pose[foot + 1]! += Math.max(0, Math.sin(a)) * (0.08 + 0.42 * share) * swing;
    pose[foot + 3] = Math.max(0, -Math.cos(a + 0.6)) * -0.7 * swing;
    const hand = P.hand + s * HAND;
    pose[hand + Hand.at + 1]! += 0.3 * share + 0.05 * swing;
    pose[hand + Hand.at + 2]! += Math.cos(a) * (0.12 + 0.26 * share) * swing - 0.12 * share;
  }
  pose[P.hips + 1]! += (Math.abs(Math.sin(figure.stride)) * 0.05 - 0.06) * share;
  pose[P.tilt] = -0.2 * share;
  return floats[f + Body.yaw]!;
}
