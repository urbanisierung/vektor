/** What several lessons say in the same words: hints, mistakes, and the steps of take-off and landing. */
import { type Doing, land, middle, rise } from "./demo";
import type { Field } from "./fields";
import type { From, Hint, Step, Tally } from "./lesson";
import { FEET, type Seen } from "./seen";
import { glide } from "./ways";

const degrees = (v: number): string => String(Math.round((v + 360) % 360) || 360).padStart(3, "0");
export const near = (v: number, to: number, by: number): boolean => Math.abs(v - to) <= by;
/** A heading, `off` degrees to the right of the field's direction. */
export const compass = (f: Field, off: number): string =>
  degrees((f.heading * 180) / Math.PI + off);
/** Tried both ways: sets a bit each. */
export const both = (t: Tally, v: number, by = 0.3): boolean => {
  if (v < -by) t.tried |= 1;
  if (v > by) t.tried |= 2;
  return t.tried === 3;
};
/** Wiggles a control, for the instructor. */
export const wiggle = (t: Tally): number => Math.sin(t.time * 2.5) * 0.8;
export const sideOf = (f: Field): string => (f.side < 0 ? "left" : "right");

export const read = (say: string, id: string): Step => ({
  say,
  show: [id],
  read: true,
  done: (_, t) => t.asked === id,
  fly: (_, __, t) => {
    if (t.time > 3) t.asked = id;
  },
});

export const ground = (engine: boolean, brake = true): From => ({ on: true, engine, brake });
export const LEVEL: From = {
  on: false,
  along: 1500,
  feet: 1500,
  knots: 100,
  throttle: 0.65,
};

// ---- what goes wrong ----

export const left: Hint = {
  when: (s) => s.off < (s.carried ? -7 : -16),
  text: "Drifting left. A little right pedal.",
};
export const right: Hint = {
  when: (s) => s.off > (s.carried ? 7 : 16),
  text: "Drifting right. A little left pedal.",
};
export const slow: Hint = {
  when: (s) => !s.carried && s.up > 50 && s.knots < 62,
  text: "Slow. Lower the nose a little.",
};
export const steep: Hint = {
  when: (s) => Math.abs(s.bank) > 45,
  text: "That is steep. Take half of it out.",
};
export const tilted: Hint = {
  when: (s) => Math.abs(s.bank) > 10,
  text: "One wing hangs. Bring the wings level.",
};
export const brakeOn: Hint = {
  when: (s) => s.brake && s.throttle > 0.3,
  text: "The parking brake still holds you.",
};
export const sinks: Hint = { when: (s) => s.climb < -250, text: "You sink. Pull a little." };
export const climbs: Hint = { when: (s) => s.climb > 250, text: "You climb. Push a little." };

export const offRunway = (s: Seen, _: Tally, f: Field): string | null =>
  s.carried && Math.abs(s.off) > 45
    ? "Off the runway: the grass was not on the plan. Back to the start."
    : s.carried && s.along > f.long - 60 && s.knots > 20
      ? "The runway is used up. Back to the start."
      : null;
export const offFinal = (s: Seen, _?: Tally, f?: Field): string | null =>
  s.along > Math.min(700, (f?.long ?? 1400) * 0.5) && s.up > 60
    ? "Too far along to land here. We try it again."
    : s.along < -300 && Math.abs(s.off) > 700
      ? "The runway is out of reach. We try it again."
      : s.carried && s.along < -40
        ? "Down before the runway. We try it again."
        : null;
/** Feet above the ideal way down. */
export const path = (s: Seen): number => s.feet - glide(s.along) * FEET;
/** With frames, by their side; the words are those of a real instructor. */
export const finalHints: readonly Hint[] = [
  { when: (s) => s.knots < 55, text: "Too slow. Nose down, a little more power." },
  { when: (s) => path(s) < -60, text: "Too low. Add some power, and wait." },
  { when: (s) => path(s) > 80, text: "Too high. Take off some power." },
  { when: (s) => s.knots > 82, text: "Too fast. Less power, nose a little up." },
  {
    when: (s) => s.off < -40 && s.turned + s.drift < 2,
    text: "Left of the runway. A gentle turn right.",
  },
  {
    when: (s) => s.off > 40 && s.turned + s.drift > -2,
    text: "Right of the runway. A gentle turn left.",
  },
];

