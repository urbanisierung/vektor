/** The browser side of crates/football: offsets into its floats and words, buttons, and the teams' way in. */
import { type Controls, type Layout, packControls, type Sim } from "@vektor/shell";

/** 0..11 the home team, its keeper first, then the away team. */
export const PLAYERS = 22;
export const PLAYER_FLOATS = 24;
export const PLAYER_WORDS = 6;
/** `Host` in crates/football/src/draw.rs. */
export const LAYOUT: Layout = {
  abi: 602,
  floats: 32 + PLAYERS * PLAYER_FLOATS,
  words: 32 + PLAYERS * PLAYER_WORDS,
};

/** Offsets into the floats, the same as in `at` of draw.rs. Metres, radians, seconds. */
export const Match = {
  /** The ball: place, speed, rotation (quaternion xyzw), spin in radians per second. */
  pos: 0,
  vel: 3,
  rot: 6,
  spin: 10,
  /** Seconds as the display shows them: 2700 a half, however long it lasts. */
  clock: 13,
  /** Where the restart is taken. */
  spot: 14,
  /** Per pad: how long its button is held, 0..1. */
  power: 17,
  /** Per pad xyz: where the ball would go if the button were let go now. */
  aim: 20,
  /** Per pad: bend of a kick being aimed, -1..1, positive to the left. */
  curl: 26,
  /** `PLAYERS` of `PLAYER_FLOATS`, see `Body`. */
  players: 32,
} as const;
/** Offsets into one player's floats, the same as in `body` of draw.rs. */
export const Body = {
  /** Between the feet; y is how high they are off the ground. */
  pos: 0,
  vel: 3,
  /** Acceleration, for leaning. */
  push: 6,
  /** 0 looks along -Z, positive turns left. */
  yaw: 9,
  /** Seconds since the act began. */
  since: 10,
  /** Seconds until the ball is met, below 0 after that; more than 90 for `Act.move`. */
  meetIn: 11,
  /** Where it is met, in the world. */
  meetAt: 12,
  /** 1 fresh, 0 worn out. */
  breath: 15,
  /** Where in a cycle of two steps the legs are, 0..1: the left foot lands at 0, the right one at 0.5. */
  stride: 16,
  /** x, z of a foot: where it stands while its flag (`leftDown`, `rightDown`) is set, else where it will land. */
  left: 17,
  right: 19,
  /** Left, right: how far a foot in the air has got, 0..1. */
  swing: 21,
} as const;
/** Offsets into the words, the same as in `word` of draw.rs. */
export const Now = {
  /** See `Phase`; ticks since it began. */
  phase: 0,
  since: 1,
  /** Home, away. */
  score: 2,
  /** 0 or 1. In the first half the home team attacks +x. */
  half: 4,
  /** Team that takes the restart. */
  taking: 5,
  /** Who has the ball, who touched it last, who scored last: 0..21, or `NONE`. */
  owner: 6,
  last: 7,
  scorer: 8,
  /** Per pad: whom it leads, or `NONE`. */
  leads: 9,
  /** Per pad: the `Button` held for power, or 0; and whom the ball would go to, or `NONE`. */
  charge: 11,
  target: 13,
  /** See `Grass`. */
  grass: 15,
  /** Per team 8, see `Count`. */
  counts: 16,
  /** `PLAYERS` of `PLAYER_WORDS`, see `About`. */
  players: 32,
} as const;
/** Offsets into one player's words, the same as in `about` of draw.rs. */
export const About = {
  /** See `Act`, and which kind of it. */
  act: 0,
  variant: 1,
  /** What meets the ball, see `Part`. */
  part: 2,
  /** Index in the squad that was handed over. */
  shirt: 3,
  /** See `Flag`. */
  flags: 4,
} as const;
/** Bits of `About.flags`. `gone`: not on the pitch. */
export const Flag = {
  gone: 1,
  booked: 2,
  sprints: 4,
  leftDown: 8,
  rightDown: 16,
  jockeys: 32,
  shields: 64,
} as const;
export const NONE = 255;

export const Phase = {
  kickOff: 0,
  play: 1,
  throwIn: 2,
  goalKick: 3,
  corner: 4,
  freeKick: 5,
  penalty: 6,
  goal: 7,
  halfTime: 8,
  fullTime: 9,
  shootout: 10,
} as const;
/** What somebody does: crates/football/src/body.rs says what each one is. */
export const Act = {
  move: 0,
  pass: 1,
  shoot: 2,
  loft: 3,
  volley: 4,
  head: 5,
  trap: 6,
  tackle: 7,
  slide: 8,
  /** Variant 0 to the keeper's left, 1 to the right. */
  dive: 9,
  catch: 10,
  hold: 11,
  throw: 12,
  throwIn: 13,
  punch: 14,
  fall: 15,
  stumble: 16,
  trick: 17,
  celebrate: 18,
  react: 19,
  signal: 20,
} as const;
/** `About.variant` of `Act.trick`: crates/football/src/body.rs says what each one is. */
export const Trick = {
  stepOver: 0,
  rollLeft: 1,
  rollRight: 2,
  dragBack: 3,
  feint: 4,
  turn: 5,
  roulette: 6,
  burst: 7,
} as const;
/** What the ball rolls on. */
export const Grass = { dry: 0, wet: 1, snow: 2 } as const;
/** How much a pad helps to find the mate and the corner. */
export const Help = { full: 0, some: 1, bare: 2 } as const;
export const Part = {
  none: 0,
  leftFoot: 1,
  rightFoot: 2,
  head: 3,
  chest: 4,
  leftHand: 5,
  rightHand: 6,
  bothHands: 7,
} as const;
/** Offsets into a team's counters. `possession` is in ticks. */
export const Count = {
  possession: 0,
  shots: 1,
  onTarget: 2,
  passes: 3,
  completed: 4,
  tackles: 5,
  corners: 6,
  fouls: 7,
} as const;

