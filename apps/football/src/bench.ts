/** `?bench`: a minute of a rainy night match, from the gantry, the corner, a low replay and before a full stand. */
import { type Engine, isPhone } from "@vektor/engine";
import { createBench as create, type Point } from "@vektor/shell/bench";

/** The leg that is shown like a replay: a long lens close to the grass, blurred before and behind. */
const REPLAY = 2;
export const POINTS: readonly Point[] = [
  {
    name: "Gantry",
    eye: [-6, 24, 82],
    at: [-16, 0, -2],
    to: { eye: [6, 24, 82], at: [18, 0, -2] },
    fov: 0.36,
  },
  {
    name: "Corner",
    eye: [56, 1.7, 37],
    at: [30, 1.2, 4],
    to: { eye: [54, 2.4, 36], at: [10, 1.2, -6] },
    fov: 0.75,
  },
  {
    name: "Low replay",
    eye: [-14, 0.6, 26],
    at: [0, 1.4, 0],
    to: { eye: [12, 0.9, 24], at: [2, 1.4, 0] },
    fov: 0.32,
  },
  {
    name: "Full stand",
    eye: [-20, 3, 8],
    at: [-30, 9, -60],
    to: { eye: [20, 5, 4], at: [30, 11, -60] },
    fov: 0.7,
  },
  { name: "", eye: [0, 24, 82], at: [0, 0, 0] },
];

/** What the test plays when the address does not say otherwise: rain at night, the computer against itself, always the same. */
export const FIXTURE = { hour: "21.5", sky: "rain", pads: "none,none", seed: "7", intro: "0" };

/** Before anything reads the fixture. */
export function prepare(params: URLSearchParams): void {
  for (const [name, value] of Object.entries(FIXTURE))
    if (!params.has(name)) params.set(name, value);
}

export function createBench(engine: Engine) {
  const size = `${Math.round(innerWidth * devicePixelRatio)}x${Math.round(innerHeight * devicePixelRatio)}`;
  const bench = create(engine, {
    title: "Floodlight",
    points: POINTS,
    seconds: 60,
    runs: isPhone()
      ? [{ tier: "phone", size }]
      : [
          { tier: "high", size: "2560x1440" },
          { tier: "medium", size: "1920x1080" },
        ],
  });
  let before = -2;
  return {
    overlay: bench.overlay,
    begin: bench.begin,
    /** After every other part: the broadcast has its own idea of camera and lens. */
    fly(): void {
      bench.fly();
      const { lens, camera } = engine;
      const [x, y, z] = camera.position as unknown as [number, number, number];
      const [tx, ty, tz] = camera.target as unknown as [number, number, number];
      const replay = bench.leg === REPLAY;
      lens.focus = replay ? Math.hypot(tx - x, ty - y, tz - z) : 0;
      lens.aperture = replay ? 0.05 : 0;
      lens.shutter = replay ? 0.5 : 0;
      lens.cut = bench.leg !== before;
      before = bench.leg;
    },
  };
}
