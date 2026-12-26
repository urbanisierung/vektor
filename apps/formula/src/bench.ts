/** `?bench`: a minute of a race in evening rain, from the grid, in the pack, above the stands and over the valley. */
import { type Engine, isPhone } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import { createBench as create, type Point } from "@vektor/shell/bench";
import type { Part, Stage } from "./part";

type Place = readonly [s: number, d: number, up: number];
interface Leg {
  name: string;
  /** The game's own camera, on the car that the computer drives. Without it from `eye` to `at`, moving to `to`. */
  camera?: "chase" | "cockpit";
  eye: Place;
  at: Place;
  to?: Place;
  fov?: number;
}

export const LEGS: readonly Leg[] = [
  { name: "Grid", eye: [-190, 3, 3.2], at: [-60, 0, 1], to: [-170, -3, 2.2], fov: 0.7 },
  { name: "In the pack", camera: "chase", eye: [0, 0, 5], at: [60, 0, 1] },
  { name: "Helmet", camera: "cockpit", eye: [0, 0, 5], at: [60, 0, 1] },
  { name: "Above the stands", eye: [-220, -45, 38], at: [60, 15, 0], to: [40, -50, 30], fov: 0.9 },
  { name: "Woods", eye: [1000, 40, 45], at: [1500, 0, 20], to: [1300, 40, 60], fov: 0.9 },
];

/** Before anything reads the address: rain, the computer drives, always the same race. */
export function prepare(params: URLSearchParams): void {
  const race = { sky: "2", compound: "4", auto: "", seed: "7", level: "0.75", laps: "20" };
  for (const [name, value] of Object.entries(race)) if (!params.has(name)) params.set(name, value);
}

export function pointsOn(road: Pick<Road, "at">): Point[] {
  const on = ([s, d, up]: Place): [number, number, number] => {
    const found = road.at([s, d]);
    return [found[0]!, found[1]! + up, found[2]!];
  };
  const points = LEGS.map(({ name, eye, at, to, fov }): Point => {
    const aim = on(at);
    const point: Point = { name, eye: on(eye), at: aim, to: { eye: on(to ?? eye), at: aim } };
    return fov ? { ...point, fov } : point;
  });
  return [...points, { ...points[0]!, name: "" }];
}

/** `part` stands right after feel/, so that what follows sees the camera of the test. */
export function createBench(engine: Engine, { road, view }: Pick<Stage, "road" | "view">) {
  const size = `${Math.round(innerWidth * devicePixelRatio)}x${Math.round(innerHeight * devicePixelRatio)}`;
  const bench = create(engine, {
    title: "Purple Sector",
    points: pointsOn(road),
    seconds: 60,
    runs: isPhone()
      ? [{ tier: "phone", size }]
      : [
          { tier: "high", size: "2560x1440" },
          { tier: "medium", size: "1920x1080" },
        ],
  });
  const { camera } = engine;
  const eye = new Float32Array(3);
  const at = new Float32Array(3);
  const part: Part = {
    update() {
      const own = LEGS[bench.leg]?.camera;
      eye.set(camera.position);
      at.set(camera.target);
      const { fov, roll } = camera;
      bench.fly();
      if (!own) return;
      view.camera = own;
      camera.position.set(eye);
      camera.target.set(at);
      camera.fov = fov;
      camera.roll = roll;
    },
  };
  return { part, overlay: bench.overlay, begin: bench.begin };
}
