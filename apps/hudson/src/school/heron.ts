/** The Heron's lessons: a boat until it flies, and a boat again. */
import { land, rise, turn } from "./demo";
import type { Lesson, Step } from "./lesson";
import { climbs, down, finalHints, ground, key, onFinal, slow, tilted } from "./parts";

const straight = (s: { turned: number }): number => -s.turned;

const plough: Step = {
  say: "She swims at once: floats have no brakes. Full power, all of it.",
  how: "{more}, to the end",
  show: ["throttle"],
  can: ["pedals"],
  done: (s) => s.throttle > 0.95,
  fly: (d, s) => {
    d.throttle = 1;
    turn(d, s, straight(s));
  },
};
const step: Step = {
  say: "She ploughs like a duck, then rises and skims: that is the step. Straight on to 50 knots.",
  how: "{pedals} keep her straight",
  show: ["airspeed"],
  can: ["pedals"],
  done: (s) => s.knots > 50,
  hints: [
    { when: (s) => s.throttle < 0.95, text: "Full power." },
    { when: (s) => s.turned > 15, text: "She swings right. Left pedal." },
    { when: (s) => s.turned < -15, text: "She swings left. Right pedal." },
  ],
  fly: (d, s) => {
    d.throttle = 1;
    turn(d, s, straight(s));
  },
};
const off: Step = {
  say: "Pull, gently. The water lets go.",
  how: "{pull}",
  show: ["yoke"],
  can: ["nose", "pedals"],
  done: (s) => !s.carried && s.feet > 40,
  good: "Dry feet.",
  hints: [
    { when: (s) => s.pitch > 16, text: "Not so steep." },
    { when: (s) => s.carried && s.pull < 0.1, text: "Pull a little." },
  ],
  fly: (d, s) => {
    d.throttle = 1;
    rise(d, s, 600);
    d.pitch = Math.max(d.pitch, 0.5);
  },
};
const high: Step = {
  say: "Climb to 400 feet, about 70 knots.",
  how: "{pull} a little",
  show: ["altimeter", "airspeed"],
  can: ["nose", "wings"],
  done: (s) => s.feet > 400,
  hints: [slow, tilted, { when: (s) => s.climb < 100, text: "Pull a little more." }],
  fly: (d, s) => {
    d.throttle = 1;
    rise(d, s, 600);
  },
};

const past = (s: { along: number; up: number; off: number; carried: boolean }): string | null =>
  s.along > 1800 && s.up > 90
    ? "Too far out. We try it again."
    : Math.abs(s.off) > 1500
      ? "Out of the free water. We try it again."
      : null;
const waterHints = finalHints.slice(0, 4);
const glideDown: Step = {
  ...down,
  say: "65 knots. Throttle for the height, wheel for the aim. Follow the frames.",
  aids: ["frames", "marker"],
  done: (s) => s.up < 90,
  hints: waterHints,
  fail: past,
};
const splash: Step = {
  say: "Close the throttle, nose a little up, and wait. Water hides how high you are.",
  how: "{less}, then {pull} a little",
  show: ["throttle", "yoke"],
  can: ["power", "nose", "wings"],
  done: (s) => s.carried,
  hold: 0.5,
  good: "Splash.",
  hints: [
    { when: (s) => s.up < 12 && s.pitch < -1, text: "Nose up, or the floats dig in." },
    { when: (s) => s.throttle > 0.4 && s.up < 18, text: "Close the throttle." },
  ],
  fail: past,
  fly: (d, s) => land(d, s),
};
const stops: Step = {
  say: "Throttle closed. The water stops you, free of charge.",
  how: "Hands off",
  show: ["airspeed"],
  can: ["power"],
  done: (s) => s.carried && s.rolls < 8,
  hold: 1,
  hints: [{ when: (s) => s.throttle > 0.1, text: "Close the throttle." }],
  fly: (d, s) => land(d, s),
};

const FRESH = { from: 0, knots: 13, gusts: 0.15 } as const;
const ACROSS = { from: 75, knots: 8 } as const;