/** Bits of `Controls.buttons`: crates/football/src/pad.rs says what they do without the ball. */
export const Button = {
  pass: 1,
  through: 2,
  loft: 4,
  shoot: 8,
  sprint: 16,
  switch: 32,
  finesse: 64,
  trick: 128,
  keeper: 256,
  /** With the ball a mate runs ahead; without it a second one presses. */
  call: 512,
} as const;

/** `seat` of a cue is the player, `strength` in brackets. */
export const CueKind = {
  /** (speed, m/s) */
  kick: 1,
  /** (speed into the ground) */
  bounce: 2,
  /** Post or bar. (speed) */
  frame: 3,
  net: 4,
  touch: 5,
  /** (speed; 0 when it was caught) */
  save: 6,
  tackle: 7,
  /** `seat`: the team that takes the restart. (`Phase`) */
  phase: 8,
  /** A body in the way of a kick. (speed) */
  block: 9,
  /** Shoulder to shoulder, or brought down. (speed) */
  bump: 10,
  /** `Trick` */
  trick: 11,
  slide: 12,
} as const;

/** Players of a squad, floats per player and per team. See crates/football/src/team.rs. */
export const SQUAD = 18;
export const SKILLS = [
  "pace",
  "acceleration",
  "strength",
  "stamina",
  "control",
  "dribbling",
  "passing",
  "crossing",
  "finishing",
  "power",
  "tackling",
  "heading",
  "jumping",
  "vision",
  "positioning",
  "keeping",
  /** Metres. */
  "height",
  /** 0 right-footed, 1 left-footed. */
  "left",
] as const;
export type Skills = Record<(typeof SKILLS)[number], number>;
export const FORMATIONS = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"] as const;
export interface TeamPlan {
  /** Index in `FORMATIONS`. */
  formation: number;
  /** Shares 0..1. */
  pressing: number;
  width: number;
  direct: number;
  line: number;
}
export interface TeamSheet {
  plan: TeamPlan;
  /** `SQUAD` of them; the first eleven begin, the keeper first, then in the order of the formation. */
  squad: readonly Skills[];
}
const PLAN_FLOATS = 8;
export const TEAM_FLOATS = PLAN_FLOATS + SQUAD * SKILLS.length;

export type Side = "none" | "home" | "away";
const SIDES: readonly Side[] = ["none", "home", "away"];
/** For `sim.solo(0, skill, options(...))`. Minutes a half in real time; which team each pad leads; `Grass`; `Help`. */
export const options = (
  minutes: number,
  skill: number,
  pad1: Side,
  pad2: Side = "none",
  grass: number = Grass.dry,
  help: number = Help.full,
): number =>
  minutes |
  (skill << 6) |
  (SIDES.indexOf(pad1) << 8) |
  (SIDES.indexOf(pad2) << 10) |
  (grass << 12) |
  (help << 14);

interface Exports {
  memory: WebAssembly.Memory;
  teams(): number;
  take_teams(): number;
  command(kind: number, a: number, b: number): void;
}
export interface Board {
  /** Before `sim.solo`: who plays the next match, home and away. */
  teams(home: TeamSheet, away: TeamSheet): void;
  /** The second pad's controls, before every tick. */
  second(controls: Readonly<Controls>): void;
  /** Which team a pad (0 or 1) leads from now on. */
  seat(pad: number, side: Side): void;
  /** How much a pad helps, see `Help`. */
  help(pad: number, help: number): void;
}
export function openBoard(sim: Sim): Board {
  const x = sim.exports as unknown as Exports;
  const inbox = new Float32Array(x.memory.buffer, x.teams(), 2 * TEAM_FLOATS);
  const packed = new Uint32Array(2);
  return {
    teams(home, away) {
      [home, away].forEach(({ plan, squad }, t) => {
        const at = t * TEAM_FLOATS;
        if (squad.length !== SQUAD) throw new RangeError(`a squad has ${SQUAD} players`);
        inbox.set([plan.formation, plan.pressing, plan.width, plan.direct, plan.line], at);
        squad.forEach((skills, i) => {
          SKILLS.forEach((name, k) => {
            inbox[at + PLAN_FLOATS + i * SKILLS.length + k] = skills[name];
          });
        });
      });
      if (!x.take_teams()) throw new RangeError("a skill is out of range");
    },
    second(controls) {
      packControls(controls, packed);
      x.command(0, packed[0]!, packed[1]!);
    },
    seat: (pad, side) => x.command(1, pad, SIDES.indexOf(side)),
    help: (pad, help) => x.command(2, pad, help),
  };
}
