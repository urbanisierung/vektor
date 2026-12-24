/**
 * The pilot's host for `scripts/fingers.mjs`: the same knowledge of where to go as `page.ts`, but every step is what two
 * thumbs do on the touch controls. The sim is only read.
 */
import {
  Act,
  Button,
  flag,
  Foe,
  FoeAct,
  FOE_STRIDE,
  FOES_AT,
  FoeKind,
  Hero,
  HeroBit,
  Hour,
  LAYOUT,
  MAX_FOES,
  openValley,
  World,
} from "@vektor/longshadow-wasm";
import { type Controls, RANGE, type Sim, SOLID_STRIDE } from "@vektor/shell";
import { createNav } from "./nav";
import { createPilot, type Host } from "./pilot";
import { nine, opening } from "./routes";

/** Made by `scripts/prepare.mjs`. */
interface Clock {
  exports: WebAssembly.Exports;
  drawing: boolean;
  sent: [number, number] | null;
  steps: number;
  take(): void;
  frame(ms: number): void;
  painted(): Promise<void>;
  flush(): Promise<void>;
}
type Op = "down" | "move" | "up";
declare global {
  interface Window {
    /** A real finger of the browser, by way of the script. */
    realFinger(op: Op, id: number, x: number, y: number): Promise<void>;
    saveShot(name: string): Promise<void>;
  }
}

export interface Fight {
  foe: string;
  won: boolean;
  embers: number;
  seconds: number;
}
export interface Report {
  fights: Fight[];
  /** Presses by button. */
  pressed: Record<string, number>;
  /** What was in the way, hidden when wanted, or over the stick. */
  problems: string[];
  ticks: number;
}

const TICK_MS = 1000 / 60;
const DRAG = 0.005;
/** The most a look drag moves in one tick, in pixels: about 5 radians a second. */
const SWIPE = 16;
/** Ticks before she sees what a warden begins (250 ms), and before a finger is felt (60 ms). */
const REACTION = 15;
const LATENCY = 4;
const SWITCHES = [Button.lock, Button.parasol, Button.lamp];
const PATIENCE = 20;
const HELD = ["jump", "use", "lamp", "parasol", "strike", "guard", "dodge", "lock"] as const;
const BUSY = ".story-talk:not([hidden]), .story-note:not([hidden]), .story-ending:not([hidden])";

const find = (selector: string) => document.querySelector<HTMLElement>(selector);
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Ends a try at a fight as soon as it is decided. */
class Decided extends Error {}

/** The finger of a button. */
const button = (name: string) => 3 + HELD.indexOf(name as (typeof HELD)[number]);

const overlap = (a: Element, b: Element): boolean => {
  const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
  return p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top;
};