export const HERON: readonly Lesson[] = [
  {
    id: "heron-takeoff",
    aircraft: 1,
    name: "Off the water",
    about: "No runway, no brakes. Plough, climb onto the step, fly.",
    minutes: 2,
    can: ["pedals", "nose", "wings"],
    steps: [
      key(ground(false, false)),
      plough,
      step,
      off,
      high,
      {
        say: "Level off with two thirds of the power, and have a look at your floats.",
        how: "{letgo}, then {less}",
        show: ["vsi", "throttle"],
        done: (s) => Math.abs(s.climb) < 250 && s.throttle < 0.85,
        hold: 4,
        hints: [{ when: (s) => s.throttle >= 0.85, text: "Less power." }, climbs],
        fly: (d, s) => {
          d.throttle = 0.68;
          rise(d, s, 0);
        },
      },
    ],
  },
  {
    id: "heron-landing",
    aircraft: 1,
    name: "Onto the water",
    about: "Come in flat and slow, and let the water find you. First with my hand on the power.",
    minutes: 3,
    marked: true,
    can: ["power", "nose", "wings"],
    steps: [
      {
        ...glideDown,
        say: "I have the power. You aim: the ring on the open water, wings level.",
        how: "{steer}, tiny touches",
        show: [],
        from: onFinal(1900),
        helps: ["power"],
      },
      {
        ...splash,
        say: "Nose a little up now, and wait for the water.",
        how: "{pull} a little",
        helps: ["power"],
      },
      { ...stops, helps: ["power"] },
      {
        ...glideDown,
        say: "Again, and the lever is yours. 65 knots, down through the frames.",
        how: "{power} for the height",
        jump: true,
        from: onFinal(2300),
      },
      splash,
      stops,
    ],
  },
  {
    id: "heron-waves",
    aircraft: 1,
    name: "Wind and waves",
    about: "Read the water, land into the wind, and once with the wind from the side.",
    minutes: 4,
    marked: true,
    can: ["power", "nose", "wings", "pedals"],
    steps: [
      {
        ...glideDown,
        say: "Thirteen knots of wind, from ahead. Good: it takes the speed off you, over the water.",
        how: "{steer}, {power}",
        from: onFinal(1700, { throttle: 0.55 }),
        air: FRESH,
        aids: ["wind", "marker", "frames"],
      },
      {
        ...splash,
        say: "In waves keep a little power, nose up, and set her down on the backs of the floats.",
        how: "{less}, but not all; {pull} a little",
        air: FRESH,
        aids: ["wind"],
        hints: [
          {
            when: (s) => s.up < 20 && s.pitch < -1,
            text: "Nose up! Waves are harder than they look.",
          },
          { when: (s) => s.throttle > 0.5 && s.up < 40, text: "A little less power." },
        ],
      },
      {
        ...stops,
        say: "Throttle closed, yoke back. Let her nod.",
        how: "{less}, {pull}",
        air: FRESH,
      },
      {
        ...glideDown,
        say: "A narrow water leaves no choice: wind from the right. Nose into it, ring straight on.",
        how: "{steer} for the ring",
        jump: true,
        from: onFinal(1900, { turned: 5 }),
        air: ACROSS,
        aids: ["wind", "marker"],
        helps: ["power"],
      },
      {
        ...splash,
        say: "Left pedal just before the water: floats want to meet it straight.",
        how: "{leftpedal}, and {pull} a little",
        show: ["pedals"],
        air: ACROSS,
        aids: ["wind"],
        helps: ["power"],
        fly: (d, s) => land(d, s),
      },
      {
        ...stops,
        air: ACROSS,
        say: "She turns into the wind by herself now, like a weathercock. Let her.",
      },
    ],
  },
  {
    id: "heron-check",
    aircraft: 1,
    name: "Check flight",
    about:
      "Off the water, once round, and back onto it. Then you are captain of a very light ship.",
    minutes: 5,
    check: true,
    marked: true,
    steps: [
      {
        say: "Your ship. Start the engine, take off and climb to 500 feet.",
        from: ground(false, false),
        done: (s) => !s.carried && s.feet > 500,
        hints: [{ when: (s) => !s.carried && s.knots < 54, text: "Too slow in the climb." }],
        fly: (d, s) => {
          d.engine = true;
          d.throttle = 1;
          turn(d, s, straight(s));
          if (s.knots > 50 || !s.carried) {
            rise(d, s, 600);
            if (s.carried) d.pitch = 0.5;
          }
        },
      },
      {
        say: (f) =>
          `Now turn all the way round, to the ${f.side < 0 ? "left" : "right"}, and keep 500 feet or more.`,
        done: (_, t) => Math.abs(t.round) > 330,
        hints: [
          { when: (s) => s.feet < 330, text: "Low in the turn." },
          { when: (s) => Math.abs(s.bank) > 50, text: "Banked too steeply so low." },
        ],
        fail: (_, t) => (t.time > 200 ? "All the way round, please. Once more." : null),
        fly: (d, s, _, f) => {
          d.roll = 0.5 * f.side;
          d.throttle = 0.72;
          rise(d, s, (560 - s.feet) * 3);
        },
      },
      {
        say: "Land on the free water ahead, gently, and let her swim.",
        jump: true,
        from: { on: false, along: -2600, feet: 520, knots: 78, throttle: 0.5 },
        done: (s) => s.carried && s.rolls < 8,
        hold: 1,
        hints: [
          {
            when: (s) => !s.carried && s.up > 40 && s.knots < 52,
            text: "Too slow on the way down.",
          },
        ],
        fail: past,
        fly: (d, s) => land(d, s),
      },
    ],
  },
];
