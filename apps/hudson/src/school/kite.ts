/** The Kite's lessons, from the first three minutes to the licence. */
import { along, glideIn, height, land, middle, nose, rise, speed, to, turn } from "./demo";
import type { Field, Mark } from "./fields";
import type { Lesson, Step } from "./lesson";
import {
  both,
  brakeOn,
  climbs,
  compass,
  down,
  finalHints,
  flare,
  fullPower,
  ground,
  key,
  LEVEL,
  lift,
  near,
  offFinal,
  offRunway,
  onFinal,
  path,
  read,
  roll,
  settleOn,
  sideOf,
  sinks,
  slow,
  steep,
  stop,
  tilted,
  TOUCH,
  unbrake,
  wiggle,
} from "./parts";
import { FEET, type Seen, turnOf } from "./seen";
import { AIM } from "./ways";

const lost = (s: Seen): string | null =>
  s.along > 7000 || s.along < -7000 || Math.abs(s.off) > 5000
    ? "Too far from the field. Once more."
    : null;

// ---- the first flight ----

const FIRST: Lesson = {
  id: "kite-first",
  aircraft: 0,
  name: "Your first flight",
  about: "You are in the air at once. One control at a time, and we land her together.",
  minutes: 3,
  marked: true,
  can: ["nose", "wings"],
  steps: [
    {
      say: "Hello! She flies already, and I hold the rest. Lean the wings to the left.",
      how: "{left}, gently",
      show: ["yoke"],
      from: { on: false, along: -7500, feet: 1300, knots: 95, throttle: 0.62 },
      helps: ["pedals", "power", "nose"],
      done: (s) => s.bank < -10,
      hold: 1.2,
      good: "That was you!",
      hints: [
        steep,
        {
          when: (s, t) => t.time > 6 && s.bank > -3,
          text: "Hold it a little longer: she is no hurry.",
        },
      ],
      fly: (d) => {
        d.roll = -0.5;
        d.throttle = 0.62;
      },
    },
    {
      say: "Now to the right. Where the wings lean, there she goes.",
      how: "{right}",
      show: ["yoke"],
      helps: ["pedals", "power", "nose"],
      done: (s) => s.bank > 10,
      hold: 1.2,
      good: "And back.",
      hints: [steep],
      fly: (d) => {
        d.roll = 0.5;
        d.throttle = 0.62;
      },
    },
    {
      say: "And now: nothing at all. She likes to fly level.",
      how: "{letgo}",
      helps: ["pedals", "power", "nose"],
      done: (s) => Math.abs(s.bank) < 5 && Math.abs(s.roll) < 0.1,
      hold: 1.5,
      good: "See? She helps you.",
      fly: (d) => {
        d.throttle = 0.62;
      },
    },
    {
      say: "Push a little. The nose sinks, the roofs come closer.",
      how: "{push}",
      show: ["yoke"],
      helps: ["pedals", "power", "wings"],
      done: (s) => s.climb < -250,
      hold: 1,
      good: "Down she goes.",
      fly: (d) => {
        d.pitch = -0.4;
        d.throttle = 0.62;
      },
    },
    {
      say: "Pull, and she climbs. That is all: left, right, down, up.",
      how: "{pull}",
      show: ["yoke"],
      helps: ["pedals", "power", "wings"],
      done: (s) => s.climb > 150,
      hold: 1.2,
      good: "You can fly.",
      fly: (d) => {
        d.pitch = 0.5;
        d.throttle = 0.68;
      },
    },
    {
      say: "Try it all at once: through the three frames. Close enough counts.",
      how: "{steer}, in small touches",
      helps: ["pedals", "power"],
      aids: ["frames", "marker"],
      way: (_, s) => {
        const turned = (s.turned * Math.PI) / 180;
        const [c, n] = [Math.cos(turned), Math.sin(turned)];
        const up = Math.max(250, s.feet / FEET);
        const at = (far: number, aside: number, higher: number) =>
          [s.along + c * far - n * aside, s.off + n * far + c * aside, up + higher] as const;
        return [at(170, 0, 0), at(500, 0, 0), at(830, 40, 8), at(1160, 90, 0)];
      },
      done: (_, t) => (t.way?.next ?? 0) >= 3,
      good: "Through!",
      hints: [steep],
      patience: 60,
      fly: (d, s, t) => {
        along(d, s, t.way!);
        speed(d, s, 95);
      },
    },
    {
      say: "The lever is the engine. Take some power off, and hear how calm she gets.",
      how: "{less}",
      show: ["throttle"],
      helps: ["pedals", "nose", "wings"],
      can: ["power"],
      done: (s) => s.throttle < 0.5,
      good: "Quiet. Time to land.",
      hints: [
        {
          when: (s, t) => t.time > 5 && s.throttle >= 0.5,
          text: "Further back with the lever, to a half.",
        },
      ],
      fly: (d) => {
        d.throttle = 0.4;
      },
    },
    {
      say: "The runway! I bring her down. You keep the little ring on its near end.",
      how: "{bank}, tiny touches",
      jump: true,
      from: onFinal(2100, { off: 60 }),
      way: "final",
      aids: ["marker"],
      helps: ["pedals", "power", "nose"],
      can: ["wings"],
      done: (s) => s.along > -650,
      good: "Lovely. Stay with it.",
      hints: finalHints.slice(4),
      fail: offFinal,
      fly: (d, s) => land(d, s),
    },
    {
      say: "Nearly there. I close the throttle; you pull a little when the ground comes up.",
      how: "{pull}, a little",
      helps: ["pedals", "power", "wings"],
      aids: ["marker"],
      can: ["nose"],
      done: (s) => s.carried,
      hold: 0.4,
      good: "You have landed!",
      hints: [
        { when: (s) => s.up > 60 && path(s) > 60, text: "Let her sink still. Hands off the yoke." },
        { when: (s) => s.up > 60 && path(s) < -40, text: "A little early. Pull just a little." },
      ],
      fail: offFinal,
      fly: (d, s) => land(d, s),
    },
    {
      say: "Now stop her. Then breathe out.",
      how: "{brakes}",
      show: ["pedals"],
      helps: ["pedals", "power"],
      done: (s) => s.carried && s.rolls < 1,
      hold: 1.2,
      fail: offFinal,
      fly: (d, s) => land(d, s),
    },
  ],
};