/** Numbers 0..1 that are the same for the same seed. */
function random(seed: number): () => number {
  let a = seed * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ids of made fingers, far from any the browser gives. */
const MADE = 1_000_000;

/** Fingers as `PointerEvent`s made in the page. */
function madeFingers() {
  const held = new Map<number, Element>();
  // The browser refuses to capture a pointer it has not made. Events go to where the finger came down anyway.
  for (const name of ["setPointerCapture", "releasePointerCapture"] as const) {
    const real = Element.prototype[name];
    Element.prototype[name] = function (this: Element, id: number) {
      if (id < MADE) real.call(this, id);
    };
  }
  return (op: Op, id: number, x: number, y: number): void => {
    const target = op === "down" ? document.elementFromPoint(x, y) : held.get(id);
    if (!target) return;
    if (op === "down") held.set(id, target);
    if (op === "up") held.delete(id);
    target.dispatchEvent(
      new PointerEvent(`pointer${op}`, {
        pointerId: MADE + id,
        pointerType: "touch",
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
      }),
    );
  };
}

function create() {
  const clock = (window as unknown as { play: Clock }).play;
  const x = clock.exports as unknown as Record<string, (...args: number[]) => number> & {
    memory: WebAssembly.Memory;
    fight(i: number, tick: number): bigint;
  };
  const buffer = x.memory.buffer as ArrayBuffer;
  const f = new Float32Array(buffer, x["floats"]!(), LAYOUT.floats);
  const words = new Uint32Array(buffer, x["words"]!(), LAYOUT.words);
  const solidCount = new Uint32Array(buffer, x["layout"]!(), 7)[5]!;
  const solids = new Float32Array(buffer, x["solids"]!(), solidCount * SOLID_STRIDE);
  const sim = { exports: clock.exports, words, floats: f, solids, solidCount } as unknown as Sim;
  const made = madeFingers();

  const report: Report = { fights: [], pressed: {}, problems: [], ticks: 0 };
  const problem = (what: string): void => {
    if (!report.problems.includes(what)) report.problems.push(what);
  };

  let real = false;
  /** Where each finger that is down is. */
  const fingers = new Map<number, [number, number]>();
  const finger = async (op: Op, id: number, px = 0, py = 0): Promise<void> => {
    const last = fingers.get(id);
    if (op === "down") fingers.set(id, [px, py]);
    else if (!last) return;
    else if (op === "up") {
      fingers.delete(id);
      [px, py] = last;
    } else if (Math.hypot(px - last[0], py - last[1]) < 0.5) return;
    else fingers.set(id, [px, py]);
    if (real) await window.realFinger(op, id, px, py);
    else made(op, id, px, py);
  };
  const liftAll = async (): Promise<void> => {
    for (const id of fingers.keys()) await finger("up", id);
  };

  /** The middle of what `selector` finds, if it shows and nothing lies over it. */
  const middle = (selector: string, index = 0): [number, number] | null => {
    const el = document.querySelectorAll<HTMLElement>(selector)[index];
    if (!el?.checkVisibility()) return null;
    el.scrollIntoView({ block: "nearest" });
    const r = el.getBoundingClientRect();
    const at: [number, number] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
    const top = document.elementFromPoint(...at);
    if (top && el.contains(top)) return at;
    problem(`${selector} lies under ${top?.className}`);
    return null;
  };
  const count = (name: string): void => {
    report.pressed[name] = (report.pressed[name] ?? 0) + 1;
  };

  const STICK = 1;
  const LOOK = 2;
  // Beside the buttons' fingers, 3 to 10.
  const THUMB = 20;
  const SPRINT = 21;

  let ticks = 0;
  const frame = async (): Promise<void> => {
    const before = clock.steps;
    for (let tries = 0; clock.steps === before; tries++) {
      if (tries === 10) throw new Error("the world stands still: is a menu open?");
      clock.frame(TICK_MS);
      // Off by rounding, at the edge between two ticks: move to the middle of one.
      if (clock.steps !== before + 1) clock.frame(TICK_MS / 2);
    }
    report.ticks++;
    if (++ticks % 30 === 0) await clock.flush();
    watch();
  };

  const shots = new Set<string>();
  const shot = async (name: string): Promise<void> => {
    if (shots.has(name)) return;
    shots.add(name);
    clock.drawing = true;
    // Enough frames for the temporal anti-aliasing, with the world standing still.
    for (let i = 0; i < 8; i++) {
      clock.frame(0);
      await clock.flush();
    }
    await clock.painted();
    await window.saveShot(name);
    clock.drawing = false;
  };

  let voiced = false;
  /** A voice must leave the stick's resting ring free. */
  const watch = (): void => {
    const voice = find(".story-voice:not([hidden])");
    const ring = find(".pad-move:not(.down) .pad-ring");
    if (!voice || !ring?.checkVisibility() || voiced) return;
    if (overlap(voice, ring)) problem("a voice covers the stick");
    voiced = true;
  };

  // The fight that runs.
  /** The kind of warden whose first decided fight ends the try, -1 for none. */
  let trial = -1;
  let rand = random(1);
  let foe = -1;
  let begun = 0;
  let seen = -1;
  let seenAt = 0;
  let notice = REACTION;
  let late = LATENCY;
  let decided = false;
  const switched = new Map<number, number>();
  let guardSeen = false;
  /** She has met a swing on the parasol, or waited long enough for one. */
  let guarded = false;
  let asked = 0;
  const queue: Controls[] = [];
  const still: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };

  /** Called before each step: has the fight been decided? */
  const judge = (): void => {
    // Again with every step: a duel catches what its fight throws, and goes on.
    if (decided) throw new Decided();
    if (foe < 0) return;
    const o = FOES_AT + foe * FOE_STRIDE;
    const won = f[o + Foe.act] === FoeAct.broken;
    const lost = f[Hero.act] === Act.down;
    // Or left behind: the pilot asks no more.
    if (!won && !lost && report.ticks - asked < 30) return;
    const kind = f[o + Foe.kind]!;
    if (won || lost) {
      report.fights.push({
        foe: Object.keys(FoeKind).find((k) => FoeKind[k as keyof typeof FoeKind] === kind)!,
        won,
        embers: f[Hero.embers]!,
        seconds: Math.round((report.ticks - begun) / 60),
      });
    }
    foe = -1;
    queue.length = 0;
    if (kind === trial && (won || lost)) {
      decided = true;
      throw new Decided();
    }
  };

  const fight = (i: number): Controls => {
    const o = FOES_AT + i * FOE_STRIDE;
    if (foe !== i) {
      foe = i;
      begun = report.ticks;
      seen = -1;
      queue.length = 0;
      late = LATENCY + Math.floor(rand() * 3);
    }
    asked = report.ticks;
    if (f[o + Foe.act] !== seen) {
      seen = f[o + Foe.act]!;
      seenAt = report.ticks;
      notice = REACTION + Math.floor(rand() * 7);
    }
    let bits = x.fight(i, report.ticks);
    // The plain fighter asks for Lock first. A warden that has not seen her brings no Lock button: then she goes on.
    const unlockable = !find(".pad-hold.lock")?.checkVisibility();
    if (unlockable && Number(bits & 0xffffffffn) >>> 16 === Button.lock)
      bits = x.fight(i, report.ticks + 1);
    const low = Number(bits & 0xffffffffn);
    const now: Controls = {
      x: ((low << 24) >> 24) / 127,
      y: ((low << 16) >> 24) / 127,
      buttons: low >>> 16,
      yaw: (Number((bits >> 32n) & 0xffffn) / 65536) * 2 * Math.PI + (rand() - 0.5) * 0.1,
      pitch: 0,
    };
    const near = Math.hypot(f[o + 1]! - f[0]!, f[o + 3]! - f[2]!) < 2.5;
    if (unlockable && near && report.ticks % 24 < 2) now.buttons |= Button.strike;
    // What has just begun she has not seen yet: the thumbs go on as they were, and press nothing new.
    if (report.ticks - seenAt < notice) {
      const before = queue.at(-1) ?? still;
      Object.assign(now, before, { buttons: before.buttons & Button.sprint });
    }
    // Her first answer to a warden that moves is the parasol, not a blow: Guard is tried as well.
    if (!guarded && f[o + Foe.kind] === FoeKind.mower) {
      now.buttons &= ~(Button.strike | Button.dodge | Button.lock);
      if (seen >= FoeAct.move && report.ticks - seenAt >= notice) {
        Object.assign(now, { x: 0, y: 0, buttons: Button.guard });
        guardSeen = true;
      } else if (guardSeen || report.ticks - begun > 600) guarded = true;
    }
    // Lock, parasol and lamp switch: she presses once and waits to see it, not again before her press has arrived.
    for (const bit of SWITCHES) {
      if (!(now.buttons & bit)) continue;
      if (report.ticks < (switched.get(bit) ?? 0) + PATIENCE) now.buttons &= ~bit;
      else switched.set(bit, report.ticks);
    }
    queue.push(now);
    return queue.length > late ? queue.shift()! : still;
  };

  let use = false;
  let next: { choice: number | undefined } | null = null;
  let hour = -1;
  /** How much the last look drag has turned the view, radians. */
  let turned = 0;

  const tap = async (selector: string, index = 0): Promise<boolean> => {
    const at = middle(selector, index);
    if (!at) return false;
    await finger("down", THUMB, ...at);
    await finger("up", THUMB);
    return true;
  };

  /** The hour button, then the hour's name on the ring. */
  const ring = async (to: number): Promise<void> => {
    await liftAll();
    if (!(await tap(".pad-hour"))) return problem("no Hour button");
    count("hour");
    for (let i = 0; i < 20; i++) await frame();
    await shot("ring");
    const voice = find(".story-voice:not([hidden])");
    const names = [...document.querySelectorAll(".ls-hours > span")];
    if (
      voice?.checkVisibility({ visibilityProperty: true }) &&
      names.some((n) => overlap(voice, n))
    )
      problem("a voice covers the hour ring");
    if (!(await tapAt(".ls-hours > span", to))) return problem("no hour on the ring");
    await frame();
  };
  /** A tap on what lies under the catcher. */
  const tapAt = async (selector: string, index: number): Promise<boolean> => {
    const el = document.querySelectorAll<HTMLElement>(selector)[index];
    if (!el?.checkVisibility()) return false;
    const r = el.getBoundingClientRect();
    await finger("down", THUMB, (r.left + r.right) / 2, (r.top + r.bottom) / 2);
    await finger("up", THUMB);
    return true;
  };

  let anchor: [number, number] | null = null;
  const thumbs = async (c: Readonly<Controls>): Promise<void> => {
    const locked = f[Hero.lock]! >= 0;
    const sprint = find(".pad-hold.sprint")!;
    const wantsSprint = (c.buttons & Button.sprint) !== 0;

    // Where the camera will stand for this step: what the sim was last told, and what was dragged since.
    const camera = (((clock.sent?.[1] ?? 0) & 0xffff) / 65536) * 2 * Math.PI + turned;
    const d = wrap(c.yaw - camera);
    turned = 0;
    let buttons = 0;
    for (const name of HELD) if (c.buttons & Button[name]) buttons |= Button[name];

    // The right thumb: a button, or else a drag that turns the view.
    for (const name of HELD) {
      const id = button(name);
      const want = (buttons & Button[name]) !== 0;
      if (want && !fingers.has(id)) {
        await finger("up", LOOK);
        const at = middle(`.pad-hold.${name}`);
        if (at) {
          count(name);
          await finger("down", id, ...at);
        } else if (name !== "lock") problem(`${name} is wanted but not there`);
      } else if (!want) await finger("up", id);
    }
    if (buttons === 0 && !locked && Math.abs(d) > 0.02) {
      const px = Math.max(-SWIPE, Math.min(SWIPE, -d / DRAG));
      let at = fingers.get(LOOK);
      if (!at || at[0] + px < innerWidth * 0.55 || at[0] + px > innerWidth * 0.85) {
        await finger("up", LOOK);
        at = [innerWidth * 0.7, innerHeight * 0.4];
        await finger("down", LOOK, ...at);
      }
      await finger("move", LOOK, at[0] + px, at[1]);
      turned = -px * DRAG;
    } else await finger("up", LOOK);

    // The left thumb. The stick is read in the camera's frame.
    const size = Math.hypot(c.x, c.y);
    const unlatch = !wantsSprint && sprint.classList.contains("latched");
    if (size < 0.02 || unlatch) await finger("up", STICK);
    else {
      if (!fingers.has(STICK)) {
        const r = find(".pad-ring")!.getBoundingClientRect();
        anchor = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
        await finger("down", STICK, ...anchor);
      }
      // What is left to turn, the stick makes up for.
      const rest = d - turned;
      const k = RANGE / Math.max(1, size);
      const sx = c.x * Math.cos(rest) - c.y * Math.sin(rest);
      const sy = c.y * Math.cos(rest) + c.x * Math.sin(rest);
      await finger("move", STICK, anchor![0] + sx * k, anchor![1] - sy * k);
    }
    // Out of breath a tap does not stay on: she holds the button, as holding works as well.
    const holds = wantsSprint && (f[Hero.bits]! & HeroBit.spent) !== 0;
    if (holds && !fingers.has(SPRINT)) {
      const at = middle(".pad-hold.sprint");
      if (at) {
        count("sprint");
        await finger("down", SPRINT, ...at);
      }
    } else if (!holds) {
      await finger("up", SPRINT);
      if (wantsSprint && !unlatch && !sprint.classList.contains("latched")) {
        if (await tap(".pad-hold.sprint")) count("sprint");
      }
    }
  };

  const host: Host = {
    floats: f,
    words,
    has: (i) => flag(sim, i),
    async step(controls) {
      judge();
      if (hour >= 0) {
        await ring(hour);
        hour = -1;
      }
      if (find(BUSY)) {
        await liftAll();
        turned = 0;
        await shot("talk");
        if (next) {
          const { choice } = next;
          const done =
            choice !== undefined
              ? await tap(".story-talk:not([hidden]) .story-choice", choice)
              : (await tap(".story-note:not([hidden]) .story-close")) ||
                (await tap(".story-talk:not([hidden])")) ||
                (await tap(".story-ending:not([hidden])"));
          if (!done) problem("the talk cannot be tapped");
          next = null;
        }
        await frame();
        return;
      }
      await thumbs(controls);
      if (use && !fingers.has(button("use"))) {
        const at = middle(".pad-hold.use");
        if (at) {
          count("use");
          await finger("down", button("use"), ...at);
        } else problem("no Use button for the story");
      }
      await frame();
      if (use) await finger("up", button("use"));
      use = false;
      // Once on the way, and once in the middle of a fight.
      if (report.ticks > 120 && foe < 0 && fingers.has(STICK)) await shot("walking");
      if (foe >= 0 && report.ticks - begun > 90) await shot("fight");
    },
    turn: (to) => void (hour = to),
    near: () => find(".story-prompt:not([hidden]) span")?.textContent ?? "",
    busy: () => find(BUSY) !== null,
    choices: () =>
      [...document.querySelectorAll(".story-talk:not([hidden]) .story-choice")].map(
        (b) => b.textContent ?? "",
      ),
    use: () => void (use = true),
    next: (choice) => void (next = { choice }),
    fight,
    say: (what) => console.log(`pilot: ${what}`),
  };

  /** New for every part: what one try has learnt about the ground does not reach the next. */
  const fresh = () => createPilot(host, createNav(sim, openValley(sim)));
  let pilot = fresh();

  /**
   * The first warden that can fight her: a mower alone by the lake. The one on the road from home stands in shade at
   * twenty to five, a statue.
   */
  const mower = async (): Promise<void> => {
    await pilot.walk(-330, 48, 12);
    for (let i = 0; i < MAX_FOES; i++) {
      const o = FOES_AT + i * FOE_STRIDE;
      const near = Math.hypot(f[o + 1]! + 330, f[o + 3]! - 40) < 40;
      if (f[o] !== FoeKind.mower || !near || f[o + Foe.act] === FoeAct.broken) continue;
      if (f[o + Foe.held]! > 0) continue;
      // A fight it knows of, not a blow in its back: she walks up to it until it has seen her.
      for (let t = 0; t < 1200 && f[o + Foe.alarm]! < 1; t++) {
        const [fx, fz] = [f[o + 1]!, f[o + 3]!];
        await pilot.step({ y: pilot.off(fx, fz) > 2.5 ? 0.5 : 0, yaw: pilot.facing(fx, fz) });
      }
      if (f[o + Foe.alarm]! < 1) problem("the mower does not notice her");
      await pilot.fight(i);
    }
    await pilot.wait(5);
  };

  const PARTS = {
    opening: () => opening(pilot),
    mower,
    nine: () => nine(pilot),
    /** The first hour she has, by the ring, and back. */
    async hours() {
      await pilot.walk(-488, 131, 2).catch(() => {});
      await pilot.turn(Hour.nine);
      if (words[World.to] !== Hour.nine) problem("the hour did not turn");
    },
  };

  return {
    /** Plays one part. `seed`: how this try differs. `once`: ends with the first fight that is decided. */
    async play(part: keyof typeof PARTS, how: { seed: number; once: number; real: boolean }) {
      await liftAll();
      ({ once: trial, real } = how);
      rand = random(how.seed);
      decided = guardSeen = guarded = false;
      switched.clear();
      foe = -1;
      use = false;
      next = null;
      hour = -1;
      const from = report.fights.length;
      clock.take();
      pilot = fresh();
      turned = 0;
      try {
        await PARTS[part]();
        judge();
      } catch (error) {
        if (!(error instanceof Decided)) {
          await window.saveShot("failure-walk");
          const where = pilot.pos().map((v) => v.toFixed(1));
          throw new Error(`${part} at ${where}: ${String(error)}`, { cause: error });
        }
      }
      await liftAll();
      for (let i = 0; i < 5; i++) await frame();
      return { ...report, fights: report.fights.slice(from) };
    },
    shot,
    frames: async (n: number) => {
      for (let i = 0; i < n; i++) clock.frame(TICK_MS);
      await clock.flush();
    },
    pos: () => pilot.pos(),
  };
}

/** Puts `window.chapter()` into the page: the pilot with thumbs, once the game runs. */
export function install(): void {
  let made: ReturnType<typeof create> | undefined;
  Object.assign(window, { chapter: () => (made ??= create()) });
}
