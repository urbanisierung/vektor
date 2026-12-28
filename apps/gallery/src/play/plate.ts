/**
 * The scan itself over the painting, for phones. Their 3D picture has a few hundred lines, for its memory, and no
 * painting can be sharp in it; a plain canvas over it has all the pixels of the screen. It moves with the camera, which
 * looks straight at the wall meanwhile.
 */
import { createCloseUp, type Limits, type Plan } from "../art/detail";
import type { Closer } from "./closer";

/** Pixels that it may take, 4 bytes each: three quarters of all that a phone's screen has, at most. */
const LIMITS: Limits = { budget: 2.6e6, piece: Infinity, kept: 0, grid: [1, 1] };

export function createPlate(view: HTMLCanvasElement) {
  // Clips it: what reaches beyond the screen makes a phone show the whole page smaller.
  const frame = document.createElement("div");
  frame.className = "plate";
  view.after(frame);
  let canvas: HTMLCanvasElement | null = null;
  let part: Plan["window"] = [0, 0, 1, 1];
  const remove = (): void => {
    if (!canvas) return;
    canvas.remove();
    canvas.width = 0; // gives its memory back at once
    canvas = null;
  };
  const closeUp = createCloseUp<HTMLCanvasElement>({
    limits: () => LIMITS,
    create: (width, height) => Object.assign(document.createElement("canvas"), { width, height }),
    put({ window }, [made]) {
      const first = !canvas;
      remove();
      canvas = made!;
      // The shell makes every canvas as large as the screen.
      canvas.style.width = `${canvas.width}px`;
      canvas.style.height = `${canvas.height}px`;
      canvas.className = first ? "comes" : "";
      part = window;
      frame.append(canvas);
    },
    clear: remove,
  });
  return {
    get shown() {
      return closeUp.shown;
    },
    /** Once per frame, after the closer look's `apply`. Only for a work with a `front`. */
    update(dt: number, closer: Closer, fov: number): void {
      const { clientWidth: w, clientHeight: h } = view;
      const { stop } = closer;
      const over = stop?.front !== undefined;
      closeUp.update(dt, over ? closer.view(fov, w / h, h * Math.min(3, devicePixelRatio)) : null);
      if (!canvas || !over) return;
      // On its way there the camera sees the wall from the side.
      canvas.style.visibility = closer.near === 1 ? "visible" : "hidden";
      const { x, y, width, height } = closer.place(fov, w, h);
      const [u0, v0, u1, v1] = part;
      canvas.style.transform =
        `translate(${x + u0 * width}px, ${y + v0 * height}px) ` +
        `scale(${((u1 - u0) * width) / canvas.width}, ${((v1 - v0) * height) / canvas.height})`;
    },
  };
}
