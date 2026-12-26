/** Everything around the race: the display and the menus. Cameras and driving are feel/, sound is sound/. */
import { createDevices } from "@vektor/engine";
import { Car, CAR_STRIDE, Own, OWN_AT, Phase, Pit, pitOf, Word } from "@vektor/formula-wasm";
import { createTape } from "@vektor/formula-wasm/tape";
import type { Part, Stage } from "../part";
import { music, setVolumes } from "../sound";
import { createFinish, createFlow, type Flow } from "./flow";
import { createHud } from "./hud";
import { createInput, createStuck } from "./input";
import { createGhost, createStore } from "./store";
import type { Finisher, Settings } from "./types";

/** D-pad up: driving has all others of the gamepad (feel/controls.ts), and input.ts the one below. F on the keys. */
const BOX_BUTTON = 12;

export function createPlay(stage: Stage): Part {
  const { sim, desk, view, session, still } = stage;
  const root = document.getElementById("hud")!;
  const hud = createHud(stage, root);
  const store = createStore();
  let settings: Settings = store.settings;
  let flow: Flow | null = null;
  let input: ReturnType<typeof createInput> | null = null;
  let ghost: ReturnType<typeof createGhost> | null = null;
  let devices: ReturnType<typeof createDevices> | null = null;
  let boxHeld = false;
  let canBox = false;
  const standing = createStuck();
  let stuck = false;

  // A still has no menu, and takes what its address says.
  if (!still) {
    flow = createFlow({
      desk,
      session,
      store,
      root,
      music,
      pit: () => pitOf(sim.words[Word.status + sim.words[Word.own]!]!),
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
    input = createInput({
      onNav: (n) => menus.nav(n),
      onPause: () => menus.pause(),
      onRecover: () => desk.recover(),
      onBox: () => menus.box(),
      menuOpen: () => menus.open,
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) menus.pause();
    });
    devices = createDevices();
    ghost = createGhost(createTape(sim, stage.road.length), store, stage.track);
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
    flow!.finished(order, words[Word.own]!, floats[OWN_AT + Own.best]!);
  };

  const finish = createFinish(() => desk.settle(), flag);

  return {
    update(dt) {
      const { floats, words } = sim;
      input?.poll();
      view.car = words[Word.own]!;
      if (flow) {
        flow.update(dt);
        // Only a clean lap moves the best one.
        const lap = floats[OWN_AT + Own.best]!;
        if (lap !== best) {
          best = lap;
          if (lap > 0) flow.lap(lap);
        }
        finish(words[Word.phase]!);
        ghost?.(view, words[Word.phase] === Phase.trial, floats[OWN_AT + Own.lap]!);
        const held = devices?.gamepad()?.buttons[BOX_BUTTON]?.pressed ?? false;
        if (held && !boxHeld) flow.box();
        boxHeld = held;
        hud.show(!flow.open);
        const phase = words[Word.phase]!;
        const me = words[Word.own]!;
        const racing =
          !session.paused &&
          (phase === Phase.race || phase === Phase.trial || phase === Phase.qualify) &&
          pitOf(words[Word.status + me]!) < Pit.in &&
          floats[OWN_AT + Own.time]! > 5;
        const stands = standing(dt, racing, floats[me * CAR_STRIDE + Car.speed]!);
        if (stands !== stuck) root.classList.toggle("stuck", (stuck = stands));
        if (flow.canBox !== canBox) root.classList.toggle("boxes", (canBox = flow.canBox));
      }
      hud.update(dt, settings);
    },
  };
}
