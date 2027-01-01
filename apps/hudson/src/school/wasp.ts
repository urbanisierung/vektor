/** The Wasp's lessons: standing in the air, and standing exactly there. */
import { creep, go, hover } from "./demo";
import type { Lesson, Step } from "./lesson";
import { ground, key } from "./parts";
import { FEET, turnOf } from "./seen";
import { SQUARE, STEEP } from "./ways";

const away = (s: { along: number; off: number }): number => Math.hypot(s.along, s.off);
const pastLawn = (s: { along: number; off: number }): string | null =>
  away(s) > 450 && s.along > 0 ? "Past the lawn. We try it again." : null;
const settle: Step = {
  say: "Lower the lever, gently. The air under you makes a cushion for the last metre.",
  how: "{less}, in short holds",
  show: ["collective"],
  can: ["wings", "nose", "power"],
  done: (s) => s.carried && s.rolls < 1,
  hold: 1.5,
  good: "Like a leaf.",
  hints: [{ when: (s) => s.climb < -500, text: "Slower. Raise the lever a little." }],
  fail: pastLawn,
  fly: (d, s) => {
    if (!s.carried) go(d, s, [0, 0]);
    d.throttle = 0.25;
  },
};
const still: Step = {
  say: "Stand still over the grass.",
  how: "{letgo}, then {steer} in small touches",
  show: ["cyclic"],
  can: ["wings", "nose", "power"],
  done: (s) => s.rolls < 5 && away(s) < 60,
  hold: 2,
  hints: [
    { when: (s) => s.rolls >= 5, text: "Still moving. Stick against it, then let go." },
    { when: (s) => away(s) >= 60, text: "The spot is a little further." },
  ],
  fail: pastLawn,
  fly: (d, s) => {
    go(d, s, [0, 0]);
    hover(d, s, 30);
  },
};
const LOW = 8;
const corner = (i: 1 | 2 | 3 | 4, say: string, how: string): Step => ({
  say,
  how,
  show: ["cyclic"],
  way: "taxi",
  aids: ["frames"],
  can: ["power", "wings", "nose"],
  patience: 60,
  done: (s) => Math.hypot(s.along - SQUARE[i]![0], s.off - SQUARE[i]![1]) < 7 && s.rolls < 7,
  hints: [
    { when: (s) => s.feet > 40, text: "High. A taxi, not a lift: lever down a little." },
    { when: (s) => s.feet < 2.5, text: "Low. Lever up a little." },
    { when: (s) => s.rolls > 9, text: "Walking pace. Let go of the stick, she stops." },
    { when: (s) => Math.abs(s.turned) > 25, text: "Keep the nose ahead, with the pedals." },
  ],
  fail: (s) => (away(s) > 160 ? "Off the lawn. We begin again in the middle." : null),
  fly: (d, s) => {
    creep(d, s, SQUARE[i]!, LOW);
  },
});