// ---- on the ground ----

const COCKPIT: Lesson = {
  id: "kite-cockpit",
  aircraft: 0,
  name: "Your cockpit",
  about: "Three dials, five things to move. You stay on the ground.",
  minutes: 2,
  steps: [
    {
      ...read(
        "Six dials, but three are enough today. This is the airspeed: wind on the wing.",
        "airspeed",
      ),
      from: ground(false),
    },
    read("The horizon. The small wings are yours, the line is the world outside.", "horizon"),
    read("The altimeter reads like a clock. The long hand counts hundreds of feet.", "altimeter"),
    {
      say: "Now the hands. Turn the yoke left and right, and watch the wing tips outside.",
      how: "{left}, then {right}",
      show: ["yoke"],
      done: (s, t) => both(t, s.roll),
      fly: (d, _, t) => {
        d.roll = wiggle(t);
      },
    },
    {
      say: "Pull it, then push it. Pulling lifts the nose.",
      how: "{pull}, then {push}",
      show: ["yoke"],
      done: (s, t) => both(t, s.pull),
      fly: (d, _, t) => {
        d.pitch = wiggle(t);
      },
    },
    {
      say: "The feet: one pedal, then the other. On the ground they steer.",
      how: "{pedals}",
      show: ["pedals"],
      done: (s, t) => both(t, s.rudder),
      fly: (d, _, t) => {
        d.rudder = wiggle(t);
      },
    },
    {
      say: "Flaps make the wing bigger, for flying slowly. Lower them half way.",
      how: "{flaps}",
      show: ["flaps"],
      done: (s) => s.flaps > 0.4,
      fly: (d) => {
        d.flaps = 0.6;
      },
    },
    {
      say: "And all the way up again.",
      how: "{clean}",
      show: ["flaps"],
      done: (s) => s.flaps < 0.08,
      fly: (d) => {
        d.flaps = 0;
      },
    },
    {
      ...key(),
      say: "The parking brake holds you. So turn the key, and mind the hat of whoever stands behind.",
      show: ["key", "brake"],
      hints: [{ when: (s) => !s.brake, text: "The brake is off. {parking}, or she rolls away." }],
    },
    {
      say: "Listen. A little throttle, and she sings higher.",
      how: "{more}",
      show: ["throttle", "rpm"],
      done: (s) => s.throttle > 0.25,
      fly: (d) => {
        d.throttle = 0.35;
      },
    },
    {
      say: "Back to idle. That is the whole cockpit. Next time we take her out.",
      how: "{less}",
      show: ["throttle"],
      done: (s) => s.throttle < 0.08,
      hold: 1,
      fly: (d) => {
        d.throttle = 0;
      },
    },
  ],
};

const climbOut: Step = {
  say: "Climb straight ahead at full power, about 75 knots.",
  how: "{pull} a little; too slow: {letgo}",
  show: ["airspeed", "altimeter"],
  can: ["wings", "nose"],
  done: (s) => s.feet > 1000,
  good: "A thousand feet.",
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
};

const TAKEOFF: Lesson = {
  id: "kite-takeoff",
  aircraft: 0,
  name: "Take-off",
  about: "Down the runway and up. First with my feet on the pedals, then with yours.",
  minutes: 3,
  can: ["pedals", "nose", "wings"],
  steps: [
    { ...unbrake, from: ground(true) },
    { ...fullPower, helps: ["pedals"] },
    {
      ...roll,
      say: "I steer. You watch the airspeed: at 55 knots she is ready.",
      how: "Nothing yet",
      helps: ["pedals"],
    },
    { ...lift, helps: ["pedals", "wings"] },
    {
      ...fullPower,
      say: "Again from the start, and now the pedals are yours, too. Full throttle.",
      how: "{more} for power, {pedals} to steer",
      jump: true,
      from: ground(true, false),
    },
    roll,
    lift,
    climbOut,
    {
      say: "High enough. Nose down to the horizon, and power back to two thirds.",
      how: "{letgo}, then {less}",
      show: ["horizon", "throttle"],
      can: ["nose", "power"],
      done: (s) => Math.abs(s.climb) < 250 && s.throttle > 0.45 && s.throttle < 0.8,
      hold: 4,
      hints: [
        { when: (s) => s.throttle >= 0.8, text: "Less power." },
        { when: (s) => s.throttle <= 0.45, text: "A little more power: two thirds." },
        climbs,
      ],
      fly: (d, s) => {
        d.throttle = 0.65;
        rise(d, s, 0);
        middle(d, s);
      },
    },
  ],
};

// ---- in the air ----

