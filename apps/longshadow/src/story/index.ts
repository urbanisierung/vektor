/**
 * Shows and drives the story: who and what is near, talks, notes, voices, the journal, found minutes and
 * the ending. The sim knows only the flags; the DOM is in window.ts.
 */
import {
  CommandKind,
  Flag,
  flag,
  FLAGS,
  Hero,
  LAYOUT,
  type Valley,
  World as Words,
} from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../game";
import { aftermath, type Beat, type BeatId, ending, fates } from "./ending";
import { MINUTES } from "./minutes";
import { follow, type Reading } from "./rules";
import { holds, run, type Running, spotOf, type World } from "./runner";
import * as TEXTS from "./texts";
import type { FlagId, Note, Talk, Voice } from "./types";
import { createWindow, type JournalPage, type StoryWindow } from "./window";

export type Texts = Pick<typeof TEXTS, "TALKS" | "VOICES" | "NOTES" | "PAGES">;

export interface Story extends Part {
  /** A talk or note is open, or the ending plays. */
  readonly busy: boolean;
  /** The journal lies open. */
  readonly writing: boolean;
  /** What `use` would do, or "". */
  readonly near: string;
  /** Of the ending, while it plays. */
  readonly beat: BeatId | null;
  /** Fixed once the hour has struck. */
  readonly fate: Record<Reading, "safe" | "ines" | "lost"> | null;
  use(): void;
  /** The next line, or the choice with this index. */
  next(choice?: number): void;
  leave(): void;
  journal(open?: boolean): void;
  /** A menu is over the story: the pad is the menu's. */
  muted: boolean;
  /** Another game follows: nothing said or open carries over. */
  reset(): void;
}

const NEAR = 2.6;
const AWAY = 5;
const NOTICE = 5;
const FLAG_WORDS = FLAGS / 32;
const FLAGS_AT = LAYOUT.words - FLAG_WORDS;
/** Gamepad: A, B, X, d-pad up and down. */
const PAD = [0, 1, 2, 12, 13] as const;

interface Target {
  x: number;
  z: number;
  y: number | undefined;
  label: string;
  talk?: Talk;
  note?: Note;
}

