import { describe, expect, it } from "vite-plus/test";
import {
  bendsOf,
  createDelta,
  createMessages,
  createSectorTimer,
  gapText,
  markOf,
  revs,
  travelled,
  towerRows,
} from "./hud";

describe("tower", () => {
  it("counts metres from the start line, also before it", () => {
    expect(travelled(4300, 0, 4318)).toBe(-18);
    expect(travelled(10, 2, 4318)).toBe(4328);
  });
  it("writes a gap in seconds or laps", () => {
    expect(gapText(100, 50, 4318)).toBe("+2.0");
    expect(gapText(30, 0, 4318)).toBe("+2.0");
    expect(gapText(5000, 50, 4318)).toBe("+1 LAP");
  });
  it("shows the leaders and those around the player when there is no room", () => {
    const out: number[] = [];
    expect(towerRows(20, 12, 7, out)).toEqual([0, 1, 2, 10, 11, 12, 13]);
    expect(towerRows(20, 1, 7, out)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(towerRows(20, 19, 7, out)).toEqual([0, 1, 2, 16, 17, 18, 19]);
    expect(towerRows(3, 0, 20, out)).toEqual([0, 1, 2]);
  });
});

describe("sectors", () => {
  it("marks fastest, own best and slower", () => {
    expect(markOf(0, 0, 0)).toBe("none");
    expect(markOf(25, 25, 26)).toBe("purple");
    expect(markOf(25, 25, 0)).toBe("purple");
    expect(markOf(25, 25, 24)).toBe("green");
    expect(markOf(26, 25, 30)).toBe("yellow");
  });
  it("times the others, but not the lap they joined in", () => {
    const timer = createSectorTimer([100, 200], 300);
    let t = 0;
    for (let d = 50; d <= 660; d += 10) timer.see(1, d % 300, (t += 0.5));
    expect([...timer.best]).toEqual([5, 5, 5]);
    timer.reset();
    expect([...timer.best]).toEqual([0, 0, 0]);
  });
  it("gives the delta to the best lap at each mark and at the line", () => {
    const delta = createDelta();
    expect(delta.update([20, 0, 0], 0)).toBeNaN();
    // First lap done: it is the reference.
    expect(delta.update([20, 30, 25], 75)).toBeNaN();
    expect(delta.update([19, 0, 0], 75)).toBeCloseTo(-1);
    expect(delta.update([19, 31, 0], 75)).toBeCloseTo(0);
    // A faster lap: compared with the old best, then it becomes the reference.
    expect(delta.update([19, 31, 24], 74)).toBeCloseTo(-1);
    expect(delta.update([20, 0, 0], 74)).toBeCloseTo(1);
    delta.reset();
    expect(delta.update([20, 0, 0], 0)).toBeNaN();
  });
});

describe("car", () => {
  it("lights the revs towards the shift", () => {
    expect(revs(4000)).toBe(0);
    expect(revs(10600)).toBe(6);
    expect(revs(12000)).toBe(12);
  });
});

describe("race control", () => {
  const calm = { finished: 0, wrong: false, cut: false, wet: 0, wear: 0, aero: 1 };
  it("says what matters, the urgent first, and lets news go", () => {
    const messages = createMessages();
    expect(messages.next(calm, 0)).toBe("");
    expect(messages.next({ ...calm, cut: true }, 1)).toContain("Track limits");
    expect(messages.next({ ...calm, cut: true }, 8)).toBe("");
    expect(messages.next({ ...calm, cut: true, wrong: true }, 9)).toBe("Wrong way");
    expect(messages.next({ ...calm, wet: 0.4 }, 10)).toContain("wet");
    expect(messages.next({ ...calm, wet: 0.4, aero: 0.8 }, 30)).toContain("wing");
    expect(messages.next({ ...calm, finished: 3 }, 31)).toContain("P3");
  });
});

describe("map", () => {
  it("numbers the bends of a rounded square from the line", () => {
    const nodes: { pos: [number, number, number] }[] = [];
    let [x, z, heading] = [0, 0, 0];
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < 60 + 16; i++) {
        if (i >= 60) heading += Math.PI / 2 / 16;
        x += 5 * Math.cos(heading);
        z += 5 * Math.sin(heading);
        nodes.push({ pos: [x, 0, z] });
      }
    }
    const bends = bendsOf(nodes);
    expect(bends).toHaveLength(4);
    bends.forEach((at, k) => expect(Math.abs(at - (k * 76 + 68))).toBeLessThan(6));
  });
});
