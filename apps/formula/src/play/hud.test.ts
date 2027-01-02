import { Compound, Pit, Status } from "@vektor/formula-wasm";
import { describe, expect, it } from "vite-plus/test";
import {
  bendsOf,
  COMPOUNDS,
  createDelta,
  createMessages,
  deltaOf,
  flagAt,
  gapText,
  heatState,
  markerOf,
  postAt,
  markOf,
  revs,
  towerRows,
  shortBy,
  tyreSays,
  type Heard,
} from "./hud";

describe("tower", () => {
  it("writes a gap in seconds or laps", () => {
    expect(gapText(2.04, 65)).toBe("+2.0");
    expect(gapText(-0.1, 65)).toBe("+0.0");
    expect(gapText(140, 65)).toBe("+2 LAP");
  });
  it("marks a car that is out, in the pits or has a penalty", () => {
    expect(markerOf(0)).toBe("");
    expect(markerOf(Pit.called << Status.pit)).toBe("");
    expect(markerOf(Pit.in << Status.pit)).toBe("PIT");
    expect(markerOf(Pit.out << Status.pit)).toBe("PIT");
    expect(markerOf((1 << Status.out) | (Pit.in << Status.pit))).toBe("OUT");
  });
  it("tells the five compounds apart without colour", () => {
    expect(COMPOUNDS).toHaveLength(5);
    expect(new Set(COMPOUNDS.map((c) => c.letter)).size).toBe(5);
    expect(new Set(COMPOUNDS.map((c) => c.shape)).size).toBe(5);
    expect(new Set(COMPOUNDS.map((c) => c.colour)).size).toBe(5);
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
  it("does not mark a sector as best on a lap that does not count", () => {
    expect(markOf(25, 0, 0)).toBe("yellow");
  });
  it("takes the ghost's difference where there is one", () => {
    expect(deltaOf(-0.4, 1)).toBe(-0.4);
    expect(deltaOf(0, 1)).toBe(1);
    expect(deltaOf(0, Number.NaN)).toBeNaN();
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

describe("tyres", () => {
  it("says cold or hot against what the compound likes", () => {
    expect(heatState(100, Compound.medium)).toBe("good");
    expect(heatState(70, Compound.medium)).toBe("cold");
    expect(heatState(70, Compound.rain)).toBe("good");
    expect(heatState(100, Compound.rain)).toBe("hot");
  });
});

describe("race control", () => {
  const calm: Heard = {
    finished: 0,
    out: false,
    qualify: false,
    wrong: false,
    cut: false,
    yellow: 0,
    green: false,
    blue: false,
    penalty: 0,
    warnings: 0,
    broken: false,
    lastLap: false,
    chequered: false,
    pit: Pit.none,
    wet: 0,
    wear: 0,
    aero: 1,
    flat: false,
    bent: 0,
    under: 1,
    dry: 0,
  };
  const posts = [40, 330, 520, 800];
  it("knows the post of a place, round the lap", () => {
    expect(postAt(posts, 40)).toBe(0);
    expect(postAt(posts, 400)).toBe(1);
    expect(postAt(posts, 10)).toBe(3);
  });
  it("hears a yellow flag here or at the next post only", () => {
    expect(flagAt(1 << 2, posts, 400)).toBe(1);
    expect(flagAt(1 << 1, posts, 400)).toBe(1);
    expect(flagAt((1 << 1) | (1 << 17), posts, 400)).toBe(2);
    expect(flagAt(1 << 3, posts, 400)).toBe(0);
    expect(flagAt(1 << 0, posts, 900)).toBe(1);
  });
  it("says what matters, the urgent first, and lets news go", () => {
    const messages = createMessages();
    expect(messages.next(calm, 0)).toBe("");
    expect(messages.next({ ...calm, cut: true }, 1)).toContain("Track limits");
    expect(messages.next({ ...calm, cut: true }, 8)).toBe("");
    expect(messages.next({ ...calm, cut: true, wrong: true }, 9)).toBe("Wrong way");
    expect(messages.next({ ...calm, wet: 0.4 }, 10)).toContain("wet");
    expect(messages.next({ ...calm, wet: 0.4, aero: 0.9 }, 30)).toContain("wing damaged");
    expect(messages.next({ ...calm, finished: 3 }, 31)).toContain("P3");
  });
  it("says that a race is over before the flag", () => {
    expect(createMessages().next({ ...calm, finished: 19, out: true }, 1)).toBe("Out of the race");
  });
  it("shows flags, penalties, the last lap and the pits", () => {
    const messages = createMessages();
    expect(messages.next({ ...calm, yellow: 1 }, 1)).toContain("Yellow");
    expect(messages.next({ ...calm, yellow: 2 }, 2)).toContain("Double yellow");
    expect(messages.next({ ...calm, green: true }, 3)).toContain("Green");
    expect(messages.next({ ...calm, blue: true }, 10)).toContain("Blue");
    expect(messages.next({ ...calm, warnings: 1 }, 11)).toContain("Warning 1");
    expect(messages.next({ ...calm, warnings: 1, penalty: 5 }, 12)).toContain("5 s");
    expect(messages.next({ ...calm, warnings: 1, penalty: 5, broken: true }, 30)).toContain(
      "broken",
    );
    expect(messages.next({ ...calm, lastLap: true }, 40)).toBe("Last lap");
    expect(messages.next({ ...calm, chequered: true }, 50)).toContain("Chequered");
    expect(messages.next({ ...calm, pit: Pit.called }, 60)).toContain("Box");
    expect(messages.next({ ...calm, pit: Pit.called }, 70)).toBe("");
    expect(messages.next({ ...calm, pit: Pit.in }, 71)).toContain("Pit lane");
    expect(messages.next({ ...calm, pit: Pit.in }, 90)).toContain("Pit lane");
  });
  it("forgets with a new race", () => {
    const messages = createMessages();
    expect(messages.next({ ...calm, warnings: 1 }, 1)).toContain("Warning");
    messages.reset();
    expect(messages.next(calm, 0)).toBe("");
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

describe("the page of the car", () => {
  it("knows how many laps the fuel lacks, and says nothing where nobody knows", () => {
    expect(shortBy(10, 1.5, 5)).toBe(0);
    expect(shortBy(6, 1.5, 5)).toBe(1);
    expect(shortBy(6, 0, 5)).toBe(0);
  });
  it("names what is wrong with a tyre, the worst first", () => {
    expect(tyreSays(0, 1, 1)).toBe("No air");
    expect(tyreSays(1.6, 0.5, 1)).toBe("Flat spot");
    expect(tyreSays(1.6, 0, 0.6)).toBe("Dirty");
    expect(tyreSays(1.6, 0, 0)).toBe("");
  });
});
