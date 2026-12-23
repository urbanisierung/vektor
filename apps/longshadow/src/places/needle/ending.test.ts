import type { Camera, Engine } from "@vektor/engine";
import { EastLook, Flag, HELD_STRIDE } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { type Beat, createEnding } from "./ending";

const BEATS: readonly Beat[] = [
  "strike",
  "sun",
  "slope",
  "road",
  "tarn",
  "lamps",
  "wall",
  "warning",
  "ines",
  "dusk",
];

test("the last sequence turns the light, lets the slope go and gives the camera back", () => {
  const held = new Float32Array(HELD_STRIDE);
  held[8] = EastLook.slide;
  const floats = new Float32Array(8000).fill(0.5);
  const commands: number[][] = [];
  let clouds = 0;
  const story: { beat: Beat | null } = { beat: null };
  const engine = { effects: { emit: () => clouds++ } };
  const valley = { held, command: (...c: number[]) => commands.push(c) };
  const ending = createEnding(
    engine as unknown as Engine,
    { floats } as never,
    valley as never,
    story,
  );
  const camera = {
    position: new Float32Array(3),
    target: new Float32Array(3),
    fov: 1,
    roll: 0,
  } as unknown as Camera;
  expect(ending.update(camera, 0.1)).toBe(false);
  expect(camera.fov).toBe(1);
  for (const beat of BEATS) {
    story.beat = beat;
    for (let i = 0; i < 100; i++) expect(ending.update(camera, 0.1)).toBe(true);
    expect([...camera.position, ...camera.target, camera.fov].every(Number.isFinite)).toBe(true);
    const fallen = commands.some((c) => c[1] === Flag.SLOPE_FALLS);
    expect(fallen).toBe(BEATS.indexOf(beat) >= 2);
  }
  expect(clouds).toBeGreaterThan(100);
  expect(commands).toHaveLength(3);
  story.beat = null;
  expect(ending.update(camera, 0.1)).toBe(false);
});
