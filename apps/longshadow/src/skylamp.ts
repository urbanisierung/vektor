import { addLight, type Engine, LightKind } from "@vektor/engine";

/** What a lamp wakes: `light::LAMP` in the crate. Its light ends just beyond. */
const REACH = 6;
const FLAME = [20, 11, 4.4] as const;
/** What air and ground throw back, from above: a flame at the belt only grazes the ground six metres away. */
const GLOW = [15, 6.6, 2.1] as const;
const GLOW_ABOVE = 1.9;
/** By day a flame would drown; the eye must still find its reach in the shade. */
const BY_DAY = 2.5;

const flame = {
  kind: LightKind.point,
  position: [0, 0, 0] as [number, number, number],
  direction: [0, -1, 0] as const,
  color: [0, 0, 0] as [number, number, number],
  range: REACH * 1.2,
  castsShadow: true,
};
const glow = {
  ...flame,
  position: [0, 0, 0] as [number, number, number],
  color: [0, 0, 0] as [number, number, number],
  castsShadow: false,
  noAir: true, // or it hangs over her as a ball
};

/** Adds the light of one burning lamp for this frame. */
export function lightLamp(engine: Engine, x: number, y: number, z: number, time: number): void {
  const { environment, lights } = engine;
  const flicker = 1 + 0.05 * Math.sin(time * 9.1 + x) * Math.sin(time * 5.3 + z);
  const strength = flicker * (1 + BY_DAY * (1 - environment.night));
  flame.position[0] = glow.position[0] = x;
  flame.position[1] = y;
  glow.position[1] = y + GLOW_ABOVE;
  flame.position[2] = glow.position[2] = z;
  for (let c = 0; c < 3; c++) {
    flame.color[c] = FLAME[c]! * strength;
    glow.color[c] = GLOW[c]! * strength;
  }
  addLight(lights, flame);
  addLight(lights, glow);
}
