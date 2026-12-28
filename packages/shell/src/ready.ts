/** What a visitor sees while the graphics are being compiled, seconds on a first visit. */
import type { Engine } from "@vektor/engine";

const SHORT = 400; // milliseconds nobody needs an explanation for
const frame = (): Promise<false> => new Promise((done) => requestAnimationFrame(() => done(false)));

/**
 * Before the first frame. `update` moves menus and loading on, without time passing in the game: a speed test has none.
 * A game with a loading picture keeps that (`GameFrame.drawn`), in the others a line says what we are waiting for.
 */
export async function whenReady(engine: Engine, update?: () => void): Promise<void> {
  // Once before: it sets the light, and that decides what is needed.
  update?.();
  const over = engine.ready().then(() => true);
  const note = document.createElement("div");
  note.setAttribute("role", "status");
  note.style.cssText =
    "position:fixed;z-index:30;left:50%;bottom:1.5rem;transform:translateX(-50%);padding:0.3rem 0.8rem;" +
    "border-radius:4px;background:rgb(5 8 12 / 82%);color:#eef3f8;font:14px/1.5 system-ui,sans-serif";
  const said = setTimeout(() => {
    if (document.getElementById("loading")) return;
    document.body.append(note);
    note.textContent = "Preparing the graphics";
  }, SHORT);
  while (!(await Promise.race([over, frame()]))) {
    update?.();
    // What the game writes to buffers waits until something is submitted.
    engine.context.device.queue.submit([]);
  }
  clearTimeout(said);
  note.remove();
}
