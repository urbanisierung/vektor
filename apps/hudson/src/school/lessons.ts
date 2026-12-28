/** The lessons, step by step: what the instructor says, what shows that it is done, what goes wrong. No page, no sim. */
import { along, type Doing, go, height, hover, land, middle, rise, speed, turn } from "./demo";
import type { Field } from "./fields";
import { FEET, type Seen, turnOf } from "./seen";
import { AIM, type Follow, glide, type WayName } from "./ways";

/** Where a step begins when it has to be flown again: on the ground, or in the air. */
export type From =
  | { on: true; engine: boolean; brake: boolean }
  | {
      on: false;
      along: number;
      off?: number;
      feet: number;
      /** Degrees to the right of the field's direction. */
      turned?: number;
      knots: number;
      flaps?: number;
      throttle: number;
    };

/** What a step remembers. */
export interface Tally {
  /** Seconds since it began. */
  time: number;
  /** As it was when the step began. */
  feet: number;
  heading: number;
  /** Bits of what was tried already. */
  tried: number;
  /** An element of the cockpit that was looked up, or "" ; the way being flown. */
  asked: string;
  way: Follow | null;
}

export interface Hint {
  when(s: Seen, t: Tally): boolean;
  text: string;
}

export interface Step {
  /** One or two short sentences. */
  say: string | ((f: Field) => string);
  /** What to press, by keys and by fingers. */
  keys?: string;
  touch?: string;
  /** Elements of the cockpit that are marked. */
  show?: readonly string[];
  /** Done by reading: goes on with a button. */
  read?: true;
  done(s: Seen, t: Tally, f: Field): boolean;
  /** Seconds for which `done` must hold. */
  hold?: number;
  /** The first that fits is said. */
  hints?: readonly Hint[];
  /** Words for why it has to be flown again, or null. */
  fail?(s: Seen, t: Tally, f: Field): string | null;
  from?: From;
  way?: WayName;
  fly(d: Doing, s: Seen, t: Tally, f: Field): void;
}

export interface Lesson {
  id: string;
  /** `Aircraft`. */
  aircraft: number;
  name: string;
  about: string;
  /** The controls are the rudders. */
  real?: true;
  /** Ends on the ground, and the landing is judged. */
  marked?: true;
  steps: readonly Step[];
}

const degrees = (v: number): string => String(Math.round((v + 360) % 360) || 360).padStart(3, "0");
const near = (v: number, to: number, by: number): boolean => Math.abs(v - to) <= by;
const compass = (f: Field, off: number): string => degrees((f.heading * 180) / Math.PI + off);
/** Tried both ways: sets a bit each. */
const both = (t: Tally, v: number, by = 0.3): boolean => {
  if (v < -by) t.tried |= 1;
  if (v > by) t.tried |= 2;
  return t.tried === 3;
};
/** Wiggles a control, for the instructor. */
const wiggle = (t: Tally): number => Math.sin(t.time * 2.5) * 0.8;

const read = (say: string, id: string): Step => ({
  say,
  show: [id],
  read: true,
  done: (_, t) => t.asked === id,
  fly: (_, __, t) => {
    if (t.time > 3) t.asked = id;
  },
});

// ---- what goes wrong ----

const left: Hint = {
  when: (s) => s.off < -7,
  text: "You drift to the left. A little right pedal.",
};
const right: Hint = {
  when: (s) => s.off > 7,
  text: "You drift to the right. A little left pedal.",
};
const slow: Hint = { when: (s) => s.knots < 62, text: "Slow. Lower the nose a little." };
const steep: Hint = {
  when: (s) => Math.abs(s.bank) > 45,
  text: "That is steep. Take some of the bank out.",
};
const tilted: Hint = {
  when: (s) => Math.abs(s.bank) > 10,
  text: "One wing hangs. Level them with the horizon.",
};
const brakeOn: Hint = {
  when: (s) => s.brake && s.throttle > 0.3,
  text: "The parking brake still holds you.",
};
const offRunway = (s: Seen, _: Tally, f: Field): string | null =>
  s.carried && Math.abs(s.off) > 45
    ? "Off the runway. Back to the start."
    : s.carried && s.along > f.long - 60 && s.knots > 20
      ? "The runway is used up. Back to the start."
      : null;
const offFinal = (s: Seen): string | null =>
  s.along > 700 && s.up > 60
    ? "Too far along to land here. We try it again."
    : s.along < -300 && Math.abs(s.off) > 700
      ? "The runway is out of reach. We try it again."
      : s.carried && s.along < -40
        ? "Down before the runway. We try it again."
        : null;
const path = (s: Seen): number => s.feet - glide(s.along) * FEET;
const finalHints: readonly Hint[] = [
  { when: (s) => s.knots < 55, text: "Too slow. Nose down, a little more power." },
  { when: (s) => path(s) < -60, text: "Too low. Add some power." },
  { when: (s) => path(s) > 80, text: "Too high. Take off some power." },
  { when: (s) => s.knots > 82, text: "Too fast. Less power, nose a little up." },
  { when: (s) => s.off < -40 && s.turned < 2, text: "Left of the runway. A gentle turn right." },
  { when: (s) => s.off > 40 && s.turned > -2, text: "Right of the runway. A gentle turn left." },
];

