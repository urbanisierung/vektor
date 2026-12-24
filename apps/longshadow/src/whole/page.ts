/**
 * The pilot's host in the built page: reads what a player sees and does what a player does, with key events. Only the
 * stick and buttons go past the page, into the sim's `set_input`. Bundled and injected by `scripts/play.mjs`, which
 * also puts the clock, `window.play`, into the page.
 */
import { flag, LAYOUT, openValley } from "@vektor/longshadow-wasm";
import { type Controls, packControls, type Sim, SOLID_STRIDE } from "@vektor/shell";
import { createNav } from "./nav";
import { createPilot, type Host, type Pilot } from "./pilot";

/** Made by the script that runs before the page. */
interface Clock {
  exports: WebAssembly.Exports;
  device: GPUDevice;
  drawing: boolean;
  /** Controls that go to the sim instead of the page's. */
  input: Uint32Array | null;
  /** Sim ticks and frames since the pilot took over. */
  steps: number;
  frames: number;
  take(): void;
  /** Runs one frame, this many milliseconds after the last. */
  frame(ms: number): void;
  painted(): Promise<void>;
  flush(): Promise<void>;
}

type Route = (pilot: Pilot) => Promise<void>;
export type Routes = Readonly<Record<string, Route | readonly Route[]>>;
/** What a route remembers over a reload. */
export interface Memory {
  said: string[];
  heard: string[];
}

const TICK_MS = 1000 / 60;
const BUSY = ".story-talk:not([hidden]), .story-note:not([hidden]), .story-ending:not([hidden])";

const find = (selector: string) => document.querySelector<HTMLElement>(selector);
const key = (type: "keydown" | "keyup", code: string): void => {
  dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
};
const tap = (code: string): void => {
  key("keydown", code);
  key("keyup", code);
};

const busy = (): boolean => find(BUSY) !== null;

function attach(clock: Clock): { host: Host & { shot(name: string): Promise<void> }; sim: Sim } {
  const x = clock.exports as unknown as Record<string, (...args: number[]) => number> & {
    memory: WebAssembly.Memory;
    fight(i: number, tick: number): bigint;
  };
  const buffer = x.memory.buffer as ArrayBuffer;
  const floats = new Float32Array(buffer, x["floats"]!(), LAYOUT.floats);
  const words = new Uint32Array(buffer, x["words"]!(), LAYOUT.words);
  const solidCount = new Uint32Array(buffer, x["layout"]!(), 7)[5]!;
  const solids = new Float32Array(buffer, x["solids"]!(), solidCount * SOLID_STRIDE);
  const sim = { exports: clock.exports, words, floats, solids, solidCount } as unknown as Sim;

  const packed = new Uint32Array(2);
  /** An hour key that is down until a frame has seen it. */
  let held = "";
  let ticks = 0;

  clock.take();
  const host: Host & { shot(name: string): Promise<void> } = {
    floats,
    words,
    has: (i) => flag(sim, i),
    async step(controls: Readonly<Controls>) {
      // While somebody speaks the page's own controls are neutral.
      packControls(busy() ? { ...controls, x: 0, y: 0, buttons: 0 } : controls, packed);
      clock.input = packed;
      const before = clock.steps;
      for (let tries = 0; clock.steps === before; tries++) {
        if (tries === 10) throw new Error("the world stands still: is a menu open?");
        clock.frame(TICK_MS);
        // Off by rounding, at the edge between two ticks: move to the middle of one.
        if (clock.steps !== before + 1) clock.frame(TICK_MS / 2);
      }
      if (held) {
        key("keyup", held);
        held = "";
      }
      if (++ticks % 30 === 0) await clock.flush();
    },
    turn(hour) {
      held = `Digit${hour + 1}`;
      key("keydown", held);
    },
    near: () => find(".story-prompt:not([hidden]) span")?.textContent ?? "",
    busy,
    choices: () =>
      [...document.querySelectorAll(".story-talk:not([hidden]) .story-choice")].map(
        (b) => b.textContent ?? "",
      ),
    use: () => tap("KeyE"),
    next(choice) {
      if (choice === undefined) tap("KeyE");
      else if (choice < 4) tap(`Digit${choice + 1}`);
      // There are keys for four choices only.
      else document.querySelectorAll<HTMLElement>(".story-choice")[choice]!.click();
    },
    fight(i, tick) {
      const bits = x.fight(i, tick);
      const low = Number(bits & 0xffffffffn);
      return {
        x: ((low << 24) >> 24) / 127,
        y: ((low << 16) >> 24) / 127,
        buttons: low >>> 16,
        yaw: (Number((bits >> 32n) & 0xffffn) / 65536) * 2 * Math.PI,
        pitch: 0,
      };
    },
    say: (what) => console.log(`pilot: ${what}`),
    async shot(name) {
      clock.drawing = true;
      // Enough frames for the temporal anti-aliasing, with the world standing still.
      for (let i = 0; i < 8; i++) {
        clock.frame(0);
        await clock.flush();
      }
      await clock.painted();
      await (window as unknown as { saveShot(name: string): Promise<void> }).saveShot(name);
      clock.drawing = false;
    },
  };
  return { host, sim };
}

/** Puts `window.route(name, part, memory)` into the page. */
export function install(routes: Routes): void {
  const run = async (name: string, part: number, memory: Memory) => {
    const route = routes[name];
    if (!route) throw new Error(`no route "${name}", there are: ${Object.keys(routes).join(", ")}`);
    const clock = (window as unknown as { play: Clock }).play;
    const { host, sim } = attach(clock);
    const pilot = createPilot(host, createNav(sim, openValley(sim)));
    for (const s of memory.said) pilot.said.add(s);
    for (const s of memory.heard) pilot.heard.add(s);
    const parts = typeof route === "function" ? [route] : route;
    await parts[part]!(pilot);
    return { parts: parts.length, said: [...pilot.said], heard: [...pilot.heard] };
  };
  Object.assign(window, { route: run });
}
