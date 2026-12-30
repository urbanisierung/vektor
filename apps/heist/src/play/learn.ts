/** The two lessons of Drone Heist, one for each side, and what its page of keys says. */
import {
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  Match,
  Phase,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  SEATS,
  Side,
  TERMINALS,
  TURRETS,
} from "@vektor/heist-wasm";
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  keyLabels,
  type KeyGroup,
  type Sim,
} from "@vektor/shell";
import type { Action, Bindings } from "./settings";
import { decrypted, NEEDED } from "./state";
import { ui } from "./ui";

export type Kind = "drone" | "security";

/** Drones for a guard's last step. */
const DRONES = 3;
const DRONES_SEED = 1;

const PAD: Partial<Record<Action, string>> = {
  forward: "Left stick",
  up: "RT",
  down: "LT",
  special: "A",
  fire: "RT",
  view: "Y",
  map: "View",
  next: "RB",
  previous: "LB",
  pause: "Start",
};
const TOUCH: Partial<Record<Action, string>> = {
  forward: "Stick",
  up: "Up",
  down: "Down",
  special: "Cloak",
  fire: "Fire",
  view: "View",
  map: "Map",
  next: "Next",
  previous: "Prev",
  pause: "Pause",
};
const LOOK: Cap = { keys: "Mouse", pad: "Right stick", touch: "Drag" };
const ZOOM: Cap = { keys: "Right click" };
const NODES: Cap = { keys: ["1", "…", "0"] };
const ROVER_KEYS: Cap = { keys: ["9", "0"] };

const cap = (action: Action, bindings: Readonly<Bindings>): Cap => {
  const pad = PAD[action];
  const touch = TOUCH[action];
  // The left mouse button always fires, too.
  const codes = action === "fire" ? ["Mouse0", ...bindings.fire] : bindings[action];
  return { keys: keyLabels(codes), ...(pad && { pad }), ...(touch && { touch }) };
};

