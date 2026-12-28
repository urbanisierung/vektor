/** From the finished scene to the first picture: shaders, then the light. Seconds on a first visit. */
import type { Engine } from "@vektor/engine";
import { noteStarted } from "./comeback";
import { endStart, startPhase } from "./start";

const frame = (): Promise<false> => new Promise((done) => requestAnimationFrame(() => done(false)));
/** Milliseconds after which the picture is shown though some shadows or reflections are still missing. */
const LONGEST = 6000;

/**
 * Before the first frame. `update` moves menus and loading on, without time passing in the game: a speed test has none.
 * A game with a loading picture keeps that (`GameFrame.drawn`) under the bar that says what we are waiting for.
 */
export async function whenReady(engine: Engine, update?: () => void): Promise<void> {
  startPhase("compile");
  // Once before: it sets the light, and that decides what is needed.
  update?.();
  const over = engine.ready().then(() => true);
  while (!(await Promise.race([over, frame()]))) {
    // Nothing can be made for a device that is lost.
    if (engine.busy) continue;
    update?.();
    // What the game writes to buffers waits until something is submitted.
    engine.context.device.queue.submit([]);
  }
  startPhase("light");
  // Lamps throw their shadows one after the other: nobody should see the light come through the walls until then.
  const canvas = document.getElementById("view");
  if (canvas) canvas.style.opacity = "0";
  const begun = performance.now();
  while (engine.unfinished && performance.now() - begun < LONGEST) {
    if (!engine.busy) {
      update?.();
      engine.render(0);
    }
    await frame();
  }
  if (canvas) canvas.style.opacity = "";
  noteStarted();
  endStart();
}
