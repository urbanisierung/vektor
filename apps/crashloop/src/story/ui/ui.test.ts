/** The pure parts of the display and the boards. */
import { INCIDENTS } from "@vektor/incidents";
import { describe, expect, it } from "vite-plus/test";
import { PLACE_PLAN, AREAS } from "../../building/plan";
import { contentOf } from "../content";
import { EXAMPLE } from "@vektor/incidents/example";
import type { Save, StoryView } from "../view";
import { boardLayout, cardState } from "./board";
import { errandRows } from "./errands";
import { lessonDid, lessonStart, LESSON_STEPS } from "./lesson";
import { arrowTurn, floorOf, labelOf, mapPoint, panOf } from "./map";
import { spans } from "./text";
import { questOf, splitPrompt } from "./quest";
import { duration, rankOf, RANKS, starLines } from "./results";

const content = contentOf([EXAMPLE]);
const score = { hints: 0, commands: 3, par: 4, seconds: 75, harmed: [] };
const save: Save = { done: {}, current: null, errands: {}, badges: [] };
const view: StoryView = {
  phase: "broken",
  progress: 1,
  incident: "monday-hunter",
  problem: 1,
  problems: 2,
  hints: [],
  hintsLeft: 3,
  score,
  talks: [],
  offer: null,
  save,
};

describe("quest", () => {
  it("says what is wrong and where", () => {
    const model = questOf(content, view);
    expect(model.problem).toBe("Ready, Willing, Unreachable");
    expect(model.alert).toContain("console-frontend");
    expect(model.room).toBe("Console Hall");
    expect(model.lamps).toEqual(["solved", "current"]);
  });
  it("keeps the surprise while it breaks", () => {
    const model = questOf(content, { ...view, phase: "breaking" });
    expect(model.alert).toBeNull();
    expect(model.line).toContain("Something just changed");
  });
  it("has nothing to tell while roaming", () => {
    const model = questOf(content, { ...view, phase: "roam", incident: null });
    expect(model).toMatchObject({
      title: null,
      lamps: [],
      line: "Nothing is on fire. Suspicious.",
    });
  });
  it("splits a key off a prompt", () => {
    expect(splitPrompt("E  use the terminal")).toEqual(["E", "use the terminal"]);
    expect(splitPrompt("Just words")).toEqual([null, "Just words"]);
  });
});

describe("board", () => {
  it("places all ten without overlap, after what they need", () => {
    const places = boardLayout(INCIDENTS);
    expect(places.size).toBe(10);
    for (const [id, { column, row }] of places) {
      for (const before of INCIDENTS[id]!.after)
        expect(places.get(before)!.column).toBeLessThan(column);
      for (const [other, p] of places)
        if (other !== id && p.column === column)
          expect(Math.abs(p.row - row)).toBeGreaterThanOrEqual(1);
    }
  });
  it("knows the state of a card", () => {
    const two = contentOf([EXAMPLE]);
    expect(cardState(two, view, "monday-hunter")).toBe("current");
    expect(cardState(two, view, "full-disk")).toBe("unwritten");
    const roam = { ...view, incident: null };
    expect(cardState(two, roam, "monday-hunter")).toBe("open");
    expect(
      cardState(
        two,
        { ...roam, save: { ...save, done: { "monday-hunter": score } } },
        "monday-hunter",
      ),
    ).toBe("solved");
    const locked = contentOf([
      {
        author: "t",
        incidents: [
          { ...EXAMPLE.incidents[0]!, id: "b", after: ["a"] },
          { ...EXAMPLE.incidents[0]!, id: "a" },
        ],
      },
    ]);
    expect(cardState(locked, roam, "b")).toBe("locked");
  });
});

