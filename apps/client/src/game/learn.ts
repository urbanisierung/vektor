/** The lesson of Deck 9, and what its page of keys says. */
import type { Devices } from "@vektor/engine";
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  keyLabels,
  type KeyGroup,
} from "@vektor/shell";
import {
  Button,
  Match,
  Mode,
  PARTS,
  Phase,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import { held, Pad, readControls } from "./controls";
import type { Action, Bindings } from "./settings";
import { touch } from "./touch";
import { ui } from "./ui";

/** With this seed the player starts infected against one computer driver. */
export const CATCH_SEED = 2;
/** Metres above the ground floor that are only on another deck. */
const HIGHER = 2.5;

const PAD: Record<Action, string> = {
  throttle: "RT",
  brake: "LT",
  left: "Left stick",
  right: "Left stick",
  handbrake: "A",
  boost: "X",
  horn: "L3",
  reset: "Y",
  lookBack: "R3",
  pause: "Start",
};
const TOUCH: Record<Action, string> = {
  throttle: "Gas",
  brake: "Brake",
  left: "Drag left",
  right: "Drag right",
  handbrake: "Drift",
  boost: "Boost",
  horn: "Horn",
  reset: "Reset",
  lookBack: "Look back",
  pause: "Pause",
};

const cap = (action: Action, bindings: Readonly<Bindings>): Cap => ({
  keys: keyLabels(bindings[action]),
  pad: PAD[action],
  touch: TOUCH[action],
});

export function keyGroups(bindings: Readonly<Bindings>): KeyGroup[] {
  const row = (action: Action, what: string) => ({ what, ...cap(action, bindings) });
  return [
    {
      title: "Driving",
      rows: [
        row("throttle", "Accelerate"),
        row("brake", "Brake, then reverse"),
        row("left", "Steer left"),
        row("right", "Steer right"),
        row("handbrake", "Handbrake: the tail comes round and you drift"),
        row("boost", "Boost"),
      ],
    },
    {
      title: "Everything else",
      rows: [
        row("lookBack", "See who is behind you"),
        row("reset", "Back on your wheels"),
        row("horn", "Horn"),
        row("pause", "Pause"),
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

/** Nobody else in the garage. */
function alone(): void {
  if (ui.solo.opponents === 0 && ui.mode === Mode.infected) return;
  ui.solo.opponents = 0;
  ui.mode = Mode.infected;
  ui.solo.round++;
}

export function lessonSteps(sim: Sim, devices: Devices): CoachStep[] {
  const tel = (at: number): number => sim.telemetry[sim.localSlot * TELEMETRY_STRIDE + at]!;
  const high = (): number => sim.transforms[sim.localSlot * PARTS * 16 + 13]!;
  const input = (button: number): boolean => ((readControls(devices) >>> 24) & button) !== 0;
  let left = 0;
  let right = 0;
  let fast = false;
  const drift = during(0.7);
  const boost = during(1.2);
  const look = during(0.5);
  let from = 0;

  return [
    {
      title: "Drive",
      say: "Hold {throttle} until you are really moving.",
      hint: "Nose at a wall? Hold {brake} to back out.",
      begin: alone,
      done: () => tel(Tel.speed) / 6,
    },
    {
      title: "Steer",
      say: {
        keys: "Keep rolling and steer: {left} and {right}, one after the other.",
        pad: "Keep rolling and steer with the {left}, to both sides.",
        touch: "Keep rolling and drag your steering thumb to both sides.",
      },
      hint: "Steering only turns the car while it rolls.",
      begin: () => (left = right = 0),
      done(dt) {
        const steer = tel(Tel.steer);
        if (Math.abs(tel(Tel.speed)) > 3) {
          if (steer < -0.1) left = Math.min(0.5, left + dt);
          if (steer > 0.1) right = Math.min(0.5, right + dt);
        }
        return left + right;
      },
    },
    {
      title: "Brake",
      say: "Get up to speed, then hold {brake} until you stand. Hold it longer and you reverse.",
      begin: () => (fast = false),
      done() {
        const speed = tel(Tel.speed);
        fast ||= speed > 10;
        return fast ? (speed < 1 ? 1 : 0.5) : Math.max(0, speed / 20);
      },
    },
    {
      title: "Drift",
      say: "Turn in at speed and hold {handbrake} for about a second. The tail slides out: let go of the brake, stay on {throttle}.",
      hint: "A tap is too short. Get faster first, then full lock, then hold it.",
      done: (dt) => drift(dt, Math.abs(tel(Tel.drift)) > 0.25 && Math.abs(tel(Tel.speed)) > 3),
    },
    {
      title: "Boost",
      say: "Hold {boost} on a straight. It runs dry and fills up by itself.",
      done: (dt) => boost(dt, tel(Tel.boost) > 0 && input(Button.boost)),
    },
    {
      title: "Look behind you",
      say: "Hold {lookBack} while you drive. You will want to know who follows.",
      done: (dt) =>
        look(
          dt,
          touch.lookBack ||
            held(devices.keys, ui.bindings.lookBack) ||
            devices.gamepad()?.buttons[Pad.rs]?.pressed === true,
        ),
    },
    {
      title: "Change decks",
      say: "Ramps join the decks. Find one and drive to another floor.",
      hint: "The ramps are in the middle of each deck. Landed on the roof? {reset} puts you on your wheels.",
      begin() {
        alone();
        from = high();
      },
      done: () => Math.abs(high() - from) / HIGHER,
    },
    {
      title: "Catch",
      say: "You are infected, the other car is clean. A touch passes it on: ram it.",
      hint: "Its name shows where it is. {boost} closes the gap.",
      begin() {
        ui.mode = Mode.infected;
        ui.solo.opponents = 1;
        ui.solo.skill = 0;
        ui.solo.seed = CATCH_SEED;
        ui.solo.round++;
      },
      // Both marked: there was a touch.
      done: () =>
        sim.opponents === 1 &&
        sim.match[Match.phase]! >= Phase.playing &&
        sim.match[Match.marked] === 3,
    },
  ];
}

const MODES_TOLD =
  "That was Infected. In King of the Roof you keep a crown on the top deck, in Escape robbers run for an open exit.";

export function createLesson(
  root: HTMLElement,
  sim: Sim,
  devices: Devices,
  on: { play(): void; leave(): void },
): Coach {
  const caps: Record<string, Cap> = {};
  for (const action of Object.keys(ui.bindings) as Action[]) {
    caps[action] = {
      ...cap(action, ui.bindings),
      down: () => held(devices.keys, ui.bindings[action]),
    };
  }
  return createCoach(root, {
    game: "deck9",
    caps,
    steps: lessonSteps(sim, devices),
    end: {
      keys: `${MODES_TOLD} {pause} pauses, ? shows all keys.`,
      touch: MODES_TOLD,
    },
    play: { text: "Play a match", run: on.play },
    leave: on.leave,
  });
}
