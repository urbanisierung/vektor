import { describe, expect, it } from "vite-plus/test";
import { advice, createRecorder, type Landing, picture, stars, verdict } from "./debrief";
import { fieldOf, schoolIn } from "./fields";
import { advise, freeSpot, freeWater, landHere, turnTo } from "./guide";
import { windOf, windText } from "./lesson";
import { LESSONS, nextOf } from "./lessons";
import { createLogbook, parseLogbook } from "./logbook";
import { whites } from "./lamps";
import { createSeen } from "./seen";
import { LEVELS, nextLevel, trainingLesson, usualTraining } from "./trainer";
import { createFollow, frames, glide } from "./ways";
import { howFor, unheld } from "./words";
import { practise, told } from "./world";

const landing = (more: Partial<Landing> = {}): Landing => {
  const way = new Float32Array(3 * 40);
  for (let i = 0; i < 40; i++) way.set([-2000 + i * 55, 0, glide(-2000 + i * 55)], i * 3);
  return {
    aircraft: 0,
    along: 260,
    off: 1,
    sink: 120,
    knots: 60,
    aside: 0,
    marks: [1, 1, 1, 1],
    way,
    air: null,
    glided: false,
    shown: false,
    ...more,
  };
};

describe("the debrief", () => {
  it("names the one thing that was furthest off", () => {
    expect(advice(landing())).toBe("");
    expect(advice(landing({ sink: 500 }))).toContain("sooner");
    expect(advice(landing({ along: 10 }))).toContain("short");
    expect(advice(landing({ knots: 80 }))).toContain("65 knots");
    expect(advice(landing({ off: -20 }))).toContain("20 metres left");
    const high = landing();
    for (let i = 2; i < high.way.length; i += 3) high.way[i]! += 40;
    expect(advice(high)).toContain("high");
    // Without the engine there is neither an ideal way nor power to take off.
    expect(advice({ ...high, glided: true })).toBe("");
    expect(advice({ ...high, glided: true, along: 700 })).toContain("Flaps sooner");
    expect(verdict([1, 1, 1, 1], 0)).toBe("A landing to frame.");
    expect(verdict([0.9, 0.9, 0.1, 0.9], 2)).toContain("still");
  });
  it("draws both ways without a number that is none", () => {
    for (const aircraft of [0, 1, 2])
      expect(picture(landing({ aircraft }), 2000)).not.toMatch(/NaN|Infinity|undefined/);
    expect(stars(90)).toBe("★★★");
  });
  it("keeps the way of the last try only, and where it touched", () => {
    const r = createRecorder();
    const s = { ...createSeen(), knots: 64, climb: -200 };
    const fly = (from: number): void => {
      for (let i = 0; i < 300; i++) {
        s.along = from + i;
        s.carried = i > 290;
        r.update(s, 0.05);
      }
    };
    fly(-3000);
    // Put back to the start.
    fly(-100);
    const l = r.landing(0, null)!;
    expect(l.along).toBe(191);
    expect(l.sink).toBeCloseTo(200, 0);
    expect(l.way[0]).toBeGreaterThan(-101);
  });
});

describe("the trainer", () => {
  it("helps less after two good landings, more after a bad one", () => {
    expect(nextLevel(0, 0, 90)).toBe(0);
    expect(nextLevel(0, 80, 90)).toBe(1);
    expect(nextLevel(LEVELS.length - 1, 90, 90)).toBe(LEVELS.length - 1);
    expect(nextLevel(2, 90, 20)).toBe(1);
  });
  it("begins a little elsewhere each time", () => {
    const starts = [0, 1, 2, 3].map((n) => {
      const from = trainingLesson(0, usualTraining(), 1, n).steps[0]!.from;
      return JSON.stringify(from);
    });
    expect(new Set(starts).size).toBe(4);
  });
});

describe("the logbook", () => {
  it("keeps what was rough until that part is flown again, and each licence once", () => {
    let text: string | null = null;
    const store = { getItem: () => text, setItem: (_: string, v: string) => void (text = v) };
    const book = createLogbook(store);
    book.flown("kite-landing", [3]);
    book.licence("kite-check", "New York");
    book.licence("kite-check", "Karlsruhe");
    const again = createLogbook(store);
    expect(again.refresh(["kite-landing"])).toEqual([{ id: "kite-landing", step: 3 }]);
    expect(again.book.licences["kite-check"]!.place).toBe("New York");
    again.flown("kite-landing", [], 3);
    expect(again.refresh(["kite-landing"])).toEqual([]);
  });
  it("bears anything in the storage", () => {
    for (const text of [
      null,
      "",
      "[]",
      "7",
      '{"lessons":{"a":3,"__proto__":{"times":1}}}',
      '{"training":{"wind":"x","help":99}}',
    ])
      expect(parseLogbook(text).training).toEqual(usualTraining());
  });
});

