/** Everything around the race: the display and the menus. Cameras and driving are feel/, sound is sound/. */
import { Car, CAR_STRIDE, Own, OWN_AT, Phase, Word } from "@vektor/formula-wasm";
import type { Part, Stage } from "../part";
import { createFlow, type Flow } from "./flow";
import { createHud } from "./hud";
import { createInput } from "./input";
import { createStore } from "./store";
import type { Finisher, Settings } from "./types";

export function createPlay(stage: Stage): Part {
  const { sim, desk, view, session, still } = stage;
  const root = document.getElementById("hud")!;
  const hud = createHud(stage, root);
  const store = createStore();
  let settings: Settings = store.settings;
  let flow: Flow | null = null;
  let input: ReturnType<typeof createInput> | null = null;

  // A still has no menu, and takes what its address says.
  if (!still) {
    flow = createFlow({
      desk,
      session,
      store,
      root,
      changed(next) {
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
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) menus.pause();
    });
  }

  let phase = -1;
  let best = 0;
  const flag = (): void => {
    const { floats, words } = sim;
    const order: Finisher[] = [];
    for (let i = 0; i < words[Word.count]!; i++) {
      const at = words[Word.order + i]!;
      order.push({ car: at, time: floats[at * CAR_STRIDE + Car.finish]! });
    }
    flow!.finished(order, words[Word.own]!, floats[OWN_AT + Own.best]!);
  };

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
        if (words[Word.phase] !== phase) {
          phase = words[Word.phase]!;
          if (phase === Phase.finished) flag();
        }
        hud.show(!flow.open);
      }
      hud.update(dt, settings);
    },
  };
}
