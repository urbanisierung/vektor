import { readFile } from "node:fs/promises";
import {
  Button,
  Car,
  gearOf,
  LAYOUT,
  openDesk,
  openRoad,
  Own,
  OWN_AT,
  Word,
} from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";

const wasm = new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);

const turn = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));

/**
 * Somebody practised with wheel and pedals, or a controller, in "Simulation": no help, all damage, gears by hand. What they know is the
 * road ahead, the speed, and what the car tells them by sound and hands, a tenth of a second late: wheels that spin or lock, a tail
 * that comes round. `nerve`: the speed in bends, as a share of the ideal one.
 */
async function drive(track: number, nerve: number) {
  const sim = await loadSim(await readFile(wasm), LAYOUT);
  sim.solo(0, 1, track, 1);
  const desk = openDesk(sim);
  const road = openRoad(sim, track);
  desk.help(0);
  desk.strict(1);
  desk.trial();
  sim.step();
  sim.view(1);
  const { floats: f, words } = sim;
  const at = (i: number): number => f[OWN_AT + i]!;
  const AHEAD = Array.from({ length: 52 }, (_, i) => i * 5);
  const LATE = 6;
  const seen: { slide: number; spins: number; locks: number }[] = [];
  const out = { time: 0, spins: 0, off: 0, top: 0 };
  let [throttle, brake, steer, rest] = [0, 0, 0, 0];
  let spun = false;
  for (let i = 0; i < 60 * 200 && out.time === 0; i++) {
    const s = f[Car.s]!;
    const v = f[Car.speed]!;
    const [a, b, c, d] = f.subarray(Car.rot, Car.rot + 4) as unknown as [
      number,
      number,
      number,
      number,
    ];
    const nose = Math.atan2(-2 * (a * c + d * b), 1 - 2 * (a * a + b * b));
    const way = v > 3 ? Math.atan2(f[Car.vel]!, -f[Car.vel + 2]!) : nose;
    const slide = turn(way - nose);
    seen.push({
      slide,
      spins: Math.max(f[Car.along + 2]!, f[Car.along + 3]!),
      locks: -Math.min(...f.subarray(Car.along, Car.along + 4)),
    });
    const felt = seen[Math.max(0, seen.length - 1 - LATE)]!;
    if (Math.abs(slide) > 1 && v > 5 && !spun) out.spins++;
    spun = Math.abs(slide) > 1;
    out.off += (words[Word.flags]! & 1) / 60;
    out.top = Math.max(out.top, v * 3.6);

    // A copy: the next question writes over the answer.
    const line = [...road.ideal(AHEAD.map((far) => (s + far) % road.length))];
    const look = Math.max(1, Math.min(20, Math.round((7 + v * 0.32) / 5)));
    const aim = road.at([s + look * 5, line[look * 2]!]);
    const bearing = Math.atan2(aim[0]! - f[Car.pos]!, -(aim[2]! - f[Car.pos + 2]!));
    const want = Math.max(-1, Math.min(1, turn(bearing - nose) * 2.2 + felt.slide * 0.4));
    steer += Math.max(-0.12, Math.min(0.12, want - steer));

    // Where the bend with the least room asks for the brake, and how much of it.
    let asks = 0;
    for (let k = 1; k < AHEAD.length; k++) {
      const there = line[k * 2 + 1]! * nerve;
      if (v > there)
        asks = Math.max(asks, (v * v - there * there) / (2 * AHEAD[k]!) / (13 + 0.0035 * v * v));
    }
    const slow = v > line[1]! * nerve;
    const foot = asks > 0.8 ? Math.min(1, asks) : 0;
    // Wings press less as it slows: the foot comes up with them, and more when a wheel locks.
    brake = foot * Math.min(0.75, 0.2 + v / 130) * (felt.locks > 2 ? 0.5 : 1);
    const most = Math.min(1, 0.25 + v / 75) * Math.max(0.15, 1 - 1.3 * Math.abs(steer));
    const gas = brake > 0 || slow ? 0 : felt.spins > 1 || Math.abs(felt.slide) > 0.1 ? 0.15 : most;
    throttle += Math.max(-0.2, Math.min(0.04, gas - throttle));

    let buttons = 0;
    const rpm = f[Car.rpm]!;
    const gear = gearOf(words[Word.cars]!);
    if (rest > 0) rest--;
    else if (rpm > 11_700 && gear < 8 && throttle > 0) [buttons, rest] = [Button.up, 12];
    else if (rpm < 8_500 && gear > 1) [buttons, rest] = [Button.down, 12];
    sim.setControls({ x: steer, y: brake > 0 ? -brake : throttle, buttons, yaw: 0, pitch: 0 });
    sim.step();
    sim.view(1);
    out.time = at(Own.last);
  }
  return out;
}

test.each([
  ["Styria", 0],
  ["Riviera, between walls", 10],
])("who has learnt it brings the car round without any help: %s", async (_, track) => {
  const lap = await drive(track, 0.85);
  expect(lap, JSON.stringify(lap)).toMatchObject({ spins: 0, off: 0 });
  expect(lap.time).toBeGreaterThan(60);
  expect(lap.time).toBeLessThan(95);
});

test("but it has an edge, and who asks too much goes over it", async () => {
  expect((await drive(0, 0.95)).spins).toBeGreaterThan(0);
});
