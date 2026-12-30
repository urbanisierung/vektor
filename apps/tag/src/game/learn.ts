/** The lesson of Parkour Tag, and what its page of keys says. */
import type { Camera, Devices } from "@vektor/engine";
import {
  type Cap,
  type Coach,
  type CoachStep,
  createCoach,
  during,
  keyLabels,
  type KeyGroup,
  type Look,
  type Sim,
} from "@vektor/shell";
import { Match, Move, Phase, Runner, RUNNER_STRIDE } from "@vektor/tag-wasm";
import { held } from "./controls";
import { clearOfThumbs, createProjector } from "./hud-text";
import type { Action, Bindings } from "./settings";

/** With this seed and so many bots the player is It. */
const TAG_BOTS = 3;
const TAG_SEED = 10;

export interface Goal {
  name: string;
  at: readonly [number, number, number];
}
export interface Step extends CoachStep {
  /** Where in the courtyard this is done: a sign points there. */
  goal?: Goal;
}

const PAD: Partial<Record<Action, string>> = {
  forward: "Left stick",
  jump: "A",
  crouch: "B",
  lunge: "X",
  pause: "Start",
};
const TOUCH: Partial<Record<Action, string>> = {
  forward: "Stick",
  jump: "Jump",
  crouch: "Crouch",
  lunge: "Lunge",
  pause: "Pause",
};
const LOOK: Cap = { keys: "Mouse", pad: "Right stick", touch: "Drag" };

const cap = (action: Action, bindings: Readonly<Bindings>): Cap => {
  const pad = PAD[action];
  const touch = TOUCH[action];
  return { keys: keyLabels(bindings[action]), ...(pad && { pad }), ...(touch && { touch }) };
};

export function keyGroups(bindings: Readonly<Bindings>): KeyGroup[] {
  const row = (action: Action, what: string) => ({ what, ...cap(action, bindings) });
  return [
    {
      title: "Running",
      rows: [
        row("forward", "Run"),
        row("back", "Backwards"),
        row("left", "To the left"),
        row("right", "To the right"),
        { what: "Look around", ...LOOK },
        row("jump", "Jump. At a wall: run along it. On the wall: kick off"),
        row("crouch", "Crouch. While you run: slide"),
      ],
    },
    {
      title: "Tag",
      rows: [
        row("lunge", "Lunge: you reach further. Ready again after 4 seconds"),
        row("pause", "Pause"),
        { what: "Your microphone, in a private room", keys: "M" },
        { what: "These keys", keys: ["?", "F1"] },
      ],
    },
  ];
}

/** `match` starts a round in which the player is alone, or with bots that go easy. */
export function lessonSteps(
  sim: Sim,
  look: Pick<Look, "yaw">,
  match: (bots: number, seed: number) => void,
): Step[] {
  const own = (at: number): number => sim.floats[sim.seat * RUNNER_STRIDE + at]!;
  const speed = (): number => Math.hypot(own(Runner.vel), own(Runner.vel + 2));
  const onWall = (): boolean =>
    own(Runner.move) === Move.wallLeft || own(Runner.move) === Move.wallRight;
  /** Others are about. The sim does not say it before the next frame. */
  let crowd = true;
  const alone = (): void => {
    if (crowd) match(0, 1);
    crowd = false;
  };
  const running = during(0.8);
  const sliding = during(0.35);
  const wall = during(0.6);
  let yaw = 0;
  let turned = 0;
  let walled = false;
  let charged = false;
  const hunt = (): void => {
    crowd = true;
    match(TAG_BOTS, TAG_SEED);
  };

  return [
    {
      title: "Run",
      say: "Hold {forward} to run.",
      hint: "Keep running and you keep your speed.",
      begin: alone,
      done: (dt) => running(dt, speed() > 5),
    },
    {
      title: "Look around",
      say: {
        keys: "Move the {look}: you run where you look.",
        pad: "Turn with the {look}: you run where you look.",
        touch: "{look} beside the stick to turn: you run where you look.",
      },
      hint: "Click into the courtyard first, so that the game gets the mouse.",
      begin() {
        alone();
        turned = 0;
        ({ yaw } = look);
      },
      done() {
        turned += Math.abs(look.yaw - yaw);
        ({ yaw } = look);
        return turned / 2;
      },
    },
    {
      title: "Jump",
      say: "Press {jump}.",
      begin: alone,
      done: () => own(Runner.move) === Move.air && own(Runner.vel + 1) > 3,
    },
    {
      title: "Slide",
      say: "Run, then hold {crouch}. You slide and get faster for a moment.",
      hint: "You need full speed first. Downhill you slide on and on.",
      begin: alone,
      done: (dt) => sliding(dt, own(Runner.move) === Move.slide),
    },
    {
      title: "Wall-run",
      say: "Run along the marked wall, close beside it, and press {jump}. Keep holding {forward}: you run on the wall.",
      hint: "Not straight at the wall: along it, with full speed.",
      goal: { name: "Wall", at: [24, 4.6, -1] },
      begin: alone,
      done: (dt) => wall(dt, onWall()),
    },
    {
      title: "Wall-kick",
      say: "Run on the wall again, and there press {jump} once more. The kick throws you off, far and high.",
      hint: "One press to get on the wall, let go, one more to leave it.",
      goal: { name: "Wall", at: [24, 4.6, -1] },
      begin() {
        alone();
        walled = false;
      },
      done() {
        // Out from the wall and on along it is faster than any run, and slower than a lunge.
        const now = speed();
        if (walled && own(Runner.move) === Move.air && now > 8.8 && now < 12) return 1;
        walled = onWall();
        return walled ? 0.5 : 0;
      },
    },
    {
      title: "Pull yourself up",
      say: "Jump at the marked block and keep holding {forward}: you climb onto it. That is the way to the balconies.",
      hint: "Run straight at it and press {jump} just before it.",
      goal: { name: "Block", at: [20.5, 4.9, -6] },
      begin: alone,
      done: () => own(Runner.move) === Move.mantle,
    },
    {
      title: "Lunge",
      say: "Press {lunge}. You leap forward and reach further. It needs 4 seconds to charge: the ring in the middle shows it.",
      begin() {
        alone();
        charged = own(Runner.lunge) >= 1;
      },
      done() {
        const ready = own(Runner.lunge) >= 1;
        const now = charged && !ready;
        charged = ready;
        return now;
      },
    },
    {
      title: "Tag somebody",
      say: "Now you are It, and these three run from you. Touch one of them to pass it on. {lunge} reaches further.",
      hint: "The arrow points to the nearest one. You are a little faster than they are: cut corners.",
      begin: hunt,
      done() {
        const phase = sim.words[Match.phase]!;
        // The time was up: once more.
        if (phase === Phase.results) hunt();
        return phase === Phase.playing && (sim.words[Match.hunters]! & (1 << sim.seat)) === 0;
      },
    },
  ];
}