// ---- steps that come again ----

export const key = (from?: From): Step => ({
  say: "Turn the key to start the engine.",
  how: "{engine}",
  show: ["key"],
  ...(from && { from }),
  done: (s) => s.runs,
  good: "She runs.",
  fly: (d) => {
    d.engine = true;
  },
});
export const unbrake: Step = {
  say: "Let go of the parking brake.",
  how: "{parking}",
  show: ["brake"],
  done: (s) => !s.brake,
  fly: (d) => {
    d.brake = false;
  },
};
export const fullPower: Step = {
  say: "Full throttle, smoothly. Look far down the runway, not at the nose.",
  how: "{more}, and hold it until the lever is at its end",
  show: ["throttle"],
  can: ["pedals"],
  done: (s) => s.throttle > 0.95 && s.knots > 15,
  hints: [brakeOn, left, right],
  fail: offRunway,
  fly: (d, s) => {
    d.throttle = 1;
    middle(d, s);
  },
};
export const roll: Step = {
  say: "Stay on the middle line. At 55 knots she is ready to fly.",
  how: "{pedals}, in small taps",
  show: ["airspeed"],
  can: ["pedals"],
  done: (s) => s.knots >= 55,
  hints: [brakeOn, left, right],
  fail: offRunway,
  fly: (d, s) => {
    d.throttle = 1;
    middle(d, s);
  },
};
export const lift: Step = {
  say: "Now pull, gently, and wait. She lifts off by herself.",
  how: "{pull}",
  show: ["yoke"],
  can: ["pedals", "nose"],
  done: (s) => !s.carried && s.feet > 40,
  good: "You fly!",
  hints: [
    { when: (s) => s.pitch > 16, text: "Not so steep. Let go a little." },
    { when: (s) => s.pull < 0.1 && s.carried, text: "Pull a little more, she wants to." },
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
export const down: Step = {
  say: "Down through the frames at 65 knots. Yoke for the aim, throttle for the height.",
  how: "{steer} for the aim, {power}",
  show: ["airspeed"],
  way: "final",
  can: ["power", "nose", "wings"],
  aids: ["frames", "marker", "lamps"],
  done: (s) => s.along > -250 && s.up < 110,
  hints: finalHints,
  fail: offFinal,
  fly: (d, s) => land(d, s),
};
export const settleOn: Step = {
  say: "Over the threshold. Close the throttle, and look at the far end of the runway.",
  how: "{less}, all the way",
  show: ["throttle"],
  can: ["power", "wings", "nose"],
  aids: ["marker", "lamps"],
  done: (s) => s.throttle < 0.08 || s.carried,
  hints: finalHints.slice(4),
  fail: offFinal,
  fly: (d, s) => {
    land(d, s);
    d.throttle = 0;
  },
};
export const flare: Step = {
  say: "Hold the nose just above the horizon. Do not land her: let her sink onto the wheels.",
  how: "{pull}, a little",
  show: ["yoke"],
  can: ["power", "wings", "nose"],
  done: (s) => s.carried,
  hold: 0.5,
  good: "Down!",
  hints: [
    { when: (s) => s.up < 15 && s.pitch < -1, text: "Nose up. The main wheels touch first." },
    { when: (s) => s.up > 30 && s.climb > 100, text: "She climbs again. Ease off." },
  ],
  fail: offFinal,
  fly: (d, s) => land(d, s),
};
export const stop: Step = {
  say: "Now brake, and stay in the middle until she stands.",
  how: "{brakes}, {pedals} to steer",
  show: ["pedals"],
  can: ["pedals", "power"],
  done: (s) => s.carried && s.rolls < 1,
  hold: 1.2,
  hints: [{ when: (s) => s.throttle > 0.1, text: "Close the throttle first." }, left, right],
  fail: offFinal,
  fly: (d, s) => land(d, s),
};
/** Low over the threshold until she stands. */
export const TOUCH: readonly Step[] = [settleOn, flare, stop];

/** On the way down, `far` metres before the runway. */
export const onFinal = (far: number, more: Partial<Extract<From, { on: false }>> = {}): From => ({
  on: false,
  along: -far,
  feet: glide(-far) * FEET,
  knots: 70,
  flaps: 1,
  throttle: 0.42,
  ...more,
});
export type { Doing };