// ---- steps that come again ----

const key = (from?: From): Step => ({
  say: "Turn the key to start the engine.",
  keys: "I, or press the key in the cockpit",
  touch: "Tap the marked key",
  show: ["key"],
  ...(from && { from }),
  done: (s) => s.runs,
  fly: (d) => {
    d.engine = true;
  },
});
const unbrake: Step = {
  say: "Let go of the parking brake.",
  keys: "B, or press the handle",
  touch: "Tap the marked handle",
  show: ["brake"],
  done: (s) => !s.brake,
  fly: (d) => {
    d.brake = false;
  },
};
const fullPower: Step = {
  say: "Push the throttle all the way in. Look far down the runway.",
  keys: "Hold Shift, or drag the throttle",
  touch: "Lever at the left edge up",
  show: ["throttle"],
  done: (s) => s.throttle > 0.95 && s.knots > 15,
  hints: [brakeOn, left, right],
  fail: offRunway,
  fly: (d, s) => {
    d.throttle = 1;
    middle(d, s);
  },
};
const roll: Step = {
  say: "Keep to the middle line. Watch the airspeed: at 55 knots she is ready to fly.",
  keys: "Q and E: pedals",
  touch: "Left thumb sideways: pedals",
  show: ["airspeed"],
  done: (s) => s.knots >= 55,
  hints: [brakeOn, left, right],
  fail: offRunway,
  fly: (d, s) => {
    d.throttle = 1;
    middle(d, s);
  },
};
const lift: Step = {
  say: "Now pull, gently, and wait. She lifts off by herself.",
  keys: "Down arrow or S",
  touch: "Right thumb down",
  show: ["yoke"],
  done: (s) => !s.carried && s.feet > 40,
  hints: [
    { when: (s) => s.pitch > 16, text: "Not so steep. Let go a little." },
    { when: (s) => s.pull < 0.1 && s.carried, text: "Pull the yoke towards you." },
    left,
    right,
  ],
  fail: offRunway,
  fly: (d, s) => {
    d.throttle = 1;
    rise(d, s, 650);
    d.pitch = Math.max(d.pitch, 0.5);
    middle(d, s);
  },
};
const settleOn: Step = {
  say: "Over the threshold. Close the throttle and look at the far end of the runway.",
  keys: "Hold Ctrl",
  touch: "Lever all the way down",
  show: ["throttle"],
  done: (s) => s.throttle < 0.08 || s.carried,
  hints: finalHints.slice(4),
  fail: offFinal,
  fly: (d, s) => {
    land(d, s);
    d.throttle = 0;
  },
};
const flare: Step = {
  say: "Hold the nose just above the horizon and let her sink onto the wheels.",
  keys: "Down arrow, a little",
  touch: "Right thumb, a little down",
  show: ["yoke"],
  done: (s) => s.carried,
  hold: 0.5,
  hints: [
    { when: (s) => s.up < 15 && s.pitch < -1, text: "Nose up. The main wheels touch first." },
    { when: (s) => s.up > 30 && s.climb > 100, text: "She climbs again. Ease off." },
  ],
  fail: offFinal,
  fly: (d, s) => land(d, s),
};
const stop: Step = {
  say: "Down! Brake, and keep to the middle until she stands.",
  keys: "Hold Space",
  touch: "Hold Brakes",
  show: ["pedals"],
  done: (s) => s.carried && s.rolls < 1,
  hold: 1.2,
  hints: [{ when: (s) => s.throttle > 0.1, text: "Close the throttle first." }, left, right],
  fail: offFinal,
  fly: (d, s) => land(d, s),
};
const down: Step = {
  say: "Fly through the frames. Yoke for the aim, throttle for the height. 65 knots.",
  keys: "Arrows aim, Shift and Ctrl: power",
  touch: "Right thumb aims, lever for power",
  show: ["airspeed"],
  way: "final",
  done: (s) => s.along > -250 && s.up < 110,
  hints: finalHints,
  fail: offFinal,
  fly: (d, s) => land(d, s),
};

const ground = (engine: boolean, brake = true): From => ({ on: true, engine, brake });

