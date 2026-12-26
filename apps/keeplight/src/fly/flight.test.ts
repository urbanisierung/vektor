import { beforeEach, describe, expect, it } from "vite-plus/test";
import { Button, createFlight, type FlightSim, Fly } from "./flight";

const HZ = 60;
let sim: FlightSim;
const run = (seconds: number, x = 0, y = 0, buttons = 0): void => {
  sim.setControls({ x, y, buttons, yaw: 0, pitch: 0 });
  for (let i = 0; i < seconds * HZ; i++) sim.step();
  sim.view(1);
};
const at = (k: keyof typeof Fly): number => sim.floats[Fly[k]]!;

const hill = (_x: number, z: number): number => Math.min(40, -z * 0.8 - 40);

describe("flight", () => {
  beforeEach(() => {
    sim = createFlight(() => -15);
    sim.place(0, 60, 0, 0);
  });

  it("glides ahead and loses little height", () => {
    sim.place(0, 60, -40, 0);
    run(5);
    expect(sim.floats[2]).toBeLessThan(-95);
    expect(sim.floats[1]).toBeLessThan(59);
    expect(sim.floats[1]).toBeGreaterThan(52);
  });

  it("turns right with x and leans into the turn", () => {
    run(1.5, 1);
    expect(sim.floats[0]).toBeGreaterThan(2);
    expect(at("bank")).toBeGreaterThan(0.3);
  });

  it("gets fast in a dive and slow in a climb, and never stops", () => {
    run(2, 0, -1);
    const fast = at("speed");
    expect(fast).toBeGreaterThan(20);
    run(6, 0, 1);
    expect(at("speed")).toBeLessThan(13);
    expect(at("speed")).toBeGreaterThan(6);
  });

  it("climbs with its wings until the breath is spent, and gets it back while gliding", () => {
    run(3, 0, 0, Button.flap);
    expect(sim.floats[1]).toBeGreaterThan(66);
    run(4, 0, 0, Button.flap);
    expect(at("breath")).toBeLessThan(0.15);
    run(8);
    expect(at("breath")).toBeGreaterThan(0.7);
  });

  it("is carried by the warm air over a burning lamp", () => {
    const calm = createFlight(() => 5);
    sim = calm;
    calm.lifts.set([0, 5, -40, 1]);
    calm.liftCount = 1;
    calm.place(0, 20, -36, 0);
    run(0.6);
    expect(sim.floats[1]).toBeGreaterThan(20.5);
    expect(at("warm")).toBeGreaterThan(0);
  });

  it("skims over the sea and slides up a hill without a crash", () => {
    sim = createFlight(hill);
    sim.place(0, 3, 0, 0);
    for (let i = 0; i < 15 * HZ; i++) {
      sim.setControls({ x: 0, y: -1, buttons: 0, yaw: 0, pitch: 0 });
      sim.step();
      sim.view(1);
      const [x, y, z] = sim.floats as unknown as [number, number, number];
      expect(y).toBeGreaterThan(Math.max(0, hill(x, z)) + 0.8);
    }
    expect(sim.floats[2]).toBeLessThan(-60);
  });

  it("comes to rest where it is told, and flies on with a push", () => {
    sim.hold(10, 50, -30, 1);
    run(4);
    expect(sim.floats[0]).toBeCloseTo(10, 0);
    expect(sim.floats[2]).toBeCloseTo(-30, 0);
    expect(at("yaw")).toBeCloseTo(1, 1);
    sim.release(1);
    run(1);
    expect(at("speed")).toBeGreaterThan(15);
    expect(sim.floats[1]).toBeGreaterThan(54);
  });

  it("dashes through a point", () => {
    sim.hold(0, 50, 0, 0);
    run(4);
    sim.dash(7, 53, -22);
    let near = 1e9;
    for (let i = 0; i < 2 * HZ; i++) {
      sim.step();
      sim.view(1);
      near = Math.min(
        near,
        Math.hypot(sim.floats[0]! - 7, sim.floats[1]! - 53, sim.floats[2]! + 22),
      );
    }
    expect(near).toBeLessThan(1);
  });

  it("is turned back at the end of the sea", () => {
    sim.place(0, 60, -900, 0);
    for (let k = 0; k < 40; k++) run(1, 0, 0.2, k % 3 ? 0 : Button.flap);
    expect(Math.hypot(sim.floats[0]!, sim.floats[2]!)).toBeLessThan(1000);
  });

  it("leans towards the lamp it is meant for when nobody steers", () => {
    sim.aim = { x: 30, y: 60, z: -80 };
    run(4);
    expect(sim.floats[0]).toBeGreaterThan(8);
  });

  it("never circles a lamp for ever, from wherever one comes and however warm the air is", () => {
    const slow: string[] = [];
    const aim = { x: 0, y: 12, z: 0 };
    for (const lit of [0, 1])
      for (let k = 0; k < 24; k++) {
        const far = [10, 13, 18, 40][k % 4]!;
        const high = [14, 35, 50][k % 3]!;
        sim = createFlight(() => 5);
        for (let i = 0; i < 6; i++)
          sim.lifts.set([Math.cos(i) * 14, 9, Math.sin(i) * 14, lit], i * 4);
        sim.liftCount = lit * 6;
        sim.place(0, high, far, (k * Math.PI) / 12);
        sim.aim = aim;
        let t = 0;
        for (; t < 40; t += 0.1) {
          const [x, y, z] = [sim.floats[0]!, sim.floats[1]!, sim.floats[2]!];
          if (Math.hypot(x, z) < 9 && y > 4.5 && y < 25) break;
          const off = Math.atan2(x, z) - at("yaw");
          const turn = -2 * Math.atan2(Math.sin(off), Math.cos(off));
          run(0.1, Math.max(-1, Math.min(1, turn)), 0, y < aim.y ? Button.flap : 0);
        }
        if (t > 16) slow.push(`${k} ${lit}: ${t.toFixed(0)} s`);
      }
    expect(slow).toEqual([]);
  });
});
