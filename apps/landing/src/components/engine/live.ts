import { type Loop, startLoop } from "@vektor/engine/loop";
import type { Scene } from "../../engine/scene";

export interface Live {
  setHour(hour: number): void;
}

/** Runs the scene in `canvas`: it draws only while it is in view, and a drag turns the view. */
export async function goLive(
  canvas: HTMLCanvasElement,
  hour: number,
  onLost: () => void,
): Promise<Live> {
  const { createScene } = await import("../../engine/scene");
  const scene: Scene = await createScene(canvas, onLost);
  const { engine } = scene;
  scene.setHour(hour);

  let around = 0;
  let above = 0;
  canvas.addEventListener("pointermove", (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    around += e.movementX * 0.005;
    above = Math.min(0.6, Math.max(-0.12, above + e.movementY * 0.003));
  });
  canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));

  // Reduced motion: the rings stand still, the view still turns by hand.
  const pace = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1;
  let time = 0;
  const { promise: drawn, resolve } = Promise.withResolvers<void>();
  const update = (dt: number): void => {
    time += dt * pace;
    scene.turn(time);
    scene.look(canvas.clientWidth / canvas.clientHeight, around, above);
    resolve();
  };
  const start = (): Loop =>
    startLoop(engine, canvas, update, { pixelRatio: Math.min(devicePixelRatio, 1.5) });
  let loop: Loop | null = start();
  new IntersectionObserver((entries) => {
    const seen = entries.at(-1)!.isIntersecting;
    if (seen) loop ??= start();
    else {
      loop?.stop();
      loop = null;
    }
  }).observe(canvas);
  // The still stays until there is a picture to take its place.
  await drawn;
  await new Promise(requestAnimationFrame);
  await engine.context.device.queue.onSubmittedWorkDone();
  return scene;
}
