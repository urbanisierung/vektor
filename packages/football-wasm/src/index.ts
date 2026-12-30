/** The browser side of crates/football: offsets into its floats and words, buttons, and the teams' way in. */
import { type Controls, type Layout, packControls, type Sim } from "@vektor/shell";

/** 0..11 the home team, its keeper first, then the away team. */
export const PLAYERS = 22;
/** The players, then the referee (22) and the assistants on the touch lines at -z (23) and +z (24): laid out like players. */
export const PEOPLE = 25;
export const PLAYER_FLOATS = 20;
export const PLAYER_WORDS = 6;
/** `Host` in crates/football/src/draw.rs. */
export const LAYOUT: Layout = {
  abi: 604,
  floats: 32 + PEOPLE * PLAYER_FLOATS,
  words: 48 + PEOPLE * PLAYER_WORDS,
};

/** Offsets into the floats, the same as in `at` of draw.rs. Metres, radians, seconds. */
export const Match = {
  /** The ball: place, speed, rotation (quaternion xyzw), spin in radians per second. */
  pos: 0,
  vel: 3,
  rot: 6,
  spin: 10,
  /** Seconds as the display shows them: 2700 a half, 900 in extra time, however long it lasts; runs on in added time (45 + 2). */
  clock: 13,
  /** Where the restart is taken. */
  spot: 14,
  /** Per pad: how long its button is held, 0..1. */
  power: 17,
  /** Per pad xyz: where the ball would go if the button were let go now. */
  aim: 20,
  /** Per pad: bend of a kick being aimed, -1..1, positive to the left. */
  curl: 26,
  /** The school: x, z and radius of the ring on the grass, radius 0: none; and how much is done of what takes a while, 0..1. */
  ring: 28,
  share: 31,
  /** `PEOPLE` of `PLAYER_FLOATS`, see `Body`. */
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
  /** Seconds until the ball is met, below 0 after that; more than 90 if the act meets none. */
  meetIn: 11,
  /** Where it is met, in the world. */
  meetAt: 12,
  /** 1 fresh, 0 worn out. */
  breath: 15,
  /** What the ball gets when it is met, m/s; zero: not known. */
  aim: 16,
} as const;
/** Offsets into the words, the same as in `word` of draw.rs. */
export const Now = {
  /** See `Phase`; ticks since it began. */
  phase: 0,
  since: 1,
  /** Home, away. */
  score: 2,
  /** 0 or 1, 2 and 3 in extra time. In even halves the home team attacks +x. */
  half: 4,
  /** Team that takes the restart. */
  taking: 5,
  /** Who has the ball, who touched it last, who scored last: 0..21, or `NONE`. */
  owner: 6,
  last: 7,
  scorer: 8,
  /** Per pad: whom it leads, or `NONE`. */
  leads: 9,
  /** Minutes added to this half, 0 until they are shown. */
  added: 11,
  /** Shootout, per team: kicks taken | bit 8 + k set when kick k went in. */
  kicks: 12,
  /** After the match: 0 home, 1 away, `NONE` for a draw. */
  winner: 14,
  /** Why the ball is dead, see `Why`. */
  why: 15,
  /** Per team `COUNTS`, see `Count`. */
  counts: 16,
  /** Per pad: the `Button` held for power, or 0; and whom the ball would go to, or `NONE`. */
  charge: 40,
  target: 42,
  /** See `Grass`. */
  grass: 44,
  /** The school: see `Lesson`; how often it has to go well (so far: `score`, the tries: `Count.shots`); how the last try went, see `Verdict`. */
  lesson: 45,
  need: 46,
  verdict: 47,
  /** `PEOPLE` of `PLAYER_WORDS`, see `About`. */
  players: 48,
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
/** Bits of `About.flags`. `gone`: not on the pitch. `leaves`: walks off to be replaced, `shirt` changes at the touch line. `keeper`: in goal now. */
export const Flag = {
  gone: 1,
  booked: 2,
  sprints: 4,
  leaves: 8,
  keeper: 16,
  jockeys: 128,
  shields: 256,
} as const;
export const NONE = 255;

export const Why = { nothing: 0, foul: 1, offside: 2, backPass: 3 } as const;
/** `About.variant` of `Act.signal`: what officials show; the yaw says where to. */
export const Sign = {
  whistle: 0,
  /** For a free kick, a corner, or to the centre. */
  point: 1,
  yellow: 2,
  red: 3,
  penalty: 4,
  /** Both arms ahead. */
  advantage: 5,
  /** Arm straight up. */
  indirect: 6,
  /** Assistants: up for offside, along the line, across for a substitution. */
  flagUp: 7,
  flagAlong: 8,
  flagAcross: 9,
} as const;
/** `About.variant` of `Act.react`: only the arms move, the legs run on. `Act.celebrate`: 0 knee slide, 1 arms wide, 2 leap with fist,
 * 3 both arms to the stand, 4 finger to the ear, 5 embrace. `Act.stumble`: 0 trips, 1 charged from the left, 2 from the right.
 * `Act.fall`: 0 forward, 1 left, 2 right, 3 backward. */
export const React = {
  headInHands: 0,
  handsOnHips: 1,
  appeal: 2,
  applause: 3,
  /** Calls for the ball. */
  call: 4,
  point: 5,
  protest: 6,
  kneel: 7,
  console: 8,
  thumb: 9,
} as const;
/** What follows when the scores are level: `ends` of `options`. */
export const Ends = { draw: 0, extra: 1, shootout: 2, onlyShootout: 3 } as const;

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
  dragBack: 1,
  roulette: 2,
  roll: 3,
  feint: 4,
  flick: 5,
  heel: 6,
  turn: 7,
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
/** Offsets into a team's counters. `possession` is in tenths of a second. */
export const Count = {
  possession: 0,
  shots: 1,
  onTarget: 2,
  passes: 3,
  completed: 4,
  tackles: 5,
  corners: 6,
  fouls: 7,
  offsides: 8,
  yellows: 9,
  reds: 10,
  saves: 11,
  /** How many counters a team has. */
  all: 12,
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
  /** `seat`: the team that has the ball next. (1 short, 2 double, 3 long: the end) */
  whistle: 9,
  /** `seat`: who did it. (how bad, 0..1) */
  foul: 10,
  /** (1 yellow, 2 red, 3 the second yellow) */
  card: 11,
  offside: 12,
  /** `seat`: who was fouled. */
  advantage: 13,
  /** `seat`: the place in the eleven. (index in the squad of who comes) */
  substitute: 14,
  /** A body in the way of a kick. (speed) */
  block: 15,
  /** Shoulder to shoulder, or brought down. (speed) */
  bump: 16,
  /** `Trick` */
  trick: 17,
  slide: 18,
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
/** For `sim.solo(0, skill, options(...))`. Minutes a half in real time; which team each pad leads; `ends`: see `Ends`; `drill`: 0 a match, else see `Drill`; `grass`: `Grass`; `help`: `Help`. */
export const options = (
  minutes: number,
  skill: number,
  pad1: Side,
  pad2: Side = "none",
  ends = 0,
  drill = 0,
  grass: number = Grass.dry,
  help: number = Help.full,
): number =>
  minutes |
  (skill << 6) |
  (SIDES.indexOf(pad1) << 8) |
  (SIDES.indexOf(pad2) << 10) |
  (ends << 12) |
  (drill << 14) |
  (grass << 17) |
  (help << 19);
/** Training. A success counts as a goal of the home team. */
export const Drill = {
  none: 0,
  passing: 1,
  shooting: 2,
  crossing: 3,
  defending: 4,
  freeKicks: 5,
  penalties: 6,
  /** All that the buttons do, one lesson each: `Board.learn`. */
  school: 7,
} as const;
/** What each one asks for: crates/football/src/school.rs. */
export const Lesson = {
  run: 0,
  sprint: 1,
  pass: 2,
  longPass: 3,
  through: 4,
  lob: 5,
  shoot: 6,
  placed: 7,
  tricks: 8,
  sendAhead: 9,
  switch: 10,
  jockey: 11,
  tackle: 12,
  slide: 13,
  help: 14,
  freeKick: 15,
  penalty: 16,
} as const;
/** How a try went. */
export const Verdict = {
  none: 0,
  right: 1,
  otherButton: 2,
  missed: 3,
  away: 4,
  short: 5,
  noSprint: 6,
  noFinesse: 7,
  late: 8,
  noCall: 9,
  noBend: 10,
  otherTrick: 11,
} as const;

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
  /** At the next dead ball `shirt` of the squad comes for the one at `place` (0..11) of the eleven; five in a match. */
  substitute(team: number, place: number, shirt: number): void;
  /** Changes one share of the plan during the match, 0..1; `formation`: its index. */
  plan(team: number, what: keyof TeamPlan, value: number): void;
  /** Ends a celebration or a pause, takes a restart at once. */
  goOn(): void;
  /** How much a pad helps, see `Help`. */
  help(pad: number, help: number): void;
  /** In `Drill.school`: another `Lesson` from its beginning. */
  learn(lesson: number): void;
}
const PLAN: readonly (keyof TeamPlan)[] = ["formation", "pressing", "width", "direct", "line"];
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
    substitute: (team, place, shirt) => x.command(2, team * 11 + place, shirt),
    plan: (team, what, value) =>
      x.command(3, team | (PLAN.indexOf(what) << 8), Math.round(value * 1000)),
    goOn: () => x.command(4, 0, 0),
    help: (pad, help) => x.command(16, pad, help),
    learn: (lesson) => x.command(18, lesson, 0),
  };
}
