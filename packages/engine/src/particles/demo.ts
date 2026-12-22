import { type Effects, ParticleKind } from "../api";

/** `?fx=demo`: two ghost cars drifting circles in the hall and on the roof, with everything on. */
const SPOTS = [
  { x: -19, y: 0, z: -0.8, radius: 3.2, phase: -3.3, wheel: 0 },
  { x: -14, y: 10.2, z: 7, radius: 3.8, phase: -2.2, wheel: 4 },
] as const;
const RATE = 1.5;
const SLIP = 0.6;
/** Where the earlier laps end: where the prewarmed cars start. */
const LEAD = 2.5 * RATE;

export function createDemo(effects: Effects): (time: number, dt: number) => void {
  let started = false;

  /** Wheel `w` (0 front left .. 3 rear right) of the ghost car at `angle`. */
  const drive = (spot: (typeof SPOTS)[number], angle: number, dt: number): void => {
    // Nose turned into the circle relative to the direction of travel.
    // A driver correcting: line and slip wander.
    const wobble = Math.sin(angle * 2.3) * 0.6 + Math.sin(angle * 5.1 + 1.7) * 0.4;
    const radius = spot.radius + 0.45 * Math.sin(angle * 0.63) + 0.12 * wobble;
    const heading = angle + Math.PI / 2 + SLIP + 0.2 * wobble;
    const fx = Math.cos(heading);
    const fz = Math.sin(heading);
    const cx = spot.x + Math.cos(angle) * radius;
    const cz = spot.z + Math.sin(angle) * radius;
    const vx = -Math.sin(angle) * spot.radius * RATE;
    const vz = Math.cos(angle) * spot.radius * RATE;
    for (let w = 0; w < 4; w++) {
      const front = w < 2 ? 1.3 : -1.3;
      const side = w % 2 === 0 ? -0.8 : 0.8;
      const x = cx + fx * front - fz * side;
      const z = cz + fz * front + fx * side;
      const load = 0.75 + 0.25 * Math.sin(angle * 3.7 + w * 2.1);
      effects.skid(spot.wheel + w, x, spot.y, z, (w < 2 ? 0.35 : 0.95) * load);
      if (w < 2 || dt === 0) continue;
      effects.emit(ParticleKind.smoke, x, spot.y + 0.2, z, vx * 0.5, 0, vz * 0.5, 60 * dt);
      effects.emit(ParticleKind.splash, x, spot.y + 0.08, z, vx * 0.6, 1.6, vz * 0.6, 90 * dt);
      if (w === 3) {
        effects.emit(ParticleKind.spark, x, spot.y + 0.12, z, vx * 1.1, 0.6, vz * 1.1, 130 * dt);
      }
    }
  };

  return (time, dt) => {
    if (!started) {
      started = true;
      // Marks left by earlier laps.
      for (const spot of SPOTS) {
        for (let i = 0; i < 300; i++) drive(spot, spot.phase - LEAD - 8 + (i / 300) * 8, 0);
      }
    }
    for (const spot of SPOTS) drive(spot, spot.phase + time * RATE, dt);
  };
}
