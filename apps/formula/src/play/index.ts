/** Everything around the race: the display and the menus. Cameras and driving are feel/, sound is sound/. */
import { createDevices } from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  Own,
  OWN_AT,
  Phase,
  Pit,
  pitOf,
  Session,
  Word,
} from "@vektor/formula-wasm";
import { createTape } from "@vektor/formula-wasm/tape";
import {
  type Coach,
  createKeysCard,
  deviceNow,
  type KeysCard,
  learned,
  wantsLesson,
} from "@vektor/shell";
import { CIRCUITS } from "../circuits";
import type { Part, Stage } from "../part";
import { music, setVolumes } from "../sound";
import { createFinish, createFlow, type Flow } from "./flow";
import { createHud } from "./hud";
import { createInput, createStuck } from "./input";
import { createLesson, keyGroups } from "./learn";
import { createGhost, createStore } from "./store";
import { arrival, travel } from "./travel";
import type { Finisher, Settings } from "./types";

/** D-pad up: driving has all others of the gamepad (feel/controls.ts), and input.ts the one below. F on the keys. */
const BOX_BUTTON = 12;

export function createPlay(stage: Stage): Part {
  const { sim, desk, view, session, still, show } = stage;
  const root = document.getElementById("hud")!;
  const hud = createHud(stage, root);
  const store = createStore();
  let settings: Settings = store.settings;
  let flow: Flow | null = null;
  let input: ReturnType<typeof createInput> | null = null;
  let ghost: ReturnType<typeof createGhost> | null = null;
  let devices: ReturnType<typeof createDevices> | null = null;
  let coach: Coach | null = null;
  let card: KeysCard | null = null;
  let greeted = learned("formula");
  let boxHeld = false;
  /** No menu was open in the last frame. */
  let bare = false;
  let canBox = false;
  const standing = createStuck();
  let stuck = false;

  // A still has no menu, and takes what its address says.
  if (!still) {
    devices = createDevices();
    const { keys } = devices;
    /** When the page of keys was opened. */
    let before = { open: false, paused: false };
    card = createKeysCard(root, {
      groups: keyGroups,
      changed(open) {
        if (open) before = { open: menus.open, paused: session.paused };
        // Hidden meanwhile, the page has opened the pause menu under it.
        if (open || before.open === menus.open) session.paused = open || before.paused;
      },
      learn: () => menus.learn(),
    });
    flow = createFlow({
      desk,
      track: CIRCUITS.indexOf(stage.circuit),
      travel,
      arrive: arrival(CIRCUITS.indexOf(stage.circuit)),
      session,
      store,
      root,
      music,
      pit: () => pitOf(sim.words[Word.status + sim.words[Word.own]!]!),
      show,
      keys: () => card!.show(true),
      lesson(on) {
        coach?.destroy();
        coach = null;
        view.learning = on;
        view.line = on || stage.params.has("line");
        root.classList.toggle("learning", on);
        if (!on) return;
        const { drill } = menus;
        coach = createLesson(
          root,
          { sim, road: stage.road, desk, hands: stage.hands, session: drill, keys },
          { play: menus.play, leave: menus.home },
        );
      },
      changed(next) {
        setVolumes({ master: next.volume });
        settings = next;
        view.team = next.team;
        view.number = next.number;
        view.helmet = next.helmet;
        view.calm = next.calm;
        if (!stage.params.has("camera")) view.camera = next.camera;
      },
    });
    const menus = flow;
    /** The race that nobody drives has the main menu for a pause. */
    const home = (): boolean => !menus.open && show!.watching && (menus.home(), true);
    input = createInput({
      onNav: (n) => show!.busy || home() || menus.nav(n),
      onPause: () => show!.busy || home() || menus.pause(),
      onRecover: () => show!.busy || desk.recover(),
      onBox: () => show!.busy || home() || menus.box(),
      menuOpen: () => menus.open && !show!.busy,
      covered: () => card!.open,
    });
    // Not the click that has just closed the menu.
    addEventListener("click", () => bare && home());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !show!.watching && !show!.busy) menus.pause();
    });
    ghost = createGhost(createTape(sim, stage.road.length), store, stage.circuit.folder);
    if (wantsLesson()) menus.learn();
  }

  let best = 0;
  const flag = (): void => {
    const { floats, words } = sim;
    const order: Finisher[] = [];
    for (let i = 0; i < words[Word.count]!; i++) {
      const at = words[Word.order + i]!;
      const o = at * CAR_STRIDE;
      order.push({
        car: at,
        time: floats[o + Car.finish]!,
        best: floats[o + Car.best]!,
        penalty: floats[o + Car.penalty]!,
      });
    }
    const own = words[Word.own]!;
    const lap = floats[OWN_AT + Own.best]!;
    const result = (): void => flow!.finished(order, own, lap);
    if (words[Word.session] === Session.race)
      show!.finale(
        order.map((f) => f.car),
        result,
      );
    else result();
  };

  const finish = createFinish(() => desk.settle(), flag);

  return {
    update(dt) {
      const { floats, words } = sim;
      input?.poll();
      view.car = words[Word.own]!;
      if (flow) {
        flow.update(dt);
        const driven = !show!.busy && !show!.watching;
        if (driven && !greeted && !flow.open) {
          greeted = true;
          const press = { keys: "P", pad: "Start", touch: "II" }[deviceNow()];
          if (!coach) flow.say(`New here? ${press}, then Learn to play`);
        }
        // Only a clean lap moves the best one.
        const lap = floats[OWN_AT + Own.best]!;
        if (driven && lap !== best) {
          best = lap;
          if (lap > 0) flow.lap(lap);
        }
        if (driven) finish(words[Word.phase]!);
        if (driven) ghost?.(view, words[Word.phase] === Phase.trial, floats[OWN_AT + Own.lap]!);
        const held = devices?.gamepad()?.buttons[BOX_BUTTON]?.pressed ?? false;
        if (held && !boxHeld && driven) flow.box();
        boxHeld = held;
        // Scenes and replays have the picture for themselves.
        bare = !flow.open;
        hud.show(bare && (view.air === "own" || view.air === "watch"));
        const phase = words[Word.phase]!;
        const me = words[Word.own]!;
        const racing =
          driven &&
          !session.paused &&
          (phase === Phase.race || phase === Phase.trial || phase === Phase.qualify) &&
          pitOf(words[Word.status + me]!) < Pit.in &&
          floats[OWN_AT + Own.time]! > 5;
        const stands = standing(dt, racing, floats[me * CAR_STRIDE + Car.speed]!);
        if (stands !== stuck) root.classList.toggle("stuck", (stuck = stands));
        if (flow.canBox !== canBox) root.classList.toggle("boxes", (canBox = flow.canBox));
      }
      hud.update(dt, settings);
      if (coach) {
        const covered = flow!.open || show!.busy;
        coach.element.hidden = covered;
        if (!covered && !session.paused) coach.update(dt);
      }
    },
  };
}
