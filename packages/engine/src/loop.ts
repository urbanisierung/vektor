/** Frames for a page: size of the picture, time between frames, resolution that follows the GPU. */
import type { Engine } from "./api";
import { isPhone } from "./phone";
import { createFrameCap, createResolution, displayInterval } from "./resolution";

export * from "./resolution";

export interface LoopOptions {
  /** Pixels of the picture per CSS pixel. Default: the display's, at most 2, on phones 1.5. */
  pixelRatio?: number;
  /** Lowers `quality.renderScale` while the GPU is too slow, and raises it back. Default true. */
  adaptive?: boolean;
  /** Seconds that a frame lasts at most for `update`, however long the tab was hidden. Default 0.1. */
  longest?: number;
}

export interface Loop {
  /** Ends it. The engine stays: `Engine.destroy` is yours to call. */
  stop(): void;
}

/**
 * Keeps the picture as large as the canvas is on the page, and calls `update` and `Engine.render` for every frame. The
 * canvas needs a size from CSS. `dt` and `time` are seconds.
 */
export function startLoop(
  engine: Engine,
  canvas: HTMLCanvasElement,
  update: (dt: number, time: number) => void,
  { pixelRatio, adaptive = true, longest = 0.1 }: LoopOptions = {},
): Loop {
  const phone = isPhone();
  let request = 0;
  let stopped = false;
  let sized = false;
  const fit = (): void => {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return; // not shown
    const ratio = pixelRatio ?? Math.min(devicePixelRatio, phone ? 1.5 : 2);
    const width = Math.round(clientWidth * ratio);
    const height = Math.round(clientHeight * ratio);
    if (width === canvas.width && height === canvas.height && sized) return;
    sized = true;
    engine.resize(width, height);
    if (canvas.clientWidth !== clientWidth || canvas.clientHeight !== clientHeight) {
      loop.stop();
      throw new Error("The canvas grows with its picture: give it a width and a height in CSS.");
    }
  };
  const observer = new ResizeObserver(fit);
  const loop: Loop = {
    stop() {
      stopped = true;
      cancelAnimationFrame(request);
      observer.disconnect();
    },
  };
  fit();
  observer.observe(canvas);

  const run = (interval: number): void => {
    if (stopped) return;
    const resolution = adaptive
      ? createResolution(engine.context.quality.renderScale, engine.setRenderScale, interval)
      : undefined;
    let last = performance.now();
    let time = 0;
    const draws = createFrameCap(phone, last);
    const frame = (now: number): void => {
      request = requestAnimationFrame(frame);
      if (engine.busy || !draws(now)) return;
      // The first frame can carry a time from before the loop was started.
      const dt = Math.min(Math.max(now - last, 0) / 1000, longest);
      last = now;
      time += dt;
      update(dt, time);
      if (stopped) return;
      engine.render(dt);
      resolution?.update(dt, engine.stats.gpu, engine.stats.gpuSpan);
    };
    request = requestAnimationFrame(frame);
  };
  const begin = async (): Promise<void> => {
    await engine.ready();
    // An idle page shows how fast the display is, a busy one does not.
    run(adaptive ? Math.max(await displayInterval(), phone ? 1 / 60 : 0) : 0);
  };
  void begin();
  return loop;
}
