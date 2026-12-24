import { CommandKind, Flag, flag, Hero, LAYOUT, Place, type Valley } from "@vektor/longshadow-wasm";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createStory, type Texts } from "./index";
import { reading } from "./rules";
import type { StoryWindow } from "./window";

const spot = (x: number, z: number) => ({ place: Place.haverley, at: [x, z] as const, yaw: 0 });

const TEXTS: Texts = {
  TALKS: [
    {
      person: "Bram Osk",
      spots: [spot(0, 0)],
      start: [{ when: { has: [400] }, node: "again" }, { node: "a" }],
      nodes: {
        a: { say: ["one", "two"], sets: [400], choices: [{ text: "go", to: "b" }, { text: "no" }] },
        b: { say: ["three"] },
        again: { say: ["again"] },
      },
    },
    {
      person: "Lotte Weir",
      held: {},
      spots: [spot(100, 0)],
      start: [{ node: "a" }],
      nodes: { a: { say: ["still"] } },
    },
  ],
  VOICES: [{ who: "Oda", when: { has: [401] }, say: ["hello", "there"], sets: [402] }],
  NOTES: [{ id: "n", title: "A letter", spot: spot(200, 0), say: ["dear"], sets: [403] }],
  PAGES: [
    { title: "Home", lines: [{ when: { has: [400] }, text: "met" }], done: { has: [401] } },
    { title: "Unknown", lines: [{ when: { has: [499] }, text: "never" }] },
  ],
};

function fakeSim() {
  const sim = { words: new Uint32Array(LAYOUT.words), floats: new Float32Array(LAYOUT.floats) };
  const at = LAYOUT.words - 16;
  const put = (f: number, on = true) => {
    const bit = 1 << (f & 31);
    sim.words[at + (f >> 5)] = on
      ? sim.words[at + (f >> 5)]! | bit
      : sim.words[at + (f >> 5)]! & ~bit;
  };
  return { sim, put };
}

function setup(still = false) {
  const { sim, put } = fakeSim();
  const shown: Record<string, unknown> = {};
  const show =
    (key: string) =>
    (...args: unknown[]) =>
      void (shown[key] = args[0] === null ? null : args);
  const view: StoryWindow = {
    talk: show("talk"),
    pick: show("pick"),
    note: show("note"),
    journal: show("journal"),
    ending: show("ending"),
    voice: show("voice"),
    notice: show("notice"),
    prompt: show("prompt"),
  };
  const sent: number[] = [];
  // As in the game, the words only show a flag after the next `view`.
  const valley = {
    command: (kind: number, value: number) => {
      expect(kind).toBe(CommandKind.setFlag);
      sent.push(value);
    },
  } as Pick<Valley, "command">;
  const make = () => createStory(sim, valley, {} as HTMLElement, still, TEXTS, () => view);
  const story = make();
  const walk = (x: number, z = 1) => {
    sim.floats[Hero.pos] = x;
    sim.floats[Hero.pos + 2] = z;
    story.update(1 / 60, 0);
  };
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) story.update(0.1, 0);
  };
  return { sim, put, story, shown, sent, walk, wait };
}

test("talks to whoever is near, and sees its own flags at once", () => {
  const { story, shown, sent, walk } = setup();
  walk(50);
  expect(story.near).toBe("");
  walk(1);
  expect(story.near).toBe("Talk to Bram Osk");
  story.use();
  expect(story.busy).toBe(true);
  expect(story.near).toBe("");
  expect(shown["talk"]).toEqual(["Bram Osk", "one", []]);
  story.next();
  expect(shown["talk"]).toEqual(["Bram Osk", "two", ["go", "no"]]);
  story.next();
  expect(story.busy).toBe(true);
  story.next(1);
  expect(story.busy).toBe(false);
  expect(shown["talk"]).toBeNull();
  expect(sent).toEqual([400]);
  walk(1);
  story.use();
  expect(shown["talk"]).toEqual(["Bram Osk", "again", []]);
});

test("a talk closes when Tam is gone, a held one also when the lamp changes", () => {
  const { sim, story, walk } = setup();
  walk(1);
  story.use();
  walk(4.5, 0);
  expect(story.busy).toBe(true);
  walk(6, 0);
  expect(story.busy).toBe(false);
  walk(100);
  expect(story.near).toBe("Look at Lotte Weir");
  story.use();
  sim.floats[Hero.lamp] = 1;
  walk(100);
  expect(story.busy).toBe(false);
  walk(100);
  expect(story.near).toBe("Talk to Lotte Weir");
});

test("notes are read at once", () => {
  const { story, shown, sent, walk } = setup();
  walk(200);
  expect(story.near).toBe("Read: A letter");
  story.use();
  expect(story.busy).toBe(true);
  expect(shown["note"]).toEqual(["A letter", ["dear"]]);
  expect(sent).toEqual([403]);
  story.next();
  expect(story.busy).toBe(false);
  expect(shown["note"]).toBeNull();
});

test("a voice plays once, line after line, and waits for talks", () => {
  const { put, story, shown, sent, walk, wait } = setup();
  walk(50);
  put(401);
  walk(50);
  expect(shown["voice"]).toEqual(["Oda", "hello"]);
  expect(sent).toEqual([402]);
  expect(story.busy).toBe(false);
  wait(2);
  expect(shown["voice"]).toEqual(["Oda", "there"]);
  wait(2.5);
  expect(shown["voice"]).toBeNull();
  wait(3);
  expect(shown["voice"]).toBeNull();
});

