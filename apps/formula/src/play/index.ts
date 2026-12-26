/** Everything around the race: the display and the menus. Cameras and driving are feel/, sound is sound/. */
import { createDevices } from "@vektor/engine";
import { Car, CAR_STRIDE, Own, OWN_AT, Phase, pitOf, Word } from "@vektor/formula-wasm";
import { createTape } from "@vektor/formula-wasm/tape";
import type { Part, Stage } from "../part";
import { music, setVolumes } from "../sound";
import { createFinish, createFlow, type Flow } from "./flow";
import { createHud } from "./hud";
import { createInput } from "./input";
import { createGhost, createStore } from "./store";
import type { Finisher, Settings } from "./types";

/** Back / Select: the gamepad's button that driving leaves free. F on the keys. */
const BOX_BUTTON = 8;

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
        view.calm = next.calm;
        if (!stage.params.has("camera")) view.camera = next.camera;
      },
    });
    const menus = flow;
    input = createInput({
      onNav: (n) => menus.nav(n),
      onPause: () => menus.pause(),
      onRecover: () => desk.recover(),
      menuOpen: () => menus.open,
    });
    // How to drive goes on with Enter; in a menu, input.ts has the keys.
    addEventListener("keydown", (e) => {
      if (e.code === "Enter" && !e.repeat && !menus.open) menus.nav("ok");
      if (e.code === "KeyF" && !e.repeat && !menus.open) menus.box();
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
      }
      hud.update(dt, settings);
    },
  };
}
