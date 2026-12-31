/** Crashloop's lesson, the first ten minutes of a shift in the real building, and what its page of keys says. */
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  type KeyGroup,
} from "@vektor/shell";
import { ahead, spotOf } from "../building/plan";
import { type Action, keyName, type Settings } from "../settings";
import type { LessonStep } from "../story/ui/lesson";
import { Walk } from "../walk/walk";

/** What the steps look at. */
export interface Given {
  /** Of the walk. */
  readonly floats: Float32Array;
  yaw(): number;
  /** At a terminal, or on the way to it. */
  readonly screen: boolean;
  /** The open panel and dialog. */
  readonly side: string | null;
  readonly dialog: string | null;
  /** What was done; a step forgets it when it begins. */
  readonly did: Set<LessonStep>;
}

/** A command that shows pods. */
export const SHOWS_PODS = /\b(kubectl|k)\b.*\b(pods?|po)\b/;

/** Radians that the view has to turn. */
const LOOKED = 1.5;
/** Metres of walking. */
const WALKED = 1.5;
/** Faster than walking, m/s. */
const RUNS = 4;
const BOARD = ahead(spotOf("noc", "board"), 1.5);
/** Metres from the own desk to the board, about. */
const WAY = 50;

const PAD: Partial<Record<Action | "leave", string>> = {
  run: "RT",
  crouch: "LT",
  use: "A",
  phone: "X",
  book: "Y",
  hint: "LB",
  map: "RB",
  pause: "Start",
};
const TOUCH: Partial<Record<Action, string>> = {
  crouch: "Crouch",
  jump: "Jump",
  use: "Use",
  phone: "Phone",
  book: "Handbook",
  map: "Map",
  pause: "Menu",
};

const cap = (action: Action, { bindings }: Settings): Cap => ({
  keys: bindings[action].slice(0, 1).map(keyName),
  ...(PAD[action] && { pad: PAD[action] }),
  ...(TOUCH[action] && { touch: TOUCH[action] }),
});
const walk = ({ bindings }: Settings): Cap => ({
  keys: (["forward", "left", "back", "right"] as const).flatMap((a) =>
    bindings[a].slice(0, 1).map(keyName),
  ),
  pad: "Left stick",
  touch: "Push left",
});
const LOOK: Cap = { keys: "Mouse", pad: "Right stick", touch: "Drag right" };
const COMMAND: Cap = { keys: "kubectl get pods -n console" };
const LEAVE: Cap = { keys: ["Esc", "Esc"], pad: "B", touch: "✕" };

export function keyGroups(s: Settings): KeyGroup[] {
  const row = (action: Action, what: string) => ({ what, ...cap(action, s) });
  return [
    {
      title: "On your feet",
      rows: [
        { what: "Walk", ...walk(s) },
        { what: "Look round", ...LOOK },
        { ...row("run", "Run, as long as it is held"), touch: "Push to the rim" },
        row("jump", "Jump"),
        row("crouch", "Crouch, as long as it is held"),
        row("use", "Sit down at a terminal, take a page, look closer"),
      ],
    },
    {
      title: "On call",
      rows: [
        { ...row("phone", "Phone: colleagues, pager"), touch: "Phone" },
        row("book", "Handbook: your pages"),
        row("map", "Map"),
        { ...row("hint", "A hint, while something is broken"), touch: "Hint" },
        row("pause", "Close, or the menu"),
      ],
    },
    {
      title: "In a terminal",
      rows: [
        { what: "Stand up", ...LEAVE },
        { what: "Complete a name", keys: "Tab", touch: "Tab" },
        { what: "Earlier commands", keys: ["↑", "↓"] },
        { what: "Copy what is selected; else stop the command", keys: "Ctrl C" },
        { what: "Paste", keys: "Ctrl V", touch: "paste" },
        {
          what: "Phone, handbook, without standing up",
          keys: ["F2", "F3"],
          touch: ["Phone", "Book"],
        },
        { what: "Put a word on the line", touch: "Tap a word" },
      ],
    },
    {
      title: "Everything else",
      rows: [{ what: "These keys, in a terminal F1", keys: ["?", "F1"] }],
    },
  ];
}