describe("the guide", () => {
  const field = fieldOf(schoolIn("new-york"), 0)!;
  it("says first what is urgent", () => {
    const s = { ...createSeen(), engine: true, knots: 95, up: 1500, along: -5000 };
    const say = (more: object, aircraft = 0) => advise({ ...s, ...more }, aircraft, field, "").say;
    expect(say({ knots: 50 })).toContain("Too slow");
    expect(say({ knots: 50 }, 2)).not.toContain("Too slow");
    expect(say({ up: 200 })).toContain("Low");
    expect(say({ carried: true, engine: false })).toContain("engine");
    expect(say({ carried: true, brake: true })).toContain("brake");
    expect(say({})).toContain("5.0 km straight ahead");
    expect(turnTo(10, 300)).toBe("to your left");
    expect(advise(s, 0, null, "").lands).toBe(false);
  });
  it("finds water and lawns that are free", () => {
    const lie = {
      cover: (x: number) => (x > 2000 ? 1 : 3),
      ground: () => 0,
      top: (x: number, z: number) => (x < 1000 && Math.abs(z) < 400 ? 20 : 0),
      // A bridge over it, which `top` does not know.
      solid: (x: number, z: number) => (x < 1000 && Math.abs(z) < 700 ? 40 : 0),
    };
    const water = freeWater(lie, 0, 0, 0, [0, 0])!;
    for (const a of [0, 600, 1200])
      expect(water.x + Math.sin(water.heading) * a).toBeGreaterThan(2000);
    const spot = freeSpot(lie, 0, 0, 0)!;
    expect(lie.solid(spot.x, spot.z)).toBe(0);
    expect(spot.x).toBeLessThan(2000);
    expect(freeWater({ ...lie, cover: () => 3 }, 0, 0, 0, [0, 0])).toBeNull();
  });
  it("has short words for every moment of the way in", () => {
    for (const aircraft of [0, 1, 2]) {
      const { steps } = landHere(aircraft, field, () => 0);
      const s = { ...createSeen(), along: 3000, off: -2500, feet: 1500 };
      const way = createFollow(
        frames(
          [
            [3000, -2500, 400],
            [0, -1500, 300],
            [-1900, 0, 100],
          ],
          330,
        ),
      );
      const t = { time: 0, feet: 0, heading: 0, tried: 0, round: 0, asked: "", way };
      for (const { say } of steps)
        expect((typeof say === "string" ? say : say(field, s, t)).length).toBeLessThan(125);
    }
  });
});

it("four white lamps are too high, two and two are right, none too low", () => {
  expect([0.03, 0.053, 0.06, 0.067, 0.09].map((slope) => whites(1000 * slope, 1000))).toEqual([
    0, 1, 2, 3, 4,
  ]);
});

it("wind comes from where it is said to", () => {
  const field = { ...fieldOf(schoolIn("new-york"), 0)!, heading: 0 };
  const [x, z] = windOf({ from: -90, knots: 10 }, field, [0, 0]);
  expect(x).toBeGreaterThan(5);
  expect(z).toBeCloseTo(0);
  expect(windText({ from: -80, knots: 9 })).toBe("9 knots from the left");
  expect(windText({ from: 0, knots: 10 })).toBe("10 knots from ahead");
});

it("every step names what the hands do for keys, mouse, pad and fingers", () => {
  for (const { steps, aircraft, id } of LESSONS)
    for (const { how } of steps)
      for (const hand of ["keys", "mouse", "pad", "touch"] as const) {
        const text = howFor(how ?? "", hand, aircraft, false);
        expect(text, id).not.toMatch(/[{}]|undefined/);
        expect(text.length, text).toBeLessThan(110);
      }
});

it("the next lesson is the first that is still open", () => {
  expect(nextOf(0, () => false)!.id).toBe("kite-first");
  expect(nextOf(2, (id) => id === "wasp-hover")!.id).toBe("wasp-fly");
  expect(nextOf(1, () => true)).toBeNull();
});

describe("keys that the player has changed", () => {
  it("are what the card says", () => {
    const keys = { up: "KeyK", brakes: "KeyZ", more: "KeyW" };
    expect(howFor("{pull} a little, then {brakes}", "keys", 0, false, keys)).toBe(
      "K a little, then hold Z",
    );
    expect(howFor("{power}", "keys", 0, false, keys)).toBe("W and Ctrl");
    // W was given away: only the arrow is left to push.
    expect(howFor("{push}", "keys", 0, false, keys)).toBe("↑");
    expect(howFor("{push}", "keys", 0)).toBe("↑ or W");
    expect(howFor("{pull}", "pad", 0, false, keys)).toBe("Left stick back");
  });
});

it("asks for no lever that the instructor holds", () => {
  expect(unheld("{less}, then {pull} a little", true)).toBe("{pull} a little");
  expect(unheld("{less}, then {pull} a little", false)).toBe("{less}, then {pull} a little");
  expect(unheld("{steer} for the aim, {power} for the height", true)).toBe("{steer} for the aim");
  expect(unheld("{less}", true)).toBe("{less}");
});

describe("a step that is read", () => {
  it("goes on at Enter though another dial is looked up right after", async () => {
    const { teacher, log } = await practise(
      "kite-cockpit",
      (hands, d, s, { teacher: t }) => {
        told(hands, d, s, { teacher: t, seconds: 0, flaps: () => {}, engine: () => {} });
        if (!t.step?.read) return;
        t.ask("");
        t.ask("compass");
      },
      "new-york",
      { most: 2 },
    );
    expect(teacher.index, log.join("\n")).toBeGreaterThan(2);
  }, 30_000);
});