const MODES_TOLD =
  "In Hot Potato, whoever is It for the shortest time wins. In Floor is Lava the ground burns, and who is tagged hunts too.";

/** Points at a place in the courtyard, in the clothes of the name tags. */
function createSign(root: HTMLElement) {
  const node = root.ownerDocument.createElement("div");
  node.className = "mark goal";
  node.hidden = true;
  node.innerHTML = '<i></i><span class="plate"><b></b><small></small></span>';
  root.querySelector(".hud .marks")?.append(node);
  const name = node.querySelector("b")!;
  const far = node.querySelector("small")!;
  const arrow = node.querySelector("i")!;
  const projector = createProjector();
  let shown: Goal | undefined;
  let metres = -1;
  return {
    update(camera: Camera, goal: Goal | undefined): void {
      if (goal !== shown) {
        shown = goal;
        node.hidden = !goal;
        name.textContent = goal?.name ?? "";
      }
      if (!goal) return;
      const [x, y, z] = goal.at;
      const w = window.innerWidth;
      const h = window.innerHeight;
      projector.view(camera, w, h);
      projector.point(x, y, z, 44);
      const { off } = projector;
      node.classList.toggle("off", off);
      node.classList.toggle("left", off && projector.x < w * 0.2);
      node.classList.toggle("right", off && projector.x > w * 0.8);
      node.classList.toggle("low", off && projector.y > h * 0.8);
      const to = root.classList.contains("touching")
        ? clearOfThumbs(projector.x, projector.y, w, h)
        : projector.y;
      node.style.transform = `translate(${projector.x}px, ${to}px)`;
      if (off) arrow.style.transform = `rotate(${projector.angle}deg)`;
      const now = Math.round(Math.hypot(x - camera.position[0]!, z - camera.position[2]!));
      if (now !== metres) far.textContent = `${(metres = now)} m`;
    },
    destroy: () => node.remove(),
  };
}

export interface Lesson {
  /** Once a frame while the menu is closed. */
  update(dt: number, camera: Camera): void;
  hide(on: boolean): void;
  destroy(): void;
}

export function createLesson(
  root: HTMLElement,
  sim: Sim,
  look: Look,
  devices: Devices,
  bindings: Readonly<Bindings>,
  on: { match(bots: number, seed: number): void; play(): void; leave(): void },
): Lesson {
  const caps: Record<string, Cap> = { look: LOOK };
  for (const action of Object.keys(bindings) as Action[]) {
    caps[action] = {
      ...cap(action, bindings),
      down: () => held(devices.keys, look.buttons, bindings[action]),
    };
  }
  const steps = lessonSteps(sim, look, on.match);
  const coach: Coach = createCoach(root, {
    game: "tag",
    caps,
    steps,
    end: { keys: `${MODES_TOLD} {pause} pauses, ? shows all keys.`, touch: MODES_TOLD },
    play: { text: "Play a round", run: on.play },
    leave: on.leave,
  });
  const sign = createSign(root);
  return {
    update(dt, camera) {
      coach.element.classList.toggle("locked", look.locked);
      coach.update(dt);
      sign.update(camera, steps[coach.at]?.goal);
    },
    hide: (away) => (coach.element.hidden = away),
    destroy() {
      coach.destroy();
      sign.destroy();
    },
  };
}