export const WASP: readonly Lesson[] = [
  {
    id: "wasp-hover",
    aircraft: 2,
    name: "Hover",
    about: "Start the rotor, lift off a few metres, stand in the air and turn on the spot.",
    minutes: 2,
    can: ["power", "wings", "nose"],
    steps: [
      key(ground(false, false)),
      {
        say: "Raise the lever at your left. The blades bite, and up you go.",
        how: "{more}",
        show: ["collective"],
        done: (s) => !s.carried && s.feet > 12,
        good: "Look, no runway.",
        fly: (d) => {
          d.throttle = 0.8;
        },
      },
      {
        say: "Now let go of everything. She stands in the air. Keep her between 15 and 60 feet.",
        how: "{power}: up and down",
        show: ["altimeter", "cyclic"],
        done: (s) => s.feet > 8 && s.feet < 80 && s.rolls < 5,
        hold: 6,
        hints: [
          { when: (s) => s.feet >= 80, text: "High. Lower the lever a little." },
          { when: (s) => s.feet <= 8, text: "Low. Raise the lever a little." },
          { when: (s) => s.rolls >= 5, text: "You drift. Let the stick come to the middle." },
        ],
        fly: (d, s) => {
          hover(d, s, 30);
        },
      },
      {
        say: "The pedals turn you on the spot. A quarter turn, either way.",
        how: "{pedals}",
        show: ["pedals"],
        done: (s, t) => Math.abs(turnOf(s.heading - t.heading)) > 80,
        fly: (d, s) => {
          hover(d, s, 30);
          d.rudder = 0.6;
        },
      },
      {
        say: "Down again, slowly, until the skids stand.",
        how: "{less}, in short holds",
        show: ["collective"],
        done: (s) => s.carried,
        hold: 1.5,
        hints: [{ when: (s) => s.climb < -500, text: "Slower. Raise the lever a little." }],
        fly: (d) => {
          d.throttle = 0.25;
        },
      },
    ],
  },
  {
    id: "wasp-fly",
    aircraft: 2,
    name: "Forward and stop",
    about: "Tilt the rotor and she runs. Tilt it back and she stops.",
    minutes: 2,
    can: ["power", "nose", "wings"],
    steps: [
      {
        say: "Lift off to about 100 feet.",
        how: "{more}, then let the lever go",
        show: ["collective"],
        from: ground(true, false),
        done: (s) => s.feet > 80,
        fly: (d) => {
          d.throttle = 0.9;
        },
      },
      {
        say: "Stick forward. The nose drops and she gathers speed: 50 knots.",
        how: "{push}, and hold it",
        show: ["cyclic", "airspeed"],
        done: (s) => s.knots > 48,
        hints: [
          { when: (s) => s.feet < 40, text: "Low. Raise the lever." },
          { when: (s) => s.pull > -0.2, text: "Push the stick forward." },
        ],
        fly: (d, s) => {
          hover(d, s, 130);
          d.pitch = -0.6;
        },
      },
      {
        say: "Turn right while you fly: lean on the stick, as in an aeroplane.",
        how: "{push} and {right}",
        show: ["cyclic", "heading"],
        done: (s, t) => turnOf(s.heading - t.heading) > 60,
        hints: [
          { when: (s) => s.feet < 40, text: "Low. Raise the lever." },
          { when: (s) => s.knots < 25, text: "Keep the speed: stick forward." },
        ],
        fly: (d, s) => {
          hover(d, s, 130);
          d.pitch = -0.6;
          d.roll = 0.5;
        },
      },
      {
        say: "And stop. She needs some room for it, so think of it early.",
        how: "{letgo}, or {pull}",
        show: ["cyclic", "airspeed"],
        done: (s) => s.rolls < 6 && s.feet > 20,
        hold: 3,
        hints: [{ when: (s) => s.feet < 40, text: "Low. Raise the lever." }],
        fly: (d, s) => {
          hover(d, s, 130);
        },
      },
    ],
  },
  {
    id: "wasp-landing",
    aircraft: 2,
    name: "Landing on a lawn",
    about: "Slower and lower at the same time, then straight down.",
    minutes: 3,
    marked: true,
    can: ["power", "nose", "wings"],
    steps: [
      {
        say: "I work the lever. You keep her coming through the frames: the nearer, the slower.",
        how: "{push}, less and less",
        show: ["cyclic"],
        way: "spot",
        aids: ["frames", "marker"],
        helps: ["power"],
        from: { on: false, along: -1000, feet: 310, knots: 45, throttle: 0.5 },
        done: (s) => away(s) < 40 && s.feet < 130,
        patience: 90,
        hints: [
          { when: (s) => s.along > -250 && s.rolls > 40, text: "Too fast. Pull back a little." },
          { when: (s) => s.climb < -900, text: "You sink fast. Raise the lever." },
          { when: (s) => s.rolls < 6 && away(s) > 80, text: "Further forward: push a little." },
        ],
        fail: pastLawn,
        fly: (d, s) => {
          const far = go(d, s, [0, 0]);
          hover(d, s, 25 + far * 0.32);
        },
      },
      { ...still, helps: ["power"] },
      settle,
    ],
  },
  {
    id: "wasp-taxi",
    aircraft: 2,
    name: "Hover taxi",
    about: "A square over the lawn, eight feet up, the nose always ahead. Harder than it sounds.",
    minutes: 3,
    marked: true,
    can: ["power", "wings", "nose"],
    steps: [
      {
        say: "Lift her just off the grass, and let her stand there.",
        how: "A short tap of {more}",
        show: ["collective"],
        from: ground(true, false),
        done: (s) => !s.carried && s.feet > 3 && s.feet < 40 && s.rolls < 5,
        hold: 2,
        hints: [
          { when: (s) => s.feet >= 40, text: "High. A little lever down." },
          {
            when: (s, t) => t.time > 5 && s.feet <= 3,
            text: "Lever up until the skids leave the grass.",
          },
        ],
        fly: (d, s) => hover(d, s, LOW),
      },
      corner(
        1,
        "Forward at walking pace, through the small frames to the first corner.",
        "{push}, a breath of it",
      ),
      corner(
        2,
        "Now sideways to the left, without turning. Yes, she can.",
        "{left}, a breath of it",
      ),
      corner(3, "Backwards. You cannot see where you go, so go slowly.", "{pull}, a breath of it"),
      corner(4, "And right, to where you began.", "{right}, a breath of it"),
      settle,
    ],
  },
  {
    id: "wasp-spot",
    aircraft: 2,
    name: "A small spot",
    about: "Steeply down, as between houses, and onto a circle hardly larger than the rotor.",
    minutes: 3,
    marked: true,
    can: ["power", "nose", "wings"],
    steps: [
      {
        say: "Houses all round, says the exercise. Come down steeply and slowly, through the frames.",
        how: "{push} a little, {power} for the height",
        show: ["cyclic", "collective"],
        way: "steep",
        aids: ["frames"],
        from: { on: false, along: -470, feet: 470 * STEEP * FEET, knots: 14, throttle: 0.5 },
        patience: 100,
        done: (s) => away(s) < 14 && s.feet < 60,
        hints: [
          {
            when: (s) => s.climb < -650,
            text: "Sinking fast. Lever up, or she falls into her own wind.",
          },
          {
            when: (s) => s.feet - Math.max(0, -s.along) * STEEP * FEET > 70,
            text: "High. Lever down a little.",
          },
          {
            when: (s) => s.feet - Math.max(0, -s.along) * STEEP * FEET < -60,
            text: "Low: a chimney would mind. Lever up.",
          },
          { when: (s) => s.rolls > 26, text: "Too fast. Pull a little." },
          { when: (s) => s.rolls < 4 && away(s) > 30, text: "Further: push a little." },
        ],
        fail: pastLawn,
        fly: (d, s) => {
          const far = go(d, s, [0, 0]);
          if (d.pitch < -0.17) d.pitch = -0.17;
          hover(d, s, 12 + far * STEEP * FEET);
        },
      },
      {
        ...still,
        say: "Now stand over the circle: the small plan shows it. Your eyes stay far ahead, not below.",
        aids: ["mark", "spot"],
        goal: () => ({ name: "Spot", along: 0, off: 0 }),
        done: (s) => s.rolls < 3 && away(s) < 9,
        hold: 2,
        hints: [
          { when: (s) => s.rolls >= 5, text: "Still moving. Stick against it, then let go." },
          { when: (s) => away(s) >= 9 && s.along < -5, text: "A little further forward." },
          { when: (s) => away(s) >= 9 && s.along > 5, text: "A little back." },
          { when: (s) => away(s) >= 9 && s.off < 0, text: "A little to the right." },
          { when: (s) => away(s) >= 9, text: "A little to the left." },
        ],
        fly: (d, s) => {
          creep(d, s, [0, 0], 14);
        },
      },
      {
        ...settle,
        aids: ["spot"],
        fly: (d, s) => {
          if (!s.carried) creep(d, s, [0, 0], 14);
          d.throttle = 0.28;
        },
      },
    ],
  },
  {
    id: "wasp-check",
    aircraft: 2,
    name: "Check flight",
    about: "Up, away, back, and down where you began. Small aircraft, small spot, real licence.",
    minutes: 4,
    check: true,
    marked: true,
    steps: [
      {
        say: "Start the rotor, lift off to 100 feet, and fly away over the lawn's edge.",
        from: ground(false, false),
        done: (s) => s.feet > 80 && s.knots > 40,
        hints: [
          { when: (s) => s.climb < -700 && s.up < 150, text: "Sank fast, close to the ground." },
        ],
        fly: (d, s) => {
          d.engine = true;
          hover(d, s, 160);
          d.pitch = s.feet > 60 ? -0.6 : 0;
        },
      },
      {
        say: "Come in again, and stop dead over the lawn, no higher than 60 feet.",
        jump: true,
        from: { on: false, along: -900, feet: 280, knots: 45, throttle: 0.5 },
        done: (s) => away(s) < 25 && s.feet < 60 && s.rolls < 4,
        hold: 3,
        hints: [
          { when: (s) => s.climb < -800 && s.up < 200, text: "Sank fast, close to the ground." },
          { when: (s) => away(s) < 120 && s.rolls > 42, text: "Far too fast, so near." },
        ],
        fail: pastLawn,
        fly: (d, s) => {
          const far = go(d, s, [0, 0]);
          hover(d, s, 25 + far * 0.32);
        },
      },
      {
        say: "Set her down. I hold my coffee, so gently.",
        done: (s) => s.carried && s.rolls < 1,
        hold: 1.5,
        fail: pastLawn,
        fly: settle.fly,
      },
    ],
  },
];