test("the journal shows what is known, and what is done", () => {
  const { put, story, shown, walk } = setup();
  put(400);
  put(401);
  walk(50);
  story.journal();
  expect(shown["journal"]).toEqual([[{ title: "Home", lines: ["met"], done: true }]]);
  expect(story.busy).toBe(false);
  story.journal(false);
  expect(shown["journal"]).toBeNull();
});

test("a found minute is told, a loaded save is not", () => {
  const { put, shown, walk, wait } = setup();
  put(Flag.MINUTES);
  walk(50);
  expect(shown["notice"]).toBeUndefined();
  put(Flag.MINUTES + 1);
  walk(50);
  expect(shown["notice"]).toEqual([expect.any(String), expect.any(String), "2 of 24"]);
  wait(8);
  expect(shown["notice"]).toBeNull();
  for (let i = 2; i < 7; i++) put(Flag.MINUTES + i);
  walk(50);
  expect(shown["notice"]).toBeNull();
});

test("readings follow, and the ending plays once the hour has struck", () => {
  const { put, story, shown, sent, walk, wait } = setup();
  put(Flag.WALL_GAP);
  walk(1);
  expect(sent).toEqual([reading("wall")]);
  expect(story.fate).toBeNull();
  story.use();
  put(Flag.HOUR_STRUCK);
  walk(1);
  expect(story.busy).toBe(true);
  expect(story.beat).toBe("strike");
  expect(story.fate?.wall).toBe("safe");
  expect(shown["talk"]).toBeNull();
  expect(shown["ending"]).toBeTruthy();
  wait(600);
  expect(story.busy).toBe(false);
  expect(story.beat).toBeNull();
  expect(shown["ending"]).toBeNull();
  expect(sent.filter((f) => f === Flag.EVENING)).toHaveLength(1);
});

afterEach(() => vi.unstubAllGlobals());

/** Listeners of the page, and a key sent to them. True: the story took it. */
function keyboard() {
  const on: Record<string, (e: unknown) => void> = {};
  vi.stubGlobal("addEventListener", (type: string, f: (e: unknown) => void) => (on[type] = f));
  const press = (code: string, repeat = false) => {
    let taken = false;
    on["keydown"]!({ code, repeat, preventDefault: () => (taken = true) });
    return taken;
  };
  return { on, press };
}

test("everything works by keys, and a held key does not run on", () => {
  const { press } = keyboard();
  const { story, shown, sent, walk } = setup();
  walk(50);
  expect(press("KeyE")).toBe(false);
  expect(press("Space")).toBe(false);
  walk(1);
  expect(press("KeyE")).toBe(true);
  press("KeyE", true);
  expect(shown["talk"]).toEqual(["Bram Osk", "one", []]);
  press("Space");
  press("ArrowDown");
  expect(shown["pick"]).toEqual([1]);
  press("ArrowDown");
  expect(shown["pick"]).toEqual([0]);
  press("Enter");
  expect(shown["talk"]).toEqual(["Bram Osk", "three", []]);
  press("Escape");
  expect(story.busy).toBe(false);
  expect(sent).toEqual([400]);
  press("KeyE");
  press("Escape");
  press("KeyJ");
  expect(shown["journal"]).toBeTruthy();
  press("Escape");
  expect(shown["journal"]).toBeNull();
});

test("a number chooses", () => {
  const { press } = keyboard();
  const { story, shown, walk } = setup();
  walk(1);
  story.use();
  story.next();
  expect(press("Digit2")).toBe(true);
  expect(shown["talk"]).toBeNull();
});

test("a gamepad acts on presses only", () => {
  const { on } = keyboard();
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
  vi.stubGlobal("navigator", { getGamepads: () => [{ buttons }] });
  const { story, shown, walk } = setup();
  on["gamepadconnected"]!({});
  walk(1);
  buttons[2]!.pressed = true;
  walk(1);
  walk(1);
  expect(shown["talk"]).toEqual(["Bram Osk", "one", []]);
  buttons[2]!.pressed = false;
  buttons[1]!.pressed = true;
  walk(1);
  expect(story.busy).toBe(false);
});

test("while a menu is open the gamepad does nothing, and a held button stays spent", () => {
  const { on } = keyboard();
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
  vi.stubGlobal("navigator", { getGamepads: () => [{ buttons }] });
  const { story, walk } = setup();
  on["gamepadconnected"]!({});
  walk(1);
  story.muted = true;
  buttons[2]!.pressed = true;
  walk(1);
  expect(story.busy).toBe(false);
  story.muted = false;
  walk(1);
  expect(story.busy).toBe(false);
});

test("a reset drops the talk and the voice line of the game before", () => {
  const { put, story, shown, walk, wait } = setup();
  put(401);
  walk(50);
  expect(shown["voice"]).toEqual(["Oda", "hello"]);
  put(401, false);
  put(402, false);
  story.reset();
  expect(shown["voice"]).toBeNull();
  wait(20);
  expect(shown["voice"]).toBeNull();
});

test("stills can open the window from the query", () => {
  vi.stubGlobal("location", { search: "?talk=bram&line=2" });
  const talking = setup(true);
  talking.walk(50);
  talking.walk(50);
  expect(talking.story.busy).toBe(true);
  expect(talking.shown["talk"]).toEqual(["Bram Osk", "three", []]);
  vi.stubGlobal("location", { search: "?journal" });
  const other = setup(true);
  other.walk(50);
  expect(other.shown["journal"]).toBeTruthy();
});

test("the fake sim reads like the real one", () => {
  const { sim, put } = fakeSim();
  put(Flag.LAMPS);
  expect(flag(sim, Flag.LAMPS)).toBe(true);
});