export function lessonSteps(g: Given): CoachStep[] {
  const f = g.floats;
  let metres = 0;
  let yaw = 0;
  let looked = 0;
  let sat = false;
  const run = during(0.8);

  return [
    {
      title: "Walk",
      say: "{walk} walks. Your legs are the only thing here with 100% uptime.",
      begin: () => (metres = f[Walk.bob]!),
      done: () => Math.min(1, (f[Walk.bob]! - metres) / WALKED),
    },
    {
      title: "Look round",
      say: "{look} turns your head. Somebody has to look, the monitoring will not.",
      hint: "Nothing turns? Click into the picture once.",
      begin() {
        looked = 0;
        yaw = g.yaw();
      },
      done() {
        const to = g.yaw();
        looked += Math.abs(to - yaw);
        yaw = to;
        return looked / LOOKED;
      },
    },
    {
      title: "Run",
      say: {
        keys: "Hold {run} while you walk. In production this is called incident response.",
        touch: "{walk} all the way to the rim. In production this is called incident response.",
      },
      done: (dt) => run(dt, f[Walk.speed]! > RUNS),
    },
    {
      title: "Sit down",
      say: "The laptop on your desk has stickers, so it works. Go up to it, look at its screen, then {use}.",
      hint: "You are in the right room: it is on the big desk. Every other screen in the building works the same way.",
      done: () => Number(g.screen),
    },
    {
      title: "Your first kubectl",
      say: {
        keys: "It is the real one. Type {command} and press Enter: every line is a program that runs somewhere in this building.",
        touch: "It is the real one. Tap the words below: kubectl, get, pods, -n, console, then ▶.",
      },
      hint: "It may still be loading, then the answer comes when it is there. Stood up already? Sit down again.",
      begin: () => g.did.delete("pods"),
      done: () => (g.did.has("pods") ? 1 : g.screen ? 0.3 : 0),
    },
    {
      title: "Stand up",
      say: {
        keys: "{leave}, quickly, and you are out. Yes, twice. The terminal is clingy.",
        pad: "{leave}, and you are out.",
        touch: "{leave} at the top, and you are out.",
      },
      hint: "Not sitting? Then sit down once more, or skip this.",
      begin: () => (sat = g.screen),
      done() {
        sat ||= g.screen;
        return sat ? (g.screen ? 0.5 : 1) : 0;
      },
    },
    {
      title: "Handbook",
      say: "{book} opens your handbook. Reading before typing is legal.",
      hint: "Its pages lie on shelves all over the building. {use} takes them along.",
      done: () => g.side === "book",
    },
    {
      title: "Phone",
      say: "{phone} opens the phone. Pick a colleague and say something: they know things, and some of them grant rights.",
      hint: "Open a chat, then tap one of the answers at its end.",
      begin: () => g.did.delete("talk"),
      done: () => (g.did.has("talk") ? 1 : g.side === "phone" ? 0.5 : 0),
    },
    {
      title: "Map",
      say: "{map} opens the map. The building is the cluster: rooms are namespaces, racks are nodes. Find the Operations Center.",
      done: () => g.dialog === "map",
    },
    {
      title: "The incident board",
      say: "This is where every shift begins. Walk to the Operations Center, at the other end of this floor, and {use} the board.",
      hint: "{map} shows where you are. On the way, look at the machines: whatever you aim at tells you what it is.",
      done() {
        if (g.dialog === "board") return 1;
        const far = Math.hypot(f[Walk.pos]! - BOARD[0]!, f[Walk.pos + 2]! - BOARD[2]!);
        return 0.95 * Math.max(0, 1 - far / WAY);
      },
    },
  ];
}

const TOLD =
  "Pick an incident at the board, or wait: the pager will find you. Look first, then type. When you are stuck, ask for a hint.";

export function createLesson(
  root: HTMLElement,
  settings: Settings,
  given: Given,
  holds: (action: Action) => boolean,
  on: { play(): void; leave(): void },
): Coach {
  const caps: Record<string, Cap> = {
    walk: walk(settings),
    look: LOOK,
    leave: LEAVE,
    command: COMMAND,
  };
  for (const action of ["run", "use", "phone", "book", "map"] as const)
    caps[action] = { ...cap(action, settings), down: () => holds(action) };
  return createCoach(root, {
    game: "crashloop",
    caps,
    steps: lessonSteps(given),
    end: { keys: `${TOLD} ? shows all keys.`, touch: TOLD },
    play: { text: "Start your shift", run: on.play },
    leave: on.leave,
  });
}
