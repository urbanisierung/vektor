/**
 * The last line against a computer that stands still: when the GPU falls far behind although it only gets a little at a
 * time, the game stops asking it for anything and asks the player instead.
 */
import type { Engine } from "@vektor/engine";
import { noteTooHeavy } from "./comeback";
import { addressWith, askPlayer, stopGame } from "./start";

/** Milliseconds for one piece of work: while loading, a driver may compile meanwhile. */
const LATE = { loading: 6000, playing: 3000 };
/** Milliseconds for a frame, for so long. */
const SLOW = 700;
const PATIENCE = 4000;
const EVERY = 250;

export type Watched = Pick<Engine, "late" | "took" | "hold">;

/** Returns what says, asked again and again, whether the GPU has been too slow for too long. */
export function createWatch(engine: Pick<Watched, "late" | "took">) {
  let slowSince: number | undefined;
  return (now: number, loading: boolean): boolean => {
    if (engine.late > (loading ? LATE.loading : LATE.playing)) return true;
    // The first pictures bring shadows and reflections with them.
    if (loading || !(engine.took > SLOW && engine.took < Infinity)) slowSince = undefined;
    else slowSince ??= now;
    return slowSince !== undefined && now - slowSince > PATIENCE;
  };
}

let engine: Watched | undefined;
let timer: ReturnType<typeof setInterval> | undefined;

/** `loading`: whether the game is still being loaded. Follows the engine of the last call. */
export function guard(made: Watched, loading: () => boolean): void {
  engine = made;
  // A test browser draws in software, seconds a frame, and nobody is there to answer.
  if (navigator.webdriver && !new URLSearchParams(location.search).has("guard")) return;
  clearInterval(timer);
  const watch = createWatch(made);
  timer = setInterval(() => {
    // A page in the background gets no answers.
    if (document.hidden || !watch(performance.now(), loading())) return;
    clearInterval(timer);
    engine!.hold(true);
    askPlayer(
      "This game is too heavy for this computer",
      [
        "It is on hold, so that everything else on your computer stays usable.",
        "If your computer is a fast one, look whether hardware acceleration is switched on in the browser's settings.",
      ],
      [
        {
          label: "Go on with simpler graphics",
          act() {
            noteTooHeavy();
            location.replace(addressWith(location.search));
          },
        },
        { label: "Go on as it is", act: () => engine!.hold(false) },
        { label: "Stop the game", act: stopGame },
      ],
    );
  }, EVERY);
}
