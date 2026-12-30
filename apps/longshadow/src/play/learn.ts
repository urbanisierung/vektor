/** Longshadow's lesson, an hour of practice in Haverley that nobody saves, and what its page of keys says. */
import {
  Act,
  CommandKind,
  flag,
  Flag,
  Foe,
  FOE_STRIDE,
  FoeAct,
  FoeKind,
  FOES_AT,
  Hero,
  HeroBit,
  Hour,
  LIGHT_AT,
  Light,
  MAX_FOES,
  Place,
  type Valley,
  World,
} from "@vektor/longshadow-wasm";
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  type KeyGroup,
  type Sim,
} from "@vektor/shell";
import type { Action, Settings } from "./api";
import { keyLabel, padLabel } from "./loop";

/** What the steps look at. */
export interface Given {
  readonly floats: Float32Array;
  readonly words: Sim["words"];
  valley: Pick<Valley, "command">;
  /** Where the camera looks, and turns it there. */
  view(): number;
  face(yaw: number): void;
  talking(): boolean;
  /** Set by the game once they were open. */
  seen: { map: boolean; journal: boolean };
}

const MILL_TURNS = 139;
/** The wheel in the mill's own shade: x, z. */
const WHEEL = [-426.85, 394] as const;
/** Radians that the view has to turn. */
const LOOKED = 3;
/** Faster than she walks, m/s. */
const RUNS = 5.4;

/** All tools and hours, and no bell rung. */
export function practise(valley: Pick<Valley, "command">): void {
  for (let i = 0; i < 3; i++) valley.command(CommandKind.setFlag, Flag.TOOLS + i);
  for (let h = Hour.six as number; h <= Hour.midnight; h++)
    valley.command(CommandKind.setFlag, Flag.HOURS + h);
}

const TOUCH: Partial<Record<Action, string>> = {
  jump: "Jump",
  sprint: "Sprint",
  strike: "Strike",
  guard: "Guard",
  dodge: "Dodge",
  use: "Use",
  lock: "Lock",
  lamp: "Lamp",
  parasol: "Parasol",
  hour: "Hour",
  map: "Map",
  journal: "Pause, Journal",
  pause: "Pause",
};

const cap = (action: Action, s: Settings): Cap => ({
  keys: s.bindings[action].map(keyLabel),
  pad: s.pad[action].map(padLabel),
  ...(TOUCH[action] && { touch: TOUCH[action] }),
});
const walk = (s: Settings): Cap => ({
  keys: (["forward", "left", "back", "right"] as const).map((a) => keyLabel(s.bindings[a][0])),
  pad: "Left stick",
  touch: "Drag left",
});
const LOOK: Cap = { keys: "Mouse", pad: "Right stick", touch: "Drag right" };

const hold = (toggles: boolean): string => (toggles ? "press once" : "hold");