export function keyGroups(bindings: Readonly<Bindings>): KeyGroup[] {
  const row = (action: Action, what: string) => ({ what, ...cap(action, bindings) });
  return [
    {
      title: "Drone",
      rows: [
        row("forward", "Fly forward. A guard's rover drives the same way"),
        row("back", "Backwards"),
        row("left", "To the left"),
        row("right", "To the right"),
        row("up", "Climb"),
        row("down", "Sink"),
        row("special", "Cloak: 3 seconds, ready again after 12"),
        row("view", "Look out of the drone's own camera"),
      ],
    },
    {
      title: "Security",
      rows: [
        row("fire", "Laser: it charges for a moment, then fires"),
        { ...row("special", "EMP: stuns drones where it bursts"), touch: "EMP" },
        { what: "Zoom", ...ZOOM },
        row("next", "Next camera, also with the wheel"),
        row("previous", "Previous camera"),
        { what: "Straight to a camera; 9 and 0 are the rovers", ...NODES },
      ],
    },
    {
      title: "Both",
      rows: [
        { what: "Look and aim", ...LOOK },
        row("map", "Floor plan"),
        row("pause", "Pause"),
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

/** `match` starts a round against bots that go easy; `options` as in `Side`. */
export function lessonSteps(
  kind: Kind,
  sim: Sim,
  match: (bots: number, options: number, seed: number) => void,
): CoachStep[] {
  const { floats, words } = sim;
  const own = (at: number): number => floats[sim.seat * SEAT_STRIDE + at]!;
  /** Others are about. The sim does not say it before the next frame. */
  let crowd = true;
  const alone = (): void => {
    if (crowd || words[Match.escaped]) match(0, kind === "drone" ? Side.lesson : Side.security, 1);
    crowd = false;
  };

  let yaw = 0;
  let turned = 0;
  const turning = {
    begin(): void {
      alone();
      turned = 0;
      ({ yaw } = ui);
    },
    done(): number {
      turned += Math.abs(ui.yaw - yaw);
      ({ yaw } = ui);
      return turned / 1.5;
    },
  };
  /** Something is opened, then closed again. */
  const thereAndBack = (now: () => boolean) => {
    let seen = false;
    return {
      begin(): void {
        alone();
        seen = false;
      },
      done(): number {
        const on = now();
        seen ||= on;
        return seen ? (on ? 0.5 : 1) : 0;
      },
    };
  };

  if (kind === "drone") {
    const flying = during(0.8);
    let up = 0;
    let down = 0;
    return [
      {
        title: "Fly",
        say: "You are a drone. Hold {forward} to fly ahead.",
        hint: "Let go and you hover on the spot.",
        begin: alone,
        done: (dt) => flying(dt, Math.hypot(own(Seat.vel), own(Seat.vel + 2)) > 3),
      },
      {
        title: "Look around",
        say: {
          keys: "Move the {look}: you fly where you look.",
          pad: "Turn with the {look}: you fly where you look.",
          touch: "{look} beside the stick to turn: you fly where you look.",
        },
        hint: "Click into the picture first, so that the game gets the mouse.",
        ...turning,
      },
      {
        title: "Climb and sink",
        say: "Hold {up} to climb and {down} to sink. Do both.",
        begin() {
          alone();
          up = down = 0;
        },
        done(dt) {
          const rise = own(Seat.vel + 1);
          if (rise > 1.5) up = Math.min(0.5, up + dt);
          if (rise < -1.5) down = Math.min(0.5, down + dt);
          return up + down;
        },
      },
      {
        title: "Your own camera",
        say: "{view} shows what the drone sees, good for narrow air vents. Press it again to come back.",
        ...thereAndBack(() => ui.onboard),
      },
      {
        title: "Floor plan",
        say: "{map} opens the floor plan, with all five terminals on it. Press it again to close it.",
        not: ["pad"],
        ...thereAndBack(() => ui.map),
      },
      {
        title: "Cloak",
        say: "Press {special}. For 3 seconds no guard sees you, then it recharges for 12.",
        begin: alone,
        done: () => own(Seat.cloaked) > 0,
      },
      {
        title: "Decrypt",
        say: "Your team has done two terminals, the third is yours. Fly to a marked one and hover within 2 metres for 8 seconds.",
        hint: "Doors open when you come near. Hard bumps and glass hurt. Red light barriers set off the alarm.",
        begin: alone,
        done() {
          if (decrypted(words) >= NEEDED) return 1;
          let most = 0;
          for (let i = 0; i < TERMINALS; i++) {
            const percent = words[Match.terminals + i]!;
            if (percent < 100) most = Math.max(most, percent);
          }
          return most / 100;
        },
      },
      {
        title: "Escape",
        say: "Three terminals open the vent in the roof. It is marked: fly out through it.",
        hint: "It is at the north end of the big hall, up in the ceiling. Hold {up} below it.",
        begin: alone,
        done: () => (words[Match.escaped]! & (1 << sim.seat)) !== 0,
      },
    ];
  }

  const node = (): number => own(Seat.node);
  const gun = (at: number): number => floats[GUNS_AT + node() * GUN_STRIDE + at]!;
  const zooming = during(0.6);
  const driving = during(1);
  let from = 0;
  let shots = 0;
  let last = 0;
  let charged = false;
  /** Seconds in which a hit still counts as that of the last shot. */
  let shot = 0;
  let health = 0;
  const drones = (): number => {
    let sum = 0;
    for (let i = 0; i < SEATS; i++) {
      const at = i * SEAT_STRIDE;
      if (floats[at + Seat.role] === Role.drone && floats[at + Seat.alive])
        sum += floats[at + Seat.health]!;
    }
    return sum;
  };
  /** The own weapon fired since the last frame. */
  const fired = (): boolean => {
    const now = node() * 256 + gun(Gun.shots);
    const yes = now !== last && Math.floor(now / 256) === Math.floor(last / 256);
    last = now;
    return yes;
  };
  const hunt = (): void => {
    crowd = true;
    shot = health = 0;
    match(DRONES, Side.security, DRONES_SEED);
  };

  return [
    {
      title: "Change cameras",
      say: {
        keys: "You guard the museum through its cameras. Press {next} for the next one, or a number: {nodes}.",
        pad: "You guard the museum through its cameras. Press {next} for the next one.",
        touch: "You guard the museum through its cameras. Tap {next} for the next one.",
      },
      begin() {
        alone();
        from = node();
      },
      done: () => node() !== from,
    },
    {
      title: "Aim",
      say: {
        keys: "Move the {look} to turn the camera. Its laser points where you look.",
        pad: "Turn the camera with the {look}. Its laser points where you look.",
        touch: "{look} to turn the camera. Its laser points where you look.",
      },
      hint: "Click into the picture first, so that the game gets the mouse.",
      ...turning,
    },
    {
      title: "Zoom",
      say: "Hold {zoom} to look closer.",
      not: ["pad", "touch"],
      begin: alone,
      done: (dt) => zooming(dt, ui.zoom),
    },
    {
      title: "Laser",
      say: "{fire} fires the laser. It charges for a moment first, so aim ahead of what moves. Hold it to go on firing: two shots.",
      begin() {
        alone();
        shots = 0;
      },
      done() {
        if (fired()) shots++;
        return shots / 2;
      },
    },
    {
      title: "EMP",
      say: "{special} fires an EMP. Drones where it bursts cannot fly for a moment. You have one charge for all cameras.",
      begin() {
        alone();
        charged = gun(Gun.emp) >= 1;
      },
      done() {
        const ready = gun(Gun.emp) >= 1;
        const now = charged && !ready;
        charged = ready;
        return now;
      },
    },
    {
      title: "Floor plan",
      say: "{map} opens the floor plan. Pick a camera on it, or close it with {map}. Terminals flash there when a drone is at them.",
      not: ["pad"],
      ...thereAndBack(() => ui.map),
    },
    {
      title: "Drive a rover",
      say: {
        keys: "Two of your cameras have wheels: {rovers}. Take one and drive with {forward}.",
        pad: "Two of your cameras have wheels. Press {next} until you sit in one, and drive with the {forward}.",
        touch:
          "Two of your cameras have wheels. Tap {next} until you sit in one, and drive with the {forward}.",
      },
      begin: alone,
      done(dt) {
        const rover = node() - TURRETS;
        if (rover < 0) return 0;
        const at = ROVERS_AT + rover * ROVER_STRIDE + Rover.vel;
        return 0.3 + 0.7 * driving(dt, Math.hypot(floats[at]!, floats[at + 2]!) > 0.8);
      },
    },
    {
      title: "Hit a drone",
      say: "Three drones come for the data. Find one and hit it with {fire}: three hits bring it down.",
      hint: "They have to hover at terminals. The floor plan shows which one is being decrypted: take a camera close to it.",
      begin: hunt,
      done(dt) {
        const phase = words[Match.phase]!;
        // They got away, or fell without you: once more.
        if (phase === Phase.results) hunt();
        if (phase !== Phase.playing) return 0;
        shot = fired() ? 0.2 : shot - dt;
        const now = drones();
        const hit = shot > 0 && now < health;
        health = now;
        return hit;
      },
    },
  ];
}

const END: Record<Kind, string> = {
  drone:
    "In a round, guards hunt you by camera, and half of the drones must get out. Security has a lesson of its own.",
  security:
    "Security wins when more than half of the drones never get out. The drones have a lesson of their own.",
};

export function createLesson(
  root: HTMLElement,
  kind: Kind,
  sim: Sim,
  bindings: Readonly<Bindings>,
  on: {
    down(action: Action): boolean;
    match(bots: number, options: number, seed: number): void;
    play(): void;
    leave(): void;
  },
): Coach {
  const caps: Record<string, Cap> = {
    look: LOOK,
    zoom: { ...ZOOM, down: () => ui.zoom },
    nodes: NODES,
    rovers: ROVER_KEYS,
  };
  for (const action of Object.keys(bindings) as Action[])
    caps[action] = { ...cap(action, bindings), down: () => on.down(action) };
  if (kind === "security") caps["special"] = { ...caps["special"], touch: "EMP" };
  return createCoach(root, {
    game: `heist-${kind}`,
    caps,
    steps: lessonSteps(kind, sim, on.match),
    end: { keys: `${END[kind]} {pause} pauses, ? shows all keys.`, touch: END[kind] },
    play: { text: kind === "drone" ? "Play as a drone" : "Play as security", run: on.play },
    leave: on.leave,
  });
}