export const LESSONS: readonly Lesson[] = [
  {
    id: "kite-cockpit",
    aircraft: 0,
    name: "1. Your cockpit",
    about:
      "What the dials say, what the levers do, and how the engine starts. You stay on the ground.",
    steps: [
      {
        ...read(
          "Welcome aboard. This is the airspeed: how fast the air meets the wing.",
          "airspeed",
        ),
        from: ground(false),
      },
      read(
        "The horizon. The little wings are yours: it shows whether you bank, climb or sink.",
        "horizon",
      ),
      read(
        "The altimeter, a clock for height. The long hand counts hundreds of feet.",
        "altimeter",
      ),
      read("The heading: the number at the top is where the nose points. 360 is north.", "heading"),
      read("And this one shows how fast you climb or sink. In the middle you are level.", "vsi"),
      {
        say: "Turn the yoke left and right. In the air this banks the wings.",
        keys: "Left and right arrow, or drag the yoke",
        touch: "Right thumb sideways",
        show: ["yoke"],
        done: (s, t) => both(t, s.roll),
        fly: (d, _, t) => {
          d.roll = wiggle(t);
        },
      },
      {
        say: "Pull it, then push it. Pulling lifts the nose.",
        keys: "Down arrow pulls, up arrow pushes",
        touch: "Right thumb down, then up",
        show: ["yoke"],
        done: (s, t) => both(t, s.pull),
        fly: (d, _, t) => {
          d.pitch = wiggle(t);
        },
      },
      {
        say: "Press both pedals, one after the other. They swing the nose, and steer on the ground.",
        keys: "Q and E",
        touch: "Left thumb sideways",
        show: ["pedals"],
        done: (s, t) => both(t, s.rudder),
        fly: (d, _, t) => {
          d.rudder = wiggle(t);
        },
      },
      {
        say: "Flaps make the wing carry more when you are slow. Lower them half way.",
        keys: "Hold F, or drag the lever down",
        touch: "Hold Flaps down",
        show: ["flaps"],
        done: (s) => s.flaps > 0.4,
        fly: (d) => {
          d.flaps = 0.6;
        },
      },
      {
        say: "And all the way up again.",
        keys: "Hold R, or drag the lever up",
        touch: "Hold Flaps up",
        show: ["flaps"],
        done: (s) => s.flaps < 0.08,
        fly: (d) => {
          d.flaps = 0;
        },
      },
      {
        say: "The parking brake is set: the handle is out. It holds you while the engine starts.",
        keys: "B sets it and lets it go",
        touch: "Tap the handle to set it or let it go",
        show: ["brake"],
        read: true,
        done: (s, t) => t.asked === "brake" && s.brake,
        hints: [{ when: (s) => !s.brake, text: "Set the brake again before you start." }],
        fly: (d, _, t) => {
          d.brake = true;
          if (t.time > 3) t.asked = "brake";
        },
      },
      key(),
      {
        say: "Listen. Give her a little throttle, and watch the revs rise.",
        keys: "Shift, or drag the throttle",
        touch: "Lever at the left edge up",
        show: ["throttle", "rpm"],
        done: (s) => s.throttle > 0.25,
        fly: (d) => {
          d.throttle = 0.35;
        },
      },
      {
        say: "Back to idle. That is all it takes. Next we fly.",
        keys: "Ctrl",
        touch: "Lever down",
        show: ["throttle"],
        done: (s) => s.throttle < 0.08,
        hold: 1,
        fly: (d) => {
          d.throttle = 0;
        },
      },
    ],
  },
  {
    id: "kite-takeoff",
    aircraft: 0,
    name: "2. Take-off",
    about: "Down the runway, off the ground and up to a thousand feet.",
    steps: [
      { ...unbrake, from: ground(true) },
      fullPower,
      roll,
      lift,
      {
        say: "You fly! Climb straight ahead with full power, about 75 knots.",
        keys: "Down arrow a little; too slow: let go",
        touch: "Right thumb a little down",
        show: ["airspeed", "altimeter"],
        done: (s) => s.feet > 1000,
        hints: [
          slow,
          { when: (s) => s.climb < 150 && s.feet > 60, text: "Pull a little more to climb." },
          { when: (s) => s.throttle < 0.9, text: "Full power for the climb." },
          tilted,
        ],
        fly: (d, s) => {
          d.throttle = 1;
          rise(d, s, 700);
          middle(d, s);
        },
      },
      {
        say: "High enough. Lower the nose to the horizon and take the power back to two thirds.",
        keys: "Let go of the yoke, Ctrl for less power",
        touch: "Let go, lever down to 65 %",
        show: ["horizon", "throttle"],
        done: (s) => Math.abs(s.climb) < 250 && s.throttle > 0.45 && s.throttle < 0.8,
        hold: 4,
        hints: [
          { when: (s) => s.throttle >= 0.8, text: "Less power." },
          { when: (s) => s.throttle <= 0.45, text: "A little more power, two thirds." },
          { when: (s) => s.climb > 250, text: "Still climbing. Nose down a little." },
        ],
        fly: (d, s) => {
          d.throttle = 0.65;
          rise(d, s, 0);
          middle(d, s);
        },
      },
    ],
  },
  {
    id: "kite-level",
    aircraft: 0,
    name: "3. Up, down and level",
    about:
      "Power makes you climb, the nose sets the speed. Hold a height, leave it, find it again.",
    steps: [
      {
        say: "Fly level: wings on the horizon, the climb dial in the middle. Hold it.",
        keys: "Arrows, in small touches",
        touch: "Right thumb, in small moves",
        show: ["horizon", "vsi"],
        from: { on: false, along: 1500, feet: 1500, knots: 100, throttle: 0.65 },
        done: (s) => Math.abs(s.climb) < 200 && Math.abs(s.bank) < 8,
        hold: 6,
        hints: [
          tilted,
          { when: (s) => s.climb < -200, text: "You sink. Pull a little." },
          { when: (s) => s.climb > 200, text: "You climb. Push a little." },
        ],
        fly: (d, s) => {
          rise(d, s, 0);
          turn(d, s, 0);
          d.throttle = 0.65;
        },
      },
      {
        say: "Climb 400 feet: first full power, then lift the nose.",
        keys: "Shift, then down arrow",
        touch: "Lever up, then right thumb down",
        show: ["throttle", "altimeter"],
        done: (s, t) => s.feet > t.feet + 400,
        hints: [
          { when: (s) => s.throttle < 0.9, text: "Power first." },
          slow,
          { when: (s) => s.climb < 100, text: "Now lift the nose." },
        ],
        fly: (d, s) => {
          d.throttle = 1;
          rise(d, s, 700);
        },
      },
      {
        say: "Level again: nose down to the horizon, then two thirds of the power.",
        keys: "Up arrow, then Ctrl",
        touch: "Right thumb up, lever to 65 %",
        show: ["vsi", "throttle"],
        done: (s) => Math.abs(s.climb) < 200 && s.throttle < 0.8,
        hold: 4,
        hints: [
          { when: (s) => s.throttle >= 0.8, text: "Less power." },
          { when: (s) => s.climb > 200, text: "Push a little, you still climb." },
          { when: (s) => s.climb < -200, text: "Pull a little, you sink." },
        ],
        fly: (d, s) => {
          d.throttle = 0.65;
          rise(d, s, 0);
        },
      },
      {
        say: "Now down 500 feet: a third of the power, and let the nose sink. Below 110 knots.",
        keys: "Ctrl, then up arrow a little",
        touch: "Lever to 30 %, right thumb up a little",
        show: ["throttle", "airspeed"],
        done: (s, t) => s.feet < t.feet - 500,
        hints: [
          { when: (s) => s.knots > 115, text: "Fast. Less power, nose up a little." },
          { when: (s) => s.throttle > 0.5, text: "Take the power back first." },
          { when: (s) => s.climb > -150, text: "Let the nose sink a little." },
        ],
        fly: (d, s) => {
          d.throttle = 0.3;
          rise(d, s, -600);
        },
      },
      {
        say: "Catch her: level, two thirds of the power, and hold it.",
        keys: "Down arrow, then Shift",
        touch: "Right thumb down, lever to 65 %",
        show: ["vsi", "throttle"],
        done: (s) => Math.abs(s.climb) < 200 && s.throttle > 0.5 && Math.abs(s.bank) < 10,
        hold: 5,
        hints: [
          { when: (s) => s.throttle <= 0.5, text: "More power, or she slows down." },
          { when: (s) => s.climb < -200, text: "Still sinking. Pull a little." },
          { when: (s) => s.climb > 200, text: "Enough. You climb." },
        ],
        fly: (d, s) => {
          d.throttle = 0.65;
          rise(d, s, 0);
        },
      },
    ],
  },
  {
    id: "kite-turns",
    aircraft: 0,
    name: "4. Turns",
    about: "Bank, hold, roll out: to the left, to the right, and onto a heading.",
    steps: [
      {
        say: "Bank to the left until the horizon shows 20 degrees, and hold it.",
        keys: "Left arrow, in small touches",
        touch: "Right thumb to the left",
        show: ["horizon"],
        from: { on: false, along: 1500, feet: 1500, knots: 100, throttle: 0.65 },
        done: (s) => s.bank < -12 && s.bank > -40,
        hold: 3,
        hints: [
          steep,
          { when: (s) => s.bank > 5, text: "The other way: to the left." },
          { when: (s) => s.climb < -400, text: "The nose sinks in a turn. Pull a little." },
        ],
        fly: (d, s) => {
          d.roll = -0.4;
          rise(d, s, 0);
        },
      },
      {
        say: (f) =>
          `Stay in the turn, and level the wings when the heading shows ${compass(f, -90)}.`,
        keys: "Left arrow, then right arrow to roll out",
        touch: "Right thumb left, then right to roll out",
        show: ["heading"],
        done: (s) => near(turnOf(s.turned + 90), 0, 14) && Math.abs(s.bank) < 8,
        hold: 2,
        hints: [
          steep,
          {
            when: (s) => near(turnOf(s.turned + 90), 0, 14) && Math.abs(s.bank) >= 8,
            text: "Now! Level the wings.",
          },
          {
            when: (s) => turnOf(s.turned + 90) < -14,
            text: "Past it. Come back with a gentle turn right.",
          },
        ],
        fly: (d, s) => {
          turn(d, s, turnOf(-90 - s.turned));
          rise(d, s, 0);
        },
      },
      {
        say: (f) => `Now to the right, all the way round to ${compass(f, 90)}.`,
        keys: "Right arrow",
        touch: "Right thumb to the right",
        show: ["heading", "horizon"],
        done: (s) => near(turnOf(s.turned - 90), 0, 14) && Math.abs(s.bank) < 8,
        hold: 2,
        hints: [
          steep,
          {
            when: (s) => near(turnOf(s.turned - 90), 0, 14) && Math.abs(s.bank) >= 8,
            text: "Now! Level the wings.",
          },
          { when: (s) => s.climb < -400, text: "Pull a little while you turn." },
        ],
        fly: (d, s) => {
          // The long way round, over the field's direction.
          turn(
            d,
            s,
            s.turned > 90 ? turnOf(90 - s.turned) : Math.min(60, (90 - s.turned + 360) % 360),
          );
          rise(d, s, 0);
        },
      },
      {
        say: "Last one, steeper: 35 degrees or more. You feel heavier, so pull, and hold your height.",
        keys: "Left or right arrow, and down arrow",
        touch: "Right thumb aside and down",
        show: ["horizon", "altimeter"],
        done: (s) => Math.abs(s.bank) > 32 && Math.abs(s.bank) < 62,
        hold: 5,
        hints: [
          { when: (s) => s.climb < -500, text: "The nose drops. Pull more." },
          { when: (s) => Math.abs(s.bank) < 32, text: "A little steeper." },
          { when: (s) => Math.abs(s.bank) > 62, text: "Too steep. Take some out." },
        ],
        fly: (d, s) => {
          d.roll = 0.72;
          d.throttle = 0.8;
          rise(d, s, 0);
        },
      },
      {
        say: "Wings level. That is flying.",
        keys: "Let go",
        touch: "Let go",
        show: ["horizon"],
        done: (s) => Math.abs(s.bank) < 6,
        hold: 3,
        hints: [tilted],
        fly: (d, s) => {
          rise(d, s, 0);
        },
      },
    ],
  },
  {
    id: "kite-slow",
    aircraft: 0,
    name: "5. Slow, with flaps",
    about: "Landing means flying slowly. Learn how that feels high up, where there is room.",
    steps: [
      {
        say: "Take the power back to a third, hold your height, and let the speed fall below 85 knots.",
        keys: "Ctrl, and down arrow a little",
        touch: "Lever to 30 %, right thumb a little down",
        show: ["throttle", "airspeed"],
        from: { on: false, along: 1500, feet: 2000, knots: 95, throttle: 0.6 },
        done: (s) => s.knots < 85,
        hints: [
          { when: (s) => s.throttle > 0.45, text: "Less power." },
          { when: (s) => s.climb < -300, text: "Pull a little, hold the height." },
        ],
        fly: (d, s) => {
          d.throttle = 0.25;
          rise(d, s, 0);
        },
      },
      {
        say: "The needle is in the white arc: now flaps are allowed. Lower them half way.",
        keys: "Hold F, or drag the lever",
        touch: "Hold Flaps down",
        show: ["flaps", "airspeed"],
        done: (s) => s.flaps > 0.4,
        hints: [{ when: (s) => s.knots > 90, text: "Too fast for flaps. Slow down first." }],
        fly: (d, s) => {
          d.throttle = 0.4;
          d.flaps = 0.6;
          rise(d, s, -200);
        },
      },
      {
        say: "Hold 65 to 75 knots. This is how you will come in to land.",
        keys: "Shift and Ctrl in small steps",
        touch: "Lever in small steps",
        show: ["airspeed"],
        done: (s) => s.knots > 60 && s.knots < 78 && s.flaps > 0.35,
        hold: 6,
        hints: [
          slow,
          { when: (s) => s.knots > 78, text: "A little less power." },
          { when: (s) => s.flaps < 0.35, text: "Leave the flaps down." },
        ],
        fly: (d, s) => {
          rise(d, s, -300);
          speed(d, s, 70, 0.42);
        },
      },
      {
        say: "Away again, as after a landing that did not work: full power, then flaps up bit by bit.",
        keys: "Shift, then hold R",
        touch: "Lever up, then hold Flaps up",
        show: ["throttle", "flaps"],
        done: (s) => s.throttle > 0.9 && s.flaps < 0.08 && s.climb > 0,
        hints: [
          { when: (s) => s.throttle < 0.9, text: "Full power first." },
          { when: (s) => s.flaps > 0.08, text: "Flaps up, slowly." },
          { when: (s) => s.climb <= 0, text: "Now climb: pull a little." },
        ],
        fly: (d, s) => {
          d.throttle = 1;
          d.flaps = 0;
          rise(d, s, 500);
        },
      },
    ],
  },
  {
    id: "kite-landing",
    aircraft: 0,
    name: "6. Landing",
    about: "Down the frames, over the threshold, onto the wheels.",
    marked: true,
    steps: [
      {
        say: "The runway is ahead. Lower the flaps all the way, and aim at the first frame.",
        keys: "Hold F",
        touch: "Hold Flaps down",
        show: ["flaps"],
        way: "final",
        from: { on: false, along: -3700, feet: 700, knots: 78, flaps: 0.33, throttle: 0.45 },
        done: (s) => s.flaps > 0.85,
        hints: finalHints,
        fail: offFinal,
        fly: (d, s) => land(d, s),
      },
      down,
      settleOn,
      flare,
      stop,
    ],
  },
  {
    id: "kite-circuit",
    aircraft: 0,
    name: "7. Once around",
    about:
      "Everything together: start the engine, take off, fly one circuit and land where you began.",
    marked: true,
    steps: [
      key(ground(false)),
      unbrake,
      fullPower,
      roll,
      lift,
      {
        say: "Climb straight ahead with full power, then follow the frames around.",
        keys: "Arrows",
        touch: "Right thumb",
        show: ["airspeed", "altimeter"],
        way: "circuit",
        done: (s, _, f) => s.feet > 700 && s.off * f.side > 700,
        hints: [
          slow,
          steep,
          { when: (s) => s.feet < 700 && s.climb < 100 && !s.carried, text: "Keep climbing." },
          { when: (s) => s.along > 4200, text: "Turn now, along the frames." },
        ],
        fail: (s) =>
          s.along > 7000 || Math.abs(s.off) > 5000 ? "Too far from the field. Once more." : null,
        fly: (d, s, t) => {
          d.throttle = 1;
          along(d, s, t.way!);
          height(d, s, 950);
        },
      },
      {
        say: "Now along the runway, the other way. A thousand feet, 90 knots.",
        keys: "Ctrl to 60 %",
        touch: "Lever to 60 %",
        show: ["altimeter", "throttle"],
        way: "circuit",
        from: {
          on: false,
          along: 2300,
          off: 1500,
          feet: 950,
          turned: 180,
          knots: 90,
          throttle: 0.58,
        },
        done: (s) => s.along < AIM + 100 && Math.abs(turnOf(s.turned - 180)) < 60,
        hints: [
          { when: (s) => s.feet < 750, text: "Low. A little more power, and climb." },
          { when: (s) => s.feet > 1250, text: "High. Down to a thousand feet." },
          { when: (s) => s.knots > 110, text: "Fast. Less power." },
        ],
        fail: (s) =>
          Math.abs(s.off) > 5000 || s.along > 8000 ? "Too far from the field. Once more." : null,
        fly: (d, s, t) => {
          along(d, s, t.way!);
          speed(d, s, 90);
        },
      },
      {
        say: "You are beside the place where you will land. Power to a third, half the flaps, and down.",
        keys: "Ctrl, then hold F",
        touch: "Lever to 35 %, hold Flaps down",
        show: ["throttle", "flaps"],
        way: "circuit",
        done: (s) => s.flaps > 0.3 && s.throttle < 0.6,
        hints: [
          { when: (s) => s.throttle > 0.6, text: "Less power." },
          { when: (s) => s.knots > 95, text: "Slow down before the flaps." },
        ],
        fly: (d, s, t) => {
          along(d, s, t.way!);
          d.flaps = 0.5;
          speed(d, s, 78, 0.38);
        },
      },
      {
        say: "Follow the frames: a turn, a short leg, another turn, and the runway lies ahead.",
        keys: "Arrows, 70 knots",
        touch: "Right thumb, 70 knots",
        show: ["airspeed"],
        way: "circuit",
        done: (s) => Math.abs(s.off) < 150 && Math.abs(s.turned) < 25 && s.along < 0,
        hints: [
          slow,
          steep,
          { when: (s) => s.along < -3300, text: "Turn in, towards the runway." },
          { when: (s) => s.feet < 280, text: "Low. Add some power." },
        ],
        fail: (s) =>
          s.along < -7000 || Math.abs(s.off) > 5000 ? "Too far from the field. Once more." : null,
        fly: (d, s, t) => {
          along(d, s, t.way!);
          speed(d, s, 74, 0.4);
        },
      },
      {
        ...down,
        say: "Flaps all the way, 65 knots, and down through the frames.",
        keys: "Hold F, then Shift and Ctrl for power",
        touch: "Hold Flaps down, lever for power",
        show: ["flaps", "airspeed"],
        from: { on: false, along: -2300, feet: 500, knots: 72, flaps: 0.5, throttle: 0.4 },
      },
      settleOn,
      flare,
      stop,
    ],
  },
  {
    id: "kite-alone",
    aircraft: 0,
    name: "8. Alone",
    about:
      "The same circuit without frames, and without the helping hand: the controls move the rudders.",
    real: true,
    marked: true,
    steps: [
      {
        say: "Your aircraft. Start the engine, let go of the brake and take off when you are ready.",
        keys: "I, B, Shift",
        touch: "Key, brake, lever",
        from: ground(false),
        done: (s) => !s.carried && s.feet > 300,
        hints: [brakeOn, slow],
        fail: offRunway,
        fly: (d, s) => {
          d.engine = true;
          d.brake = false;
          d.throttle = 1;
          middle(d, s);
          if (s.knots > 57 || !s.carried) rise(d, s, 700);
        },
      },
      {
        say: (f) =>
          `Turn ${f.side < 0 ? "left" : "right"}, climb to a thousand feet and fly back beside the runway.`,
        done: (s, _, f) =>
          s.off * f.side > 600 && Math.abs(turnOf(s.turned - 180)) < 40 && s.along < 1500,
        way: "circuit",
        hints: [slow, steep],
        fail: (s) =>
          Math.hypot(s.along, s.off) > 9000 ? "Too far from the field. Once more." : null,
        fly: (d, s, t) => {
          along(d, s, t.way!);
          speed(d, s, 90, 0.7);
        },
      },
      {
        say: "Less power, flaps, two turns. Land on the runway you came from and stop.",
        done: (s, _, f) => s.carried && s.rolls < 1 && Math.abs(s.off) < 30 && s.along < f.long,
        way: "circuit",
        hold: 1.2,
        hints: [{ when: (s) => s.knots < 55 && !s.carried, text: "Slow! Nose down, more power." }],
        from: {
          on: false,
          along: 1500,
          off: 1500,
          feet: 1000,
          turned: 180,
          knots: 90,
          throttle: 0.6,
        },
        fail: (s) =>
          Math.hypot(s.along, s.off) > 9000 ? "Too far from the field. Once more." : null,
        fly: (d, s, t) => {
          if (Math.abs(s.off) < 200 && Math.abs(s.turned) < 40 && s.along > -2300)
            return land(d, s);
          along(d, s, t.way!);
          if (s.along < AIM) d.flaps = 0.5;
          speed(d, s, s.along < AIM ? 74 : 88, s.along < AIM ? 0.4 : 0.6);
        },
      },
    ],
  },
  {
    id: "heron-takeoff",
    aircraft: 1,
    name: "1. Off the water",
    about: "A seaplane has no runway and no brakes. Plough, climb onto the step, fly.",
    steps: [
      key(ground(false, false)),
      {
        say: "She starts to swim at once: floats have no brakes. All levers forward, full power.",
        keys: "Hold Shift, or push the lever",
        touch: "Lever at the left edge up",
        show: ["throttle"],
        done: (s) => s.throttle > 0.95,
        fly: (d, s) => {
          d.throttle = 1;
          turn(d, s, -s.turned);
        },
      },
      {
        say: "She ploughs, then rises and skims: that is the step. Straight on until 50 knots.",
        keys: "Q and E keep her straight",
        touch: "Left thumb sideways keeps her straight",
        show: ["airspeed"],
        done: (s) => s.knots > 50,
        hints: [{ when: (s) => s.throttle < 0.95, text: "Full power." }],
        fly: (d, s) => {
          d.throttle = 1;
          turn(d, s, -s.turned);
        },
      },
      {
        say: "Pull, gently. The water lets go.",
        keys: "Down arrow or S",
        touch: "Right thumb down",
        show: ["yoke"],
        done: (s) => !s.carried && s.feet > 40,
        hints: [{ when: (s) => s.pitch > 16, text: "Not so steep." }],
        fly: (d, s) => {
          d.throttle = 1;
          rise(d, s, 600);
          d.pitch = Math.max(d.pitch, 0.5);
        },
      },
      {
        say: "Climb to 400 feet, about 70 knots.",
        keys: "Down arrow a little",
        touch: "Right thumb a little down",
        show: ["altimeter", "airspeed"],
        done: (s) => s.feet > 400,
        hints: [slow, tilted, { when: (s) => s.climb < 100, text: "Pull a little more." }],
        fly: (d, s) => {
          d.throttle = 1;
          rise(d, s, 600);
        },
      },
      {
        say: "Level off with two thirds of the power.",
        keys: "Let go, Ctrl",
        touch: "Let go, lever to 65 %",
        show: ["vsi", "throttle"],
        done: (s) => Math.abs(s.climb) < 250 && s.throttle < 0.85,
        hold: 4,
        hints: [{ when: (s) => s.throttle >= 0.85, text: "Less power." }],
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
    name: "2. Onto the water",
    about: "Water hides how high you are. Come in flat and slow, and let her find it.",
    marked: true,
    steps: [
      {
        say: "Flaps all the way down, and follow the frames towards the water.",
        keys: "Hold F, or drag the lever overhead",
        touch: "Hold Flaps down",
        show: ["flaps"],
        way: "final",
        from: { on: false, along: -2600, feet: 520, knots: 76, flaps: 0.33, throttle: 0.5 },
        done: (s) => s.flaps > 0.85,
        hints: finalHints.slice(0, 4),
        fly: (d, s) => land(d, s),
      },
      {
        ...down,
        say: "65 knots. Throttle for the height, wheel for the aim.",
        done: (s) => s.up < 90,
        hints: finalHints.slice(0, 4),
        fail: (s) => (s.along > 1800 && s.up > 90 ? "Too far out. We try it again." : null),
      },
      {
        say: "Nearly down. Close the throttle, nose a little up, and wait for the water.",
        keys: "Hold Ctrl, down arrow a little",
        touch: "Lever down, right thumb a little down",
        show: ["throttle", "yoke"],
        done: (s) => s.carried,
        hold: 0.5,
        hints: [
          { when: (s) => s.up < 20 && s.pitch < -1, text: "Nose up, or the floats dig in." },
          { when: (s) => s.throttle > 0.4 && s.up < 40, text: "Close the throttle." },
        ],
        fly: (d, s) => land(d, s),
      },
      {
        say: "Splash. Throttle closed: the water stops you.",
        keys: "Hands off",
        touch: "Hands off",
        show: ["airspeed"],
        done: (s) => s.carried && s.rolls < 8,
        hold: 1,
        hints: [{ when: (s) => s.throttle > 0.1, text: "Close the throttle." }],
        fly: (d, s) => land(d, s),
      },
    ],
  },
  {
    id: "wasp-hover",
    aircraft: 2,
    name: "1. Hover",
    about: "Start the rotor, lift off a few metres, stand in the air and turn on the spot.",
    steps: [
      key(ground(false, false)),
      {
        say: "Raise the lever at your left. It makes the blades bite, and up you go.",
        keys: "Hold Shift, or drag the lever",
        touch: "Lever at the left edge up",
        show: ["collective"],
        done: (s) => !s.carried && s.feet > 12,
        fly: (d) => {
          d.throttle = 0.8;
        },
      },
      {
        say: "Let go. She stands in the air, 15 to 60 feet up. Hold her there.",
        keys: "Shift and Ctrl: up and down",
        touch: "Lever: up and down",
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
        keys: "Q or E",
        touch: "Left thumb sideways",
        show: ["pedals"],
        done: (s, t) => Math.abs(turnOf(s.heading - t.heading)) > 80,
        fly: (d, s) => {
          hover(d, s, 30);
          d.rudder = 0.6;
        },
      },
      {
        say: "Now down again, slowly, until the skids stand.",
        keys: "Hold Ctrl",
        touch: "Lever down",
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
    name: "2. Forward and stop",
    about: "Tilt the rotor and she runs. Tilt it back and she stops.",
    steps: [
      {
        say: "Lift off to about 100 feet.",
        keys: "Hold Shift, then let go",
        touch: "Lever up, then let go",
        show: ["collective"],
        from: ground(true, false),
        done: (s) => s.feet > 80,
        fly: (d) => {
          d.throttle = 0.9;
        },
      },
      {
        say: "Push the stick forward. The nose drops, and you gather speed: 50 knots.",
        keys: "Up arrow or W",
        touch: "Right thumb up",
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
        say: "Turn right while you fly: bank with the stick, as in an aeroplane.",
        keys: "Up and right arrow",
        touch: "Right thumb up and to the right",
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
        say: "Now stop: let go, or pull a little, until she stands in the air.",
        keys: "Let go, or down arrow",
        touch: "Let go, or right thumb down",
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
    name: "3. Landing on a spot",
    about: "Slower and lower at the same time, then straight down.",
    marked: true,
    steps: [
      {
        say: "Follow the frames down to the lawn. The nearer, the slower.",
        keys: "Up arrow: forward. Ctrl: down",
        touch: "Right thumb forward, lever down",
        show: ["cyclic", "collective"],
        way: "spot",
        from: { on: false, along: -1000, feet: 310, knots: 45, throttle: 0.5 },
        done: (s) => Math.hypot(s.along, s.off) < 40 && s.feet < 130,
        hints: [
          { when: (s) => s.along > -250 && s.rolls > 40, text: "Too fast. Pull back a little." },
          { when: (s) => s.climb < -900, text: "You sink fast. Raise the lever." },
        ],
        fail: (s) => (s.along > 400 ? "Past the lawn. We try it again." : null),
        fly: (d, s) => {
          const far = go(d, s, [0, 0]);
          hover(d, s, 25 + far * 0.32);
        },
      },
      {
        say: "Stand still over the grass.",
        keys: "Let go, small touches of the arrows",
        touch: "Let go, small moves of the right thumb",
        show: ["cyclic"],
        done: (s) => s.rolls < 5 && Math.hypot(s.along, s.off) < 60,
        hold: 2,
        hints: [{ when: (s) => s.rolls >= 5, text: "Still moving. Stick against it." }],
        fail: (s) => (Math.hypot(s.along, s.off) > 400 ? "Past the lawn. We try it again." : null),
        fly: (d, s) => {
          go(d, s, [0, 0]);
          hover(d, s, 30);
        },
      },
      {
        say: "Lower the lever, gently. The air under you makes a cushion for the last metre.",
        keys: "Hold Ctrl",
        touch: "Lever down",
        show: ["collective"],
        done: (s) => s.carried && s.rolls < 1,
        hold: 1.5,
        hints: [{ when: (s) => s.climb < -500, text: "Slower. Raise the lever a little." }],
        fail: (s) => (Math.hypot(s.along, s.off) > 400 ? "Past the lawn. We try it again." : null),
        fly: (d, s) => {
          if (!s.carried) go(d, s, [0, 0]);
          d.throttle = 0.25;
        },
      },
    ],
  },
];

export const lessonsFor = (aircraft: number): Lesson[] =>
  LESSONS.filter((l) => l.aircraft === aircraft);

/** What the instructor says about a landing: shares for gentle, place, speed, straightness. */
export function verdict(marks: ArrayLike<number>, aircraft: number): string {
  const mean = (marks[0]! + marks[1]! + marks[2]! + marks[3]!) / 4;
  const first =
    mean > 0.88 ? "A landing to frame." : mean > 0.65 ? "A good landing." : "Down in one piece.";
  const least = [0, 1, 2, 3].reduce((a, b) => (marks[b]! < marks[a]! ? b : a));
  if (mean > 0.88 || marks[least]! > 0.85) return first;
  const more = [
    "Next time let her sink more slowly at the end, it was firm.",
    aircraft === 0
      ? "Next time aim closer to the start of the runway and its middle."
      : "Next time come down closer to the middle.",
    aircraft === 2
      ? "Next time stand quite still before you touch."
      : "Next time watch the speed at the end: 60 to 65 knots.",
    "Next time point her straight ahead before she touches.",
  ][least]!;
  return `${first} ${more}`;
}