export function keyGroups(s: Settings): KeyGroup[] {
  const row = (action: Action, what: string) => ({ what, ...cap(action, s) });
  return [
    {
      title: "Moving",
      rows: [
        { what: "Walk, climb what you walk into, swim, steer a glide", ...walk(s) },
        { what: "Look round", ...LOOK },
        row("jump", "Jump; on a wall, leap along it"),
        row("sprint", `Run: ${hold(s.toggle.sprint)}`),
        row("dodge", "Dodge, let go of a wall, dive in water"),
        row("use", "Talk, read, rest, pull, pick up"),
      ],
    },
    {
      title: "Light and shade",
      rows: [
        row("hour", `Turn the light: ${hold(s.toggle.hour)}, aim at an hour`),
        { what: "The hours at once, from twenty to five", keys: "1 to 6" },
        row("lamp", "Lamp on and off; hold to set it down, with Guard it is thrown"),
        row("parasol", "In the air: glide. On the ground: plant it, it throws shade"),
      ],
    },
    {
      title: "Machines",
      rows: [
        row("strike", "Strike; hold for a heavy blow"),
        row("guard", `Parasol as a shield: ${hold(s.toggle.guard)}`),
        row("lock", "Keep your eyes on one of them, or let go"),
      ],
    },
    {
      title: "Everything else",
      rows: [
        row("map", "Map"),
        row("journal", "Journal: what you know"),
        row("pause", "Pause"),
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

export function lessonSteps(g: Given): CoachStep[] {
  const f = g.floats;
  const act = (): number => f[Hero.act]!;
  const command = (kind: number, value: number): void => g.valley.command(kind, value);
  let walked = 0;
  let looked = 0;
  let yaw = 0;
  let talked = false;
  let hour = 0;
  let down = false;
  const run = during(1.5);
  const climb = during(1.2);
  const glide = during(0.2);
  const guard = during(1.2);

  /** Where the mower is among the foes' floats, -1 for none; `any`: a broken one, too. */
  const mower = (any: boolean): number => {
    for (let i = 0; i < MAX_FOES; i++) {
      const o = FOES_AT + i * FOE_STRIDE;
      if (f[o + Foe.kind] === FoeKind.mower && (any || f[o + Foe.act] !== FoeAct.broken)) return o;
    }
    return -1;
  };
  /** The green, afternoon, and a mower five metres before her. */
  const meet = (): void => {
    down = false;
    command(CommandKind.turnTo, Hour.held);
    command(CommandKind.warp, Place.haverley);
    command(CommandKind.putFoe, FoeKind.mower);
    g.face(0);
  };
  /** After a defeat it stands before her again. */
  const again = (): void => {
    if (act() === Act.down) down = true;
    else if (down) meet();
  };

  return [
    {
      title: "Walk and run",
      say: {
        keys: "{walk} walks. Hold {sprint} as well, and she runs.",
        touch: "{walk} walks. Tap {sprint} on the way: it stays on until you stop.",
      },
      hint: "Running, climbing, gliding and swimming share one breath. When the edge of the picture darkens, let her rest.",
      begin: () => (walked = 0),
      done(dt) {
        const speed = act() === Act.ground ? Math.hypot(f[Hero.vel]!, f[Hero.vel + 2]!) : 0;
        if (speed > 1) walked = Math.min(0.4, walked + dt / 4);
        return walked + 0.6 * run(dt, speed > RUNS);
      },
    },
    {
      title: "Look round",
      say: "{look} turns your view, and she walks where you look. Find the tall stone in the middle of the valley: that is the Needle.",
      hint: "Nothing turns? Click into the picture once.",
      begin() {
        looked = 0;
        yaw = g.view();
      },
      done() {
        const to = g.view();
        looked += Math.abs(Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)));
        yaw = to;
        return looked / LOOKED;
      },
    },
    {
      title: "Climb",
      say: "Walk up to a wall or a rock and just keep going. She climbs until her breath is gone.",
      hint: "Any house on the green will do. {jump} leaps along the wall.",
      done: (dt) => climb(dt, act() === Act.climb),
    },
    {
      title: "Glide",
      say: "{jump}, and in the air {parasol}. The parasol carries you, further from a roof than from the grass.",
      hint: "Jump first, then open it at the top of the jump. {parasol} on the ground only plants it: press again to take it back.",
      done: (dt) => glide(dt, act() === Act.glide),
    },
    {
      title: "Talk",
      say: "Bram stands on the green, where you began. Go up to him and press {use}.",
      hint: "{map} shows where you are. {use} also reads, rests, rings and pulls.",
      begin: () => (talked = false),
      done() {
        const now = g.talking();
        talked ||= now;
        return talked ? (now ? 0.5 : 1) : 0;
      },
    },
    {
      title: "Wake the wheel",
      say: "What the light touches goes on, what lies in shade is held. {lamp} lights your lamp: take it under the mill, close to the wheel.",
      hint: "The mill stands at the north-west corner of the green, its wheel on the east side. The bar fills as you get closer.",
      begin() {
        command(CommandKind.turnTo, Hour.held);
        command(CommandKind.clearFlag, Flag.MILL_WHEEL);
        command(CommandKind.clearFlag, MILL_TURNS);
      },
      done() {
        if (flag(g, Flag.MILL_WHEEL)) return 1;
        const far = Math.hypot(f[Hero.pos]! - WHEEL[0], f[Hero.pos + 2]! - WHEEL[1]);
        const near = 0.7 * Math.max(0, 1 - far / 40);
        return near + (f[Hero.lamp]! > 0 ? 0.2 : 0);
      },
    },
    {
      title: "Turn the light",
      say: {
        keys: "Hold {hour}, push the {look} towards an hour, let go. The sun goes there, and every shadow with it.",
        pad: "Hold {hour}, push the {look} towards an hour, let go. The sun goes there, and every shadow with it.",
        touch:
          "Press {hour}, drag towards an hour, let go. The sun goes there, and every shadow with it.",
      },
      hint: "In the story each bell that you ring gives you its hour. Until then it is twenty to five.",
      begin: () => (hour = g.words[World.to]!),
      done: () => (g.words[World.to] === hour ? 0 : Math.min(1, f[LIGHT_AT + Light.turned]!)),
    },
    {
      title: "Shield",
      say: "A mower, and it takes you for grass. Face it and hold {guard}: the parasol stops its blows.",
      hint: "It costs breath. {dodge} gets you out of the way, and some blows only that helps against.",
      begin: meet,
      done(dt) {
        again();
        const o = mower(false);
        const on = (f[Hero.bits]! & HeroBit.guards) !== 0;
        return guard(dt, on && o >= 0 && f[o + Foe.act]! >= FoeAct.move);
      },
    },
    {
      title: "Strike",
      say: "Now break it. {lock} keeps your eyes on it, {strike} strikes, best right after its own blow.",
      hint: "Hold {strike} and let go for a heavy blow. In shade it is held and cannot fight: {parasol} planted before it is shade enough.",
      begin() {
        if (mower(false) < 0 || g.words[World.to] !== Hour.held) meet();
      },
      done() {
        again();
        const o = mower(true);
        if (o < 0) return 0;
        return f[o + Foe.act] === FoeAct.broken ? 1 : Math.min(0.95, 1 - f[o + Foe.health]!);
      },
    },
    {
      title: "Map and journal",
      say: "{map} opens the map, {journal} the journal with what people told you. Look into both.",
      begin: () => (g.seen.map = g.seen.journal = false),
      done: () => (Number(g.seen.map) + Number(g.seen.journal)) / 2,
    },
  ];
}

const TOLD =
  "In the story you start with nothing but your hat. Bram has the lamp, five bells have the hours, and you may go anywhere.";

export function createLesson(
  root: HTMLElement,
  settings: Settings,
  given: Given,
  holds: (action: Action) => boolean,
  on: { play(): void; leave(): void },
): Coach {
  const caps: Record<string, Cap> = { walk: walk(settings), look: LOOK };
  for (const action of Object.keys(settings.bindings) as Action[])
    caps[action] = { ...cap(action, settings), down: () => holds(action) };
  return createCoach(root, {
    game: "longshadow",
    caps,
    steps: lessonSteps(given),
    end: { keys: `${TOLD} ? shows all keys.`, touch: TOLD },
    play: { text: "Begin the story", run: on.play },
    leave: on.leave,
  });
}