describe("results", () => {
  it("formats time", () => {
    expect(duration(75)).toBe("1 min 15 s");
    expect(duration(3700)).toBe("1 h 1 min");
    expect(duration(9.6)).toBe("10 s");
  });
  it("gives a reason for each missing star", () => {
    const lines = starLines({ hints: 2, commands: 99, par: 4, seconds: 1, harmed: ["a/b"] });
    expect(lines.map((l) => l.won)).toEqual([true, false, false, false]);
    expect(lines[1]!.reason).toContain("2 hints");
    const none = starLines({ hints: 0, commands: 1, par: 4, seconds: 1, harmed: [] })[1]!;
    expect(none.reason).toContain("hint");
  });
  it("has twelve ranks, the best for four stars at tier five", () => {
    expect(RANKS).toHaveLength(12);
    expect(rankOf(1, 1)).toBe(RANKS[0]);
    expect(rankOf(4, 5)).toBe(RANKS[11]);
  });
});

describe("map", () => {
  it("knows the floor", () => {
    expect([0, 1.6, 4, 5.6, 8, 9.6].map(floorOf)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it("draws front down and right right", () => {
    expect(mapPoint(5, 20)).toEqual([5, 20]);
    expect(arrowTurn(Math.PI / 2)).toBeCloseTo(-90);
  });
  it("fits every label into its room", () => {
    for (const area of AREAS) {
      const label = labelOf(area);
      const [width, height] = [area.max[0] - area.min[0], area.max[2] - area.min[2]];
      const [long, short] = label.upright ? [height, width] : [width, height];
      let tall = 0;
      for (const line of label.lines) {
        expect(line.text.length * line.size * 0.6, `${area.id}: ${line.text}`).toBeLessThanOrEqual(
          long - 0.4,
        );
        tall += line.size * 1.2;
      }
      expect(tall, area.id).toBeLessThanOrEqual(short - 0.4);
    }
    expect(PLACE_PLAN.every((a) => labelOf(a).lines.length > 0)).toBe(true);
  });
});

describe("errands", () => {
  const errand = {
    id: "donut",
    title: "The donut affair",
    from: 1 as const,
    steps: [
      { text: "Find the box", find: "x" },
      { text: "Ask M.", visit: "desk" as const },
    ],
    reward: "A donut. Stale.",
  };
  it("hides what has not begun", () => {
    expect(errandRows([errand], {}, new Map(), 0)).toEqual([]);
  });
  it("shows the present step, then the reward for 8 seconds", () => {
    expect(errandRows([errand], { donut: 1 }, new Map(), 0)[0]).toMatchObject({
      text: "Ask M.",
      done: false,
    });
    const at = new Map([["donut", 1000]]);
    expect(errandRows([errand], { donut: 2 }, at, 8000)[0]).toMatchObject({
      text: errand.reward,
      done: true,
    });
    expect(errandRows([errand], { donut: 2 }, at, 9001)).toEqual([]);
  });
});

describe("lesson", () => {
  it("goes step by step and counts steps done out of order", () => {
    let state = lessonStart([]);
    expect(state.step).toBe("walk");
    state = lessonDid(state, "laptop");
    expect(state.step).toBe("walk");
    state = lessonDid(lessonDid(lessonDid(state, "walk"), "look"), "run");
    expect(state.step).toBe("pods");
  });
  it("is over when all is done", () => {
    expect(lessonStart([...LESSON_STEPS]).step).toBeNull();
    expect(lessonStart(["walk", "nonsense"]).done).toEqual(["walk"]);
  });
});

describe("text", () => {
  it("marks code and bold, and leaves the rest alone", () => {
    expect(spans("run `kubectl get` **now** <b>")).toEqual([
      { kind: "plain", text: "run " },
      { kind: "code", text: "kubectl get" },
      { kind: "plain", text: " " },
      { kind: "bold", text: "now" },
      { kind: "plain", text: " <b>" },
    ]);
  });
});

describe("map on a phone", () => {
  it("pans a wide floor to where the player stands", () => {
    expect(panOf(0, "-30 -23 60 46", 690, 360)).toBe(165);
    expect(panOf(-30, "-30 -23 60 46", 690, 360)).toBe(0);
    expect(panOf(30, "-30 -23 60 46", 690, 360)).toBe(330);
  });
});
