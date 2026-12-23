// @ts-expect-error: the page has no types of Node.
import { readFile } from "node:fs/promises";
import { Act, Button, CommandKind, Flag, Hero, LAYOUT, openValley } from "@vektor/longshadow-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { createCamera } from "./camera";

const TURN = 2 * Math.PI;
/** `map::PLACES`. */
const PLACES = [
  [-420, 420],
  [0, 46],
  [-400, 150],
  [-560, -480],
  [60, -690],
  [430, -115],
  [620, 380],
  [150, 770],
] as const;
const WAYS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

/** Twelve minutes across the real valley: straight ahead, over cliffs, through water and down slides. */
test("in the valley the camera stays out of rock, sees Tam and does not jump", async () => {
  const sim = await loadSim(await readFile("../../packages/longshadow-wasm/dist/sim.wasm"), LAYOUT);
  const valley = openValley(sim);
  const f = sim.floats;
  let [frames, inside, hidden, jumps] = [0, 0, 0, 0];
  const acts = new Set<number>();
  const ways = PLACES.map((_, from): [number, number, number] => {
    const [x, z] = PLACES[(from + 3) % PLACES.length]!;
    return [from, x, z];
  });
  // And from the Glasswater into the lake.
  ways.push([2, -600, 110]);
  for (const [from, toX, toZ] of ways) {
    sim.solo(0, 1, from, 1);
    valley.command(CommandKind.setFlag, Flag.TOOLS + 1);
    sim.step();
    sim.view(1);
    const camera = { position: new Float32Array(3), target: new Float32Array(3), fov: 0, roll: 0 };
    const view = createCamera(camera as never, valley);
    let yaw = 0;
    let last = [0, 0, 0];
    for (let t = 0; t < 60 * 90; t++) {
      const act = f[Hero.act]!;
      const turn = Math.atan2(f[Hero.pos]! - toX, f[Hero.pos + 2]! - toZ) - yaw;
      yaw += Math.max(-0.05, Math.min(0.05, turn - TURN * Math.round(turn / TURN)));
      let buttons = 0;
      if (act === Act.ground) {
        buttons = (t % 200 < 150 ? Button.sprint : 0) | (t % 90 === 0 ? Button.jump : 0);
      } else if (act === Act.air && f[Hero.vel + 1]! < -3 && t % 2) buttons = Button.parasol;
      sim.setControls({ x: 0, y: 1, yaw, pitch: 0, buttons });
      sim.step();
      sim.view(1);
      view.update(f, yaw, Math.sin(t / 200) * 0.5 - 0.1, 1 / 60);

      const [x, y, z] = camera.position as unknown as [number, number, number];
      const off = [x - f[Hero.pos]!, y - f[Hero.pos + 1]!, z - f[Hero.pos + 2]!] as const;
      const up = off[1] - 1.1;
      const far = Math.hypot(off[0], up, off[2]);
      const clear = Math.min(...WAYS.map((way) => valley.ray(x, y, z, way[0], way[1], way[2], 1)));
      const seen = valley.ray(x, y, z, -off[0] / far, -up / far, -off[2] / far, far) > far - 0.45;
      acts.add(act);
      frames++;
      inside += Number(clear < 0.1);
      hidden += Number(!seen);
      jumps += Number(t > 1 && Math.hypot(...off.map((v, i) => v - last[i]!)) > 0.35);
      last = [...off];
    }
  }
  for (const act of [Act.climb, Act.glide, Act.swim, Act.slide]) expect.soft(acts).toContain(act);
  expect(inside).toBe(0);
  expect(hidden / frames).toBeLessThan(0.002);
  // Rock that comes between the two pulls it in at once.
  expect(jumps / frames).toBeLessThan(0.001);
}, 60_000);