export function createStory(
  sim: Pick<Sim, "words" | "floats">,
  valley: Pick<Valley, "command">,
  host: HTMLElement = document.getElementById("hud")!,
  still = false,
  texts: Texts = TEXTS,
  open: typeof createWindow = createWindow,
): Story {
  /** Set here, but not yet in `sim.words`. */
  const fresh = new Set<FlagId>();
  const world: World = {
    has: (f) => fresh.has(f) || flag(sim, f),
    get hour() {
      return sim.words[Words.to]!;
    },
    get lamp() {
      return sim.floats[Hero.lamp]! > 0;
    },
  };
  let dirty = true;
  const set = (f: FlagId): void => {
    if (world.has(f)) return;
    fresh.add(f);
    dirty = true;
    valley.command(CommandKind.setFlag, f);
  };
  const seen = new Uint32Array(FLAG_WORDS);
  let seenHour = -1;
  let seenLamp = false;

  let targets: Target[] = [];
  let voices: Voice[] = [];
  let target: Target | undefined;
  let near = "";

  let talk: { of: Talk; run: Running; at: Target | null; lamp: boolean } | null = null;
  let note: Note | null = null;
  let picked = 0;
  let writing = false;
  let voice: { of: Voice; line: number; left: number } | null = null;
  let voiceShown = false;
  let minutes: boolean[] | null = null;
  const found: number[] = [];
  let noticed = 0;
  let beats: Beat[] | null = null;
  let at = 0;
  let line = 0;
  let left = 0;
  let fate: Story["fate"] = null;

  const busy = (): boolean => talk !== null || note !== null || beats !== null;
  const choices = () => talk?.run.line?.choices ?? [];

  const view: StoryWindow = open(host, {
    next: (choice) => story.next(choice),
    pick: (choice) => (picked = choice),
    leave: () => story.leave(),
  });

  const prompt = (text: string): void => {
    if (text !== near) view.prompt((near = text));
  };
  const showTalk = (): void => {
    const now = talk?.run.line;
    picked = 0;
    if (now) {
      view.talk(
        now.who,
        now.text,
        now.choices.map((c) => c.text),
      );
    } else if (talk) {
      talk = null;
      view.talk(null);
    }
  };
  const openTalk = (of: Talk, spot: Target | null): void => {
    const running = run(of, world, set, () => valley.command(CommandKind.lamp, 0));
    if (!running.line) return;
    story.journal(false);
    talk = { of, run: running, at: spot, lamp: world.lamp };
    prompt("");
    showTalk();
  };
  const openNote = (of: Note): void => {
    story.journal(false);
    note = of;
    of.sets?.forEach(set);
    prompt("");
    view.note(of.title, of.say);
  };

  const pages = (): JournalPage[] =>
    texts.PAGES.map((p) => ({
      title: p.title,
      lines: p.lines.filter((l) => holds(l.when, world)).map((l) => l.text),
      done: p.done !== undefined && holds(p.done, world),
    })).filter((p) => p.lines.length > 0);

  const showBeat = (): void => {
    const beat = beats![at]!;
    // From here on they stand on the road.
    if (beat.id === "ines" && line === 0) aftermath(world).forEach(set);
    const text = beat.say[line]!;
    left = 2 + 0.065 * text.length;
    view.ending(beat.who, text);
  };
  const stopEnding = (): void => {
    beats = null;
    view.ending(null);
  };
  const advanceEnding = (): void => {
    if (++line >= beats![at]!.say.length) {
      line = 0;
      at++;
    }
    if (at < beats!.length) return showBeat();
    aftermath(world).forEach(set);
    set(Flag.EVENING);
    stopEnding();
  };

  const tellMinutes = (): void => {
    const now = MINUTES.map((_, i) => world.has(Flag.MINUTES + i));
    const news = minutes ? now.flatMap((on, i) => (on && !minutes![i] ? [i] : [])) : [];
    minutes = now;
    // More at once come from a loaded save.
    if (news.length <= 3) found.push(...news);
  };

  /** Whenever flags, hour or lamp have changed. */
  const evaluate = (): void => {
    dirty = false;
    for (const f of fresh) if (flag(sim, f)) fresh.delete(f);
    follow(world, set);
    tellMinutes();

    targets = [];
    for (const of of texts.TALKS) {
      const spot = spotOf(of, world);
      if (!spot || !of.start.some((s) => holds(s.when, world))) continue;
      const frozen = of.held && !world.lamp && holds(of.held, world);
      const label = `${frozen ? "Look at" : "Talk to"} ${of.person}`;
      targets.push({ x: spot.at[0], z: spot.at[1], y: spot.y, label, talk: of });
    }
    for (const of of texts.NOTES) {
      if (!holds(of.when, world)) continue;
      const [x, z] = of.spot.at;
      targets.push({ x, z, y: of.spot.y, label: `Read: ${of.title}`, note: of });
    }
    voices = texts.VOICES.filter((v) => !world.has(v.sets[0]!) && holds(v.when, world));
    if (writing) view.journal(pages());

    const struck = world.has(Flag.HOUR_STRUCK);
    if (!struck) fate = null;
    else fate ??= fates(world);
    if (!struck || world.has(Flag.EVENING)) {
      if (beats) stopEnding();
    } else if (!beats) {
      story.leave();
      story.journal(false);
      beats = ending(world);
      at = line = 0;
      prompt("");
      showBeat();
    }
  };

  const changed = (): boolean => {
    let differs = seenHour !== world.hour || seenLamp !== world.lamp;
    for (let i = 0; i < FLAG_WORDS; i++) {
      const word = sim.words[FLAGS_AT + i]!;
      if (seen[i] !== word) differs = true;
      seen[i] = word;
    }
    seenHour = world.hour;
    seenLamp = world.lamp;
    return differs;
  };

  const distance = (x: number, z: number, y: number | undefined): number => {
    if (y !== undefined && Math.abs(sim.floats[Hero.pos + 1]! - y) > 3) return Infinity;
    const dx = sim.floats[Hero.pos]! - x;
    const dz = sim.floats[Hero.pos + 2]! - z;
    return Math.sqrt(dx * dx + dz * dz);
  };

  const hear = (dt: number): void => {
    const quiet = busy() || writing;
    if (!voice && !quiet) {
      for (let i = 0; i < voices.length; i++) {
        const of = voices[i]!;
        if (world.has(of.sets[0]!)) continue;
        if (of.near && distance(of.near.at[0], of.near.at[1], of.near.y) > of.near.reach) continue;
        of.sets.forEach(set);
        voice = { of, line: 0, left: 1.6 + 0.055 * of.say[0]!.length };
        voiceShown = false;
        break;
      }
    }
    if (!voice) return;
    if (quiet) {
      // It waits, and says the same line again afterwards.
      if (voiceShown) view.voice(null);
      voiceShown = false;
      return;
    }
    if (voiceShown && (voice.left -= dt) <= 0) {
      const text = voice.of.say[++voice.line];
      voiceShown = false;
      if (text === undefined) {
        voice = null;
        return view.voice(null);
      }
      voice.left = 1.6 + 0.055 * text.length;
    }
    if (!voiceShown) {
      // After a talk it may no longer be true.
      if (!holds(voice.of.when, world)) {
        voice = null;
        return view.voice(null);
      }
      view.voice(voice.of.who, voice.of.say[voice.line]);
    }
    voiceShown = true;
  };

  const notify = (dt: number): void => {
    if (noticed > 0) {
      noticed -= dt;
      if (noticed <= 0) view.notice(null);
    } else if (found.length > 0) {
      const i = found.shift()!;
      const [name, text] = MINUTES[i]!;
      noticed = NOTICE;
      const count = minutes!.filter(Boolean).length;
      view.notice(name, text, `${count} of ${MINUTES.length}`);
    }
  };

  const move = (by: number): void => {
    const n = choices().length;
    if (n > 0) view.pick((picked = (picked + by + n) % n));
  };
  /** A, Space, Enter. */
  const advance = (): void => story.next(choices().length > 0 ? picked : undefined);
  /** E and X. */
  const act = (): void => {
    if (writing) story.journal(false);
    else if (busy()) story.next();
    else story.use();
  };

  /** True when the story took the key. */
  const key = (code: string, repeat: boolean): boolean => {
    if (code === "KeyE") {
      if (!busy() && !writing && !near) return false;
      if (!repeat) act();
    } else if (code === "Space" || code === "Enter" || code === "NumpadEnter") {
      if (!busy()) return false;
      if (!repeat) advance();
    } else if (code === "Escape") {
      if (!busy() && !writing) return false;
      story.leave();
    } else if (code === "KeyJ") {
      if (!repeat) story.journal();
    } else if (code === "ArrowUp" || code === "ArrowLeft") {
      if (choices().length === 0) return false;
      move(-1);
    } else if (code === "ArrowDown" || code === "ArrowRight") {
      if (choices().length === 0) return false;
      move(1);
    } else {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code);
      if (!digit || !busy()) return false;
      const choice = Number(digit[1]) - 1;
      if (!repeat && choice < choices().length) story.next(choice);
    }
    return true;
  };

  let pads = 0;
  let held = 0;
  const poll = (): void => {
    let down = 0;
    for (const pad of navigator.getGamepads()) {
      if (!pad) continue;
      for (let i = 0; i < PAD.length; i++) if (pad.buttons[PAD[i]!]?.pressed) down |= 1 << i;
    }
    const pressed = down & ~held;
    held = down;
    if (story.muted) return;
    if (pressed & 1) {
      if (busy()) advance();
    } else if (pressed & 2) story.leave();
    else if (pressed & 4) act();
    else if (pressed & 8) move(-1);
    else if (pressed & 16) move(1);
  };

  if (!still && typeof addEventListener === "function") {
    let space = false;
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !key(e.code, e.repeat)) return;
      // Also tells game.ts to leave this key alone.
      e.preventDefault();
      if (e.code === "Space") space = true;
    });
    // A focused button would click when Space is let go.
    addEventListener("keyup", (e) => {
      if (e.code !== "Space" || !space) return;
      space = false;
      e.preventDefault();
    });
    addEventListener("gamepadconnected", () => pads++);
    addEventListener("gamepaddisconnected", () => (pads = Math.max(0, pads - 1)));
  }

  /** For stills: `?talk=<person>&line=<n>`, `?note=<id>`, `?journal`. */
  let query =
    still && typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
  const pose = (params: URLSearchParams): void => {
    const person = params.get("talk")?.toLowerCase();
    const of = texts.TALKS.find((t) => {
      const name = t.person.toLowerCase();
      return name === person || name.split(" ")[0] === person;
    });
    if (of) openTalk(of, null);
    for (let n = Number(params.get("line") ?? 0); n > 0; n--)
      story.next(choices().length > 0 ? 0 : undefined);
    const read = texts.NOTES.find((x) => x.id === params.get("note"));
    if (read) openNote(read);
    if (params.has("journal")) story.journal(true);
  };

  const story: Story = {
    muted: false,
    reset() {
      if (beats) stopEnding();
      story.leave();
      story.journal(false);
      if (voice) view.voice(null);
      voice = null;
      found.length = 0;
      if (noticed > 0) view.notice(null);
      noticed = 0;
      minutes = null;
      fate = null;
      fresh.clear();
      dirty = true;
    },
    get busy() {
      return busy();
    },
    get writing() {
      return writing;
    },
    get near() {
      return near;
    },
    get beat() {
      return beats?.[at]?.id ?? null;
    },
    get fate() {
      return fate;
    },
    use() {
      if (writing) return story.journal(false);
      if (busy() || !target) return;
      if (target.talk) openTalk(target.talk, target);
      else openNote(target.note!);
    },
    next(choice) {
      if (beats) return advanceEnding();
      if (note) return story.leave();
      if (!talk) return;
      // Where there are choices, only one of them goes on.
      if (choice === undefined && choices().length > 0) return;
      talk.run.next(choice);
      showTalk();
    },
    leave() {
      if (beats) return;
      if (talk) {
        talk.run.leave();
        talk = null;
        view.talk(null);
      } else if (note) {
        note = null;
        view.note(null);
      } else story.journal(false);
    },
    journal(on = !writing) {
      if (on === writing || (on && busy())) return;
      writing = on;
      view.journal(on ? pages() : null);
    },
    update(dt) {
      if (changed() || dirty) evaluate();
      if (query) {
        pose(query);
        query = null;
      }
      if (pads > 0) poll();
      if (talk?.at) {
        const lamp = talk.of.held && holds(talk.of.held, world) && talk.lamp !== world.lamp;
        if (lamp || distance(talk.at.x, talk.at.z, talk.at.y) > AWAY) story.leave();
      }
      target = undefined;
      if (!busy()) {
        let best = NEAR;
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i]!;
          const d = distance(t.x, t.z, t.y);
          if (d <= best) {
            best = d;
            target = t;
          }
        }
      }
      prompt(target?.label ?? "");
      if (beats && (left -= dt) <= 0) advanceEnding();
      hear(dt);
      notify(dt);
    },
  };
  return story;
}