const LEVELS: Lesson = {
  id: "kite-level",
  aircraft: 0,
  name: "Up, down and level",
  about: "Power makes her climb, the nose sets the speed. Hold a height, leave it, find it again.",
  minutes: 3,
  can: ["wings", "power", "nose"],
  steps: [
    {
      say: "I hold the wings. You hold the height: this dial in the middle.",
      how: "{pull} or {push}, in small touches",
      show: ["vsi"],
      from: LEVEL,
      helps: ["wings", "pedals"],
      done: (s) => Math.abs(s.climb) < 200,
      hold: 5,
      hints: [sinks, climbs],
      fly: (d, s) => {
        rise(d, s, 0);
        turn(d, s, 0);
        d.throttle = 0.65;
      },
    },
    {
      say: "The wings are yours, too. Look outside: the horizon tells you first.",
      how: "{steer}, in small touches",
      show: ["horizon", "vsi"],
      done: (s) => Math.abs(s.climb) < 200 && Math.abs(s.bank) < 8,
      hold: 6,
      hints: [tilted, sinks, climbs],
      fly: (d, s) => {
        rise(d, s, 0);
        turn(d, s, 0);
        d.throttle = 0.65;
      },
    },
    {
      say: "Climb 400 feet. First full power, then lift the nose.",
      how: "{more}, then {pull}",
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
      say: "Level again. The other way round: nose first, then power to two thirds.",
      how: "{push}, then {less}",
      show: ["vsi", "throttle"],
      done: (s) => Math.abs(s.climb) < 200 && s.throttle < 0.8,
      hold: 4,
      hints: [{ when: (s) => s.throttle >= 0.8, text: "Less power." }, climbs, sinks],
      fly: (d, s) => {
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
    {
      say: "Down 500 feet: a third of the power, and she sinks by herself. Stay below 110 knots.",
      how: "{less}, then {push} a little",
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
      how: "{pull}, then {more}",
      show: ["vsi", "throttle"],
      done: (s) => Math.abs(s.climb) < 200 && s.throttle > 0.5 && Math.abs(s.bank) < 10,
      hold: 5,
      hints: [
        { when: (s) => s.throttle <= 0.5, text: "More power, or she slows down." },
        sinks,
        climbs,
      ],
      fly: (d, s) => {
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
  ],
};

const TURNS: Lesson = {
  id: "kite-turns",
  aircraft: 0,
  name: "Turns",
  about: "Bank, hold, roll out onto a heading. Then a steep one, for the joy of it.",
  minutes: 3,
  can: ["nose", "power", "wings"],
  steps: [
    {
      say: "I keep the height. Bank left until the horizon shows 20 degrees, and stay there.",
      how: "{left}, in small touches",
      show: ["horizon"],
      from: LEVEL,
      helps: ["nose", "power"],
      done: (s) => s.bank < -12 && s.bank > -40,
      hold: 3,
      hints: [steep, { when: (s) => s.bank > 5, text: "The other left." }],
      fly: (d, s) => {
        d.roll = -0.4;
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
    {
      say: (f) =>
        `This dial is a compass. Level the wings when ${compass(f, -90)} stands at its top.`,
      how: "{left}, then {right} to roll out",
      show: ["heading"],
      helps: ["nose", "power"],
      done: (s) => near(turnOf(s.turned + 90), 0, 14) && Math.abs(s.bank) < 8,
      hold: 2,
      hints: [
        steep,
        {
          when: (s) => near(turnOf(s.turned + 90), 0, 14) && Math.abs(s.bank) >= 8,
          text: "Now! Level the wings.",
        },
        {
          when: (s) => turnOf(s.turned + 90) < -14 && turnOf(s.turned + 90) > -120,
          text: "Past it. Come back with a gentle turn right.",
        },
      ],
      fly: (d, s) => {
        turn(d, s, turnOf(-90 - s.turned));
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
    {
      say: (f) => `The height is yours now. Turn right, all the way round to ${compass(f, 90)}.`,
      how: "{right}, and {pull} a little",
      show: ["heading", "horizon"],
      done: (s) => near(turnOf(s.turned - 90), 0, 14) && Math.abs(s.bank) < 8,
      hold: 2,
      hints: [
        steep,
        {
          when: (s) => near(turnOf(s.turned - 90), 0, 14) && Math.abs(s.bank) >= 8,
          text: "Now! Level the wings.",
        },
        { when: (s) => s.climb < -400, text: "The nose sinks in a turn. Pull a little." },
      ],
      patience: 75,
      fly: (d, s) => {
        // The long way round, over the field's direction.
        turn(
          d,
          s,
          s.turned > 90 ? turnOf(90 - s.turned) : Math.min(60, (90 - s.turned + 360) % 360),
        );
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
    {
      say: "And a steep one: 35 degrees or more. You feel heavy, so pull, and hold your height.",
      how: "{bank}, and {pull}",
      show: ["horizon", "altimeter"],
      done: (s) => Math.abs(s.bank) > 32 && Math.abs(s.bank) < 62,
      hold: 5,
      good: "Hold on to your sandwich.",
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
      how: "{letgo}",
      show: ["horizon"],
      done: (s) => Math.abs(s.bank) < 6,
      hold: 3,
      hints: [tilted],
      fly: (d, s) => {
        d.throttle = 0.65;
        rise(d, s, 0);
      },
    },
  ],
};

const SLOW: Lesson = {
  id: "kite-slow",
  aircraft: 0,
  name: "Slow, with flaps",
  about: "Landing means flying slowly. Learn how that feels high up, where there is room.",
  minutes: 3,
  can: ["nose", "power", "wings"],
  steps: [
    {
      say: "Power back to a third. Hold your height, and wait until the speed is below 85.",
      how: "{less}, then {pull} a little",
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
      how: "{flaps}",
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
      say: "Hold 65 to 75 knots with the throttle. I hold the nose for you.",
      how: "{power}, in small steps",
      show: ["airspeed"],
      helps: ["nose", "wings"],
      done: (s) => s.knots > 60 && s.knots < 78 && s.flaps > 0.35,
      hold: 5,
      hints: [
        { when: (s) => s.knots < 60, text: "Slow. A little more power." },
        { when: (s) => s.knots > 78, text: "A little less power." },
        { when: (s) => s.flaps < 0.35, text: "Leave the flaps down." },
      ],
      fly: (d, s) => {
        rise(d, s, -300);
        speed(d, s, 70, 0.42);
      },
    },
    {
      say: "Now both, nose and throttle. This is exactly how you come in to land.",
      how: "{power}, and {steer} a little",
      show: ["airspeed", "vsi"],
      done: (s) => s.knots > 60 && s.knots < 78 && s.climb < -50 && s.climb > -900,
      hold: 7,
      hints: [
        slow,
        { when: (s) => s.knots > 78, text: "Fast. Less power, or the nose up a little." },
        { when: (s) => s.climb >= -50, text: "Let her sink a little, as if there were a runway." },
        tilted,
      ],
      fly: (d, s) => {
        rise(d, s, -400);
        speed(d, s, 70, 0.4);
      },
    },
    {
      say: "Away again: full power first, then flaps up bit by bit.",
      how: "{more}, then {clean}",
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
};

// ---- down again ----

const LANDING: Lesson = {
  id: "kite-landing",
  aircraft: 0,
  name: "Landing",
  about: "Three times down: first you only aim, then the throttle is yours, then the frames go.",
  minutes: 5,
  marked: true,
  can: ["power", "nose", "wings"],
  steps: [
    {
      ...down,
      say: "I have the power. The ring with wings shows where you really go: put it on the runway.",
      how: "{steer}, tiny touches",
      show: [],
      from: onFinal(2300),
      helps: ["power", "pedals"],
      aids: ["marker"],
      done: (s) => s.along > -1000,
      good: "That is aiming.",
    },
    {
      ...down,
      say: "See the spot that stays still in the window? There you would arrive. Keep it on the runway.",
      how: "{steer}, tiny touches",
      show: [],
      helps: ["power", "pedals"],
      aids: ["marker", "aim"],
    },
    {
      ...flare,
      say: "Look far ahead. Pull a little, and let her sink onto the wheels.",
      helps: ["power", "pedals"],
    },
    {
      ...down,
      say: "Again. Four lamps left of the runway: two white, two red is right. Throttle is yours.",
      how: "All white, too high: {less}. All red, too low: {more}",
      show: ["throttle"],
      jump: true,
      from: onFinal(2800),
      helps: ["pedals"],
      aids: ["marker", "lamps", "frames"],
      done: (s) => s.along > -1100,
      good: "The lamps never lie.",
    },
    { ...down, helps: ["pedals"], say: "Yoke for the aim, throttle for the height. 65 knots." },
    { ...settleOn, helps: ["pedals"] },
    { ...flare, helps: ["pedals"] },
    {
      ...down,
      say: "Once more, all yours, and no frames. Lamps, ring, 65 knots.",
      jump: true,
      from: onFinal(2600, { off: 80 }),
      aids: ["marker", "lamps"],
    },
    ...TOUCH,
  ],
};

const FAR = {
  on: false,
  along: 2300,
  off: 1500,
  feet: 950,
  turned: 180,
  knots: 90,
  throttle: 0.58,
} as const;
const CIRCUIT: Lesson = {
  id: "kite-circuit",
  aircraft: 0,
  name: "Once around",
  about: "Everything together: start the engine, take off, once around and land where you began.",
  minutes: 6,
  marked: true,
  can: ["power", "nose", "wings", "pedals"],
  steps: [
    key(ground(false)),
    unbrake,
    { ...fullPower, say: "Full throttle, and keep to the middle." },
    roll,
    lift,
    {
      say: "Climb straight ahead at full power, then follow the frames around.",
      how: "{steer}",
      show: ["airspeed", "altimeter"],
      way: "circuit",
      aids: ["frames", "marker"],
      patience: 120,
      done: (s, _, f) => s.feet > 700 && s.off * f.side > 700,
      hints: [
        slow,
        steep,
        { when: (s) => s.feet < 700 && s.climb < 100 && !s.carried, text: "Keep climbing." },
        { when: (s) => s.along > 4200, text: "Turn now, along the frames." },
      ],
      fail: lost,
      fly: (d, s, t) => {
        d.throttle = 1;
        along(d, s, t.way!);
        height(d, s, 950);
      },
    },
    {
      say: "Now back beside the runway. A thousand feet, 90 knots. Time to look down.",
      how: "{less}, to 60 %",
      show: ["altimeter", "throttle"],
      way: "circuit",
      aids: ["frames", "marker"],
      from: FAR,
      patience: 90,
      done: (s) => s.along < AIM + 100 && Math.abs(turnOf(s.turned - 180)) < 60,
      hints: [
        { when: (s) => s.feet < 750, text: "Low. A little more power, and climb." },
        { when: (s) => s.feet > 1250, text: "High. Down to a thousand feet." },
        { when: (s) => s.knots > 110, text: "Fast. Less power." },
      ],
      fail: lost,
      fly: (d, s, t) => {
        along(d, s, t.way!);
        speed(d, s, 90);
      },
    },
    {
      say: "Beside you: the place where you will land. Power to a third, half the flaps, and down.",
      how: "{less}, then {flaps}",
      show: ["throttle", "flaps"],
      way: "circuit",
      aids: ["frames", "marker"],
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
      how: "{steer}, 70 knots",
      show: ["airspeed"],
      way: "circuit",
      aids: ["frames", "marker"],
      patience: 100,
      done: (s) => Math.abs(s.off) < 150 && Math.abs(s.turned) < 25 && s.along < 0,
      hints: [
        slow,
        steep,
        { when: (s) => s.along < -3300, text: "Turn in, towards the runway." },
        { when: (s) => s.feet < 280, text: "Low. Add some power." },
      ],
      fail: lost,
      fly: (d, s, t) => {
        along(d, s, t.way!);
        speed(d, s, 74, 0.4);
      },
    },
    {
      ...down,
      say: "Flaps all the way, 65 knots. Two white lamps, two red.",
      how: "{flaps}, then {power}",
      show: ["flaps", "airspeed"],
      from: { on: false, along: -2300, feet: 500, knots: 72, flaps: 0.5, throttle: 0.4 },
    },
    ...TOUCH,
  ],
};

// ---- when things go differently ----

const away: Step = {
  say: "Full power, all of it. Nose up to the horizon, no higher.",
  how: "{more}, then {pull}",
  show: ["throttle"],
  can: ["power", "nose", "wings"],
  done: (s) => s.throttle > 0.9 && s.climb > 100,
  good: "Never a shame. Always a skill.",
  hints: [
    { when: (s) => s.throttle < 0.9, text: "All the power." },
    slow,
    { when: (s) => s.climb < 100, text: "And up: pull a little." },
  ],
  fly: (d, s) => {
    d.throttle = 1;
    rise(d, s, 450);
    middle(d, s);
  },
};
const cleanUp: Step = {
  say: "She climbs. Now the flaps up, a bit at a time, or she sags.",
  how: "{clean}, in short holds",
  show: ["flaps", "airspeed"],
  can: ["nose", "wings"],
  done: (s) => s.flaps < 0.08 && s.feet > 350,
  hints: [
    { when: (s) => s.knots < 55, text: "Slow. Lower the nose a little." },
    { when: (s) => s.climb < 0, text: "You sink. Pull a little, then the flaps." },
    { when: (s) => s.flaps > 0.08, text: "Flaps up, bit by bit." },
  ],
  fly: (d, s) => {
    d.throttle = 1;
    if (s.knots > 56) d.flaps = Math.max(0, s.flaps - 0.1);
    rise(d, s, 500);
    middle(d, s);
  },
};
const AROUND: Lesson = {
  id: "kite-around",
  aircraft: 0,
  name: "Not this time",
  about: "The best landing is sometimes none. Break it off, climb away, come back.",
  minutes: 4,
  marked: true,
  can: ["power", "nose", "wings"],
  steps: [
    {
      ...down,
      say: "A quite normal landing. Lamps, ring, 65 knots.",
      from: onFinal(1900),
      aids: ["marker", "lamps"],
      done: (s) => s.along > -900 || s.up < 180,
      good: "Wait.",
    },
    { ...away, say: "A fox sits on the runway! Go around: full power, nose to the horizon." },
    cleanUp,
    {
      say: "Now you decide. Look at the lamps: can this become a landing, or do you go around?",
      how: "If not: {more}, and climb",
      jump: true,
      from: { on: false, along: -500, feet: 480, knots: 88, flaps: 1, throttle: 0.4 },
      aids: ["marker", "lamps"],
      // Down on the runway from there is not wrong, only far down it.
      done: (s) => (s.throttle > 0.9 && s.climb > 100) || (s.carried && s.along > 0),
      good: "Four white lamps, no regrets.",
      hints: [
        { when: (s) => s.along > -250, text: "All white, and fast. I would go around." },
        slow,
      ],
      fail: (s, _, f) =>
        s.along > f.long - 200 && s.throttle < 0.9
          ? "Half the runway gone. That was a go-around."
          : null,
      fly: (d, s) => {
        d.throttle = 1;
        rise(d, s, 450);
        middle(d, s);
      },
    },
    {
      ...down,
      say: "And here we are again, all in order. The fox has gone home, too.",
      jump: true,
      from: onFinal(1900),
      aids: ["marker", "lamps"],
    },
    ...TOUCH,
  ],
};

const HIGH_UP = { on: false, along: 1500, feet: 3500, knots: 85, throttle: 0.5 } as const;
const recover = (say: string, more: Partial<Step> = {}): Step => ({
  say,
  how: "{letgo}, {push} a little, then {more}",
  show: ["yoke", "throttle"],
  raw: true,
  aids: ["wing"],
  done: (s) => s.stall < 0.6 && s.knots > 62 && s.throttle > 0.85 && s.climb > -100,
  hold: 1.5,
  good: "Caught her.",
  hints: [
    { when: (s) => s.stall > 0.75, text: "Nose down first. The wing needs air." },
    { when: (s) => s.throttle < 0.85, text: "Now all the power." },
    { when: (s) => s.knots > 85 && s.climb < -400, text: "Enough speed. Pull out, softly." },
    { when: (s) => Math.abs(s.bank) > 20, text: "Bring the wings level, gently." },
  ],
  fail: (s) => (s.feet < 900 ? "That took a lot of height. We begin again, high up." : null),
  fly: (d, s, t) => {
    d.throttle = 1;
    d.flaps = 0;
    nose(d, s, s.stall > 0.6 || (s.knots < 60 && t.time < 6) ? -5 : s.knots > 75 ? 8 : 4);
  },
  ...more,
});
const STALL: Lesson = {
  id: "kite-stall",
  aircraft: 0,
  name: "The wing lets go",
  about: "Slow flight, the stall and the way out. High up it is a lesson and not an adventure.",
  minutes: 4,
  real: true,
  can: ["wings", "nose", "power"],
  steps: [
    {
      say: "Now the yoke moves the rudders itself. Get the feel: hold her level for a while.",
      how: "{steer}, in very small touches",
      show: ["horizon"],
      raw: true,
      from: HIGH_UP,
      done: (s) => Math.abs(s.climb) < 500 && Math.abs(s.bank) < 12,
      hold: 5,
      hints: [
        tilted,
        { when: (s) => s.climb < -500, text: "You sink. Pull a little, then wait." },
        { when: (s) => s.climb > 500, text: "You climb. Push a little, then wait." },
      ],
      fly: (d, s) => {
        d.throttle = 0.55;
        nose(d, s, 1.5 - s.climb * 0.006);
      },
    },
    {
      say: "This is your wing. The slower you fly, the steeper it must meet the air. Slow to 60.",
      how: "{less}, and {pull} a little",
      show: ["airspeed"],
      raw: true,
      aids: ["wing"],
      done: (s) => s.knots < 61 && s.stall < 1,
      hold: 1,
      hints: [
        { when: (s) => s.throttle > 0.5, text: "Less power." },
        { when: (s) => s.climb < -500, text: "Pull a little more, keep the height." },
      ],
      fly: (d, s) => {
        d.throttle = 0.2;
        nose(d, s, 4 + (90 - s.knots) * 0.22);
      },
    },
    {
      say: "At 15 degrees the air lets go. Throttle closed, keep pulling, and feel her shake.",
      how: "{less}, then hold: {pull}",
      show: ["yoke"],
      raw: true,
      aids: ["wing"],
      can: ["power", "wings", "nose"],
      done: (s) => s.stall >= 0.999,
      good: "There. The wing has let go.",
      hints: [
        { when: (s) => s.throttle > 0.15, text: "Throttle closed." },
        { when: (s) => s.pull < 0.3, text: "Pull more. Yes, really. I am here." },
      ],
      fly: (d, s, t) => {
        d.throttle = 0;
        nose(d, s, Math.min(26, 8 + t.time * 1.6));
      },
    },
    recover("Let go! Nose down, then full power. She flies again as soon as the air does."),
    {
      say: "Again, but smarter: catch her at the horn, before she drops. Slow down once more.",
      how: "{less}, and {pull}",
      show: ["airspeed"],
      raw: true,
      jump: true,
      from: HIGH_UP,
      aids: ["wing"],
      can: ["power", "wings", "nose"],
      done: (s) => s.stall > 0.72,
      good: "That is the horn.",
      hints: [
        { when: (s) => s.throttle > 0.4, text: "Less power." },
        { when: (s) => s.pull < 0.2, text: "Pull a little more." },
      ],
      fly: (d, s, t) => {
        d.throttle = 0;
        nose(d, s, Math.min(20, 5 + t.time * 1.2));
      },
    },
    recover("Now! Ease the nose down, full power, and you lose hardly any height.", {
      fail: (s, t) =>
        s.feet < t.feet - 700 ? "Good, but late. Catch her sooner, it saves height." : null,
    }),
  ],
};

const SIDE = { from: -80, knots: 10 } as const;
const CROSS: Lesson = {
  id: "kite-cross",
  aircraft: 0,
  name: "Wind from the side",
  about: "The wind pushes, the nose points into it, the way stays straight.",
  minutes: 5,
  marked: true,
  can: ["power", "pedals", "wings", "nose"],
  steps: [
    {
      ...fullPower,
      say: "Ten knots from the left. She wants to turn her nose into it: right pedal holds her.",
      how: "{more}, and {rightpedal} as needed",
      from: ground(true, false),
      air: SIDE,
      aids: ["wind"],
    },
    {
      ...roll,
      air: SIDE,
      aids: ["wind"],
      say: "The faster she rolls, the less pedal she needs. 55 knots.",
    },
    { ...lift, air: SIDE, aids: ["wind"] },
    {
      say: "Now let the nose point into the wind, and the ring stay over the runway's line.",
      how: "{left} a little, then {letgo}",
      air: SIDE,
      aids: ["wind", "marker"],
      done: (s) => s.feet > 400 && Math.abs(s.turned + s.drift) < 8 && Math.abs(s.bank) < 10,
      hold: 3,
      good: "Flying sideways, going straight.",
      hints: [
        slow,
        { when: (s) => s.climb < 100, text: "Keep climbing." },
        {
          when: (s) => s.turned + s.drift > 8,
          text: "The wind carries you right. Nose further left.",
        },
        {
          when: (s) => s.turned + s.drift < -8,
          text: "Too much. Nose back to the right a little.",
        },
      ],
      fly: (d, s) => {
        d.throttle = 1;
        rise(d, s, 600);
        middle(d, s);
      },
    },
    {
      ...down,
      say: "And down. The nose looks past the runway, the ring lies on it. That is right so.",
      how: "{steer} for the ring, {power}",
      jump: true,
      from: onFinal(2300, { turned: -8 }),
      air: SIDE,
      aids: ["wind", "marker", "lamps"],
      helps: ["power"],
    },
    { ...settleOn, air: SIDE, aids: ["wind", "marker"], helps: ["power"] },
    {
      ...flare,
      say: "Just before she touches: right pedal, until the nose looks down the runway.",
      how: "{rightpedal}, and {pull} a little",
      show: ["pedals"],
      air: SIDE,
      aids: ["wind"],
      helps: ["power"],
    },
    { ...stop, air: SIDE },
  ],
};

const bearing = (f: Field, s: Seen, m: Mark): string =>
  compass(f, (Math.atan2(m.off - s.off, m.along - s.along) * 180) / Math.PI);
const HOME: Mark = { name: "", along: 0, off: 0 };
const far = (s: Seen, m: Mark): number => Math.hypot(m.along - s.along, m.off - s.off);
const aside = (s: Seen, m: Mark): number =>
  turnOf((Math.atan2(m.off - s.off, m.along - s.along) * 180) / Math.PI - s.turned - s.drift);
/** From one place to the next by sight. */
const leg = (
  which: 0 | 1,
  say: (name: string, heading: string) => string,
  more: Partial<Step>,
): Step => ({
  live: true,
  say: (f, s) => say(f.trip[which]!.name, bearing(f, s, f.trip[which]!)),
  how: "{steer}",
  show: ["heading"],
  goal: (f) => f.trip[which]!,
  patience: 220,
  done: (s, _, f) => far(s, f.trip[which]!) < 700,
  hints: [
    { when: (s) => s.feet < 700, text: "Low. Climb a little, you see further." },
    { when: (s, _, f) => aside(s, f.trip[which]!) > 35, text: "It lies to the right." },
    { when: (s, _, f) => aside(s, f.trip[which]!) < -35, text: "It lies to the left." },
    slow,
  ],
  fail: (s, _, f) =>
    far(s, f.trip[which]!) > 16_000 ? "Lost. It happens to the best. Once more." : null,
  fly: (d, s, _, f) => {
    const m = f.trip[which]!;
    to(d, s, [m.along, m.off], 1500);
    speed(d, s, 105);
  },
  ...more,
});
const WAY: Lesson = {
  id: "kite-way",
  aircraft: 0,
  name: "Finding the way",
  about: "By sight and by compass: out to two places, and home again.",
  minutes: 6,
  can: ["nose", "power"],
  steps: [
    leg(
      0,
      (name, heading) => `Somewhere out there: ${name}. Turn until the heading shows ${heading}.`,
      {
        how: "{bank}, then level",
        aids: [],
        from: (f) => {
          const m = f.trip[0]!;
          const long = Math.hypot(m.along, m.off);
          const share = Math.max(0.12, 1 - 5200 / long);
          const turned = (Math.atan2(m.off, m.along) * 180) / Math.PI;
          return {
            on: false,
            along: m.along * share,
            off: m.off * share * f.side,
            feet: 1500,
            turned: turned - 75,
            knots: 100,
            throttle: 0.7,
          };
        },
        // Who swings about the heading for long is there before it is held: that counts, too.
        done: (s, _, f) =>
          (Math.abs(aside(s, f.trip[0]!)) < 10 && Math.abs(s.bank) < 12) ||
          far(s, f.trip[0]!) < 1500,
        hold: 2,
        good: "On course.",
        patience: 50,
        hints: [
          { when: (s, t, f) => t.time > 6 && aside(s, f.trip[0]!) > 8, text: "Further right." },
          { when: (s, t, f) => t.time > 6 && aside(s, f.trip[0]!) < -8, text: "Further left." },
        ],
      },
    ),
    leg(0, (name) => `Hold that heading, and look ahead. The sign marks ${name}. Fly over it.`, {
      aids: ["mark"],
      good: "Found it.",
    }),
    leg(
      1,
      (name, heading) => `Next: ${name}, without a sign. Heading ${heading}. Look, not only read.`,
      {
        good: "By your own eyes.",
      },
    ),
    {
      say: (f, s) =>
        `And home: heading ${bearing(f, s, HOME)}. Runways are long, grey and very welcome.`,
      live: true,
      how: "{steer}",
      show: ["heading"],
      patience: 200,
      done: (s) => Math.hypot(s.along, s.off) < 3000,
      good: "Home. Who finds that may go anywhere.",
      hints: [
        { when: (s) => s.feet < 700, text: "Low. Climb a little, you see further." },
        { when: (s, t) => t.time > 6 && aside(s, HOME) > 35, text: "Further right." },
        { when: (s, t) => t.time > 6 && aside(s, HOME) < -35, text: "Further left." },
        slow,
      ],
      fail: (s) => (Math.hypot(s.along, s.off) > 20_000 ? "Lost. Once more." : null),
      fly: (d, s) => {
        to(d, s, [0, 0], 1500);
        speed(d, s, 105);
      },
    },
  ],
};

const GLIDE: Lesson = {
  id: "kite-glide",
  aircraft: 0,
  name: "When the engine rests",
  about: "No engine, no hurry: from 2,500 feet she glides for minutes. Best speed, a field, down.",
  minutes: 5,
  marked: true,
  can: ["nose", "wings"],
  steps: [
    {
      say: "Hear that? Nothing. She is a glider now: nose down a little, 68 knots, and stay there.",
      how: "{push} a little; {pull} when faster",
      show: ["airspeed"],
      from: {
        on: false,
        along: 2600,
        off: 1000,
        feet: 2500,
        turned: 180,
        knots: 85,
        throttle: 0.4,
      },
      quiet: true,
      aids: ["marker"],
      done: (s) => near(s.knots, 69, 7),
      hold: 4,
      good: "That speed takes you furthest.",
      hints: [
        { when: (s) => s.knots < 62, text: "Slow. Nose down, she needs the speed." },
        {
          when: (s, t) => s.knots > 76 && t.time > 5,
          text: "Fast. Lift the nose, save the height.",
        },
      ],
      fail: lost,
      fly: (d, s, _, f) => glideIn(d, s, f.side),
    },
    {
      say: (f) =>
        `A field: long, flat, near. The runway on your ${sideOf(f)} will do. Turn in while you are high.`,
      how: "{steer}, 68 knots",
      show: ["airspeed", "altimeter"],
      quiet: true,
      aids: ["marker"],
      patience: 200,
      done: (s) => Math.abs(s.off) < 250 && Math.abs(s.turned + s.drift) < 35,
      hints: [
        { when: (s) => s.knots < 60, text: "Slow. Nose down, she needs the speed." },
        { when: (s) => s.knots > 82, text: "Fast. That is height you throw away." },
        {
          when: (s) => s.along < -900 && s.feet < 1500 && Math.abs(s.off) > 400,
          text: "Now turn in. Rather too high than too short.",
        },
      ],
      fail: (s) =>
        s.carried ? "Short of the field. Turn in sooner: height is all you have." : lost(s),
      fly: (d, s, _, f) => glideIn(d, s, f.side),
    },
    {
      say: "The ring must lie on the runway. Too high? Flaps. They only go one way, so be sure.",
      how: "{flaps}, and {steer}",
      show: ["flaps", "airspeed"],
      quiet: true,
      aids: ["marker", "aim"],
      patience: 200,
      done: (s) => s.carried,
      hold: 0.5,
      good: "Down, without a drop of fuel.",
      hints: [
        {
          when: (s) => s.knots < 58 && s.up > 40,
          text: "Slow. Nose down, even if it feels wrong.",
        },
        {
          when: (s) => (s.feet / FEET) * 7 > 700 - s.along && s.flaps < 0.9,
          text: "High enough. More flaps.",
        },
        { when: (s) => s.up < 15 && s.pitch < -1, text: "Nose up. Let her sink." },
      ],
      fail: (s, _, f) =>
        s.carried && (s.along < -30 || Math.abs(s.off) > 45)
          ? "Beside the field. Turn in sooner: height is all you have."
          : s.along > f.long - 250 && s.up > 60
            ? "Over the far end. Flaps earlier, next time."
            : null,
      fly: (d, s, _, f) => glideIn(d, s, f.side),
    },
    {
      ...stop,
      say: "Brake, and let her stand. Then we say something nice to the mechanic.",
      quiet: true,
      fail: () => null,
    },
  ],
};

// ---- alone ----

const ALONE: Lesson = {
  id: "kite-alone",
  aircraft: 0,
  name: "Alone",
  about: "The circuit without frames, and the yoke moves the rudders. I only watch.",
  minutes: 6,
  real: true,
  marked: true,
  can: ["steady", "pedals", "power"],
  steps: [
    {
      say: "Your aircraft. Engine, brake, and take off when you are ready.",
      how: "{engine}, {parking}, {more}",
      from: ground(false),
      patience: 120,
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
      say: (f) => `Turn ${sideOf(f)}, climb to a thousand feet and fly back beside the runway.`,
      done: (s, _, f) =>
        s.off * f.side > 600 && Math.abs(turnOf(s.turned - 180)) < 40 && s.along < 1500,
      way: "circuit",
      patience: 200,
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
      aids: ["lamps"],
      hold: 1.2,
      patience: 240,
      hints: [{ when: (s) => s.knots < 55 && s.up > 40, text: "Slow! Nose down, more power." }],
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
        if (Math.abs(s.off) < 200 && Math.abs(s.turned) < 40 && s.along > -2300) return land(d, s);
        along(d, s, t.way!);
        if (s.along < AIM) d.flaps = 0.5;
        speed(d, s, s.along < AIM ? 74 : 88, s.along < AIM ? 0.4 : 0.6);
      },
    },
  ],
};

const CHECK: Lesson = {
  id: "kite-check",
  aircraft: 0,
  name: "Check flight",
  about: "Nobody helps and nothing is marked. At its end stands your licence.",
  minutes: 8,
  check: true,
  marked: true,
  steps: [
    {
      say: "Good morning. Start the engine, take off, and climb to 800 feet.",
      from: ground(false),
      done: (s) => !s.carried && s.feet > 800,
      hints: [
        {
          when: (s) => s.carried && Math.abs(s.off) > 14,
          text: "Far from the middle line at take-off.",
        },
        { when: (s) => !s.carried && s.knots < 56, text: "Too slow in the climb." },
      ],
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
      say: "Up here at 2,500 feet: one whole turn, bank about 30 degrees, and keep the height.",
      jump: true,
      from: { on: false, along: 1500, feet: 2500, knots: 100, throttle: 0.7 },
      done: (_, t) => Math.abs(t.round) > 350,
      hints: [
        { when: (s, t) => Math.abs(s.feet - t.feet) > 250, text: "Lost the height in the turn." },
        { when: (s) => Math.abs(s.bank) > 55, text: "Banked too steeply." },
      ],
      fail: (_, t) => (t.time > 150 ? "One whole turn, please. Once more." : null),
      fly: (d, s) => {
        d.roll = 0.55;
        d.throttle = 0.75;
        rise(d, s, 0);
      },
    },
    {
      say: "Wings level. Now slowly: flaps, and hold between 60 and 75 knots for ten seconds.",
      done: (s) => s.knots > 58 && s.knots < 77 && s.flaps > 0.35 && Math.abs(s.bank) < 15,
      hold: 10,
      hints: [{ when: (s) => s.knots < 54, text: "Too slow with flaps." }],
      fail: (_, t) => (t.time > 180 ? "Slower, with flaps. Once more." : null),
      fly: (d, s) => {
        turn(d, s, 0);
        if (s.knots < 88) d.flaps = 0.5;
        rise(d, s, -200);
        speed(d, s, 68, s.knots > 85 ? 0.2 : 0.42);
      },
    },
    {
      say: "Take me home. The runway is beside you: two turns, land, and stop.",
      jump: true,
      from: {
        on: false,
        along: 1500,
        off: 1500,
        feet: 1000,
        turned: 180,
        knots: 90,
        throttle: 0.6,
      },
      way: "circuit",
      done: (s, _, f) => s.carried && s.rolls < 1 && Math.abs(s.off) < 30 && s.along < f.long,
      hold: 1.2,
      hints: [
        { when: (s) => !s.carried && s.up > 40 && s.knots < 54, text: "Too slow on the way down." },
        { when: (s) => Math.abs(s.bank) > 50, text: "Banked too steeply near the ground." },
      ],
      fail: (s) =>
        s.carried && (s.along < -40 || Math.abs(s.off) > 45)
          ? "That was not the runway."
          : Math.hypot(s.along, s.off) > 9000
            ? "Too far from the field."
            : null,
      fly: ALONE.steps[2]!.fly,
    },
  ],
};

export const KITE: readonly Lesson[] = [
  FIRST,
  COCKPIT,
  TAKEOFF,
  LEVELS,
  TURNS,
  SLOW,
  LANDING,
  CIRCUIT,
  AROUND,
  STALL,
  CROSS,
  WAY,
  GLIDE,
  ALONE,
  CHECK,
];
