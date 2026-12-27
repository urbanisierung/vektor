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

  const fit = (): void => {
    const sharp = Math.min(devicePixelRatio, 1.5);
    engine.resize(
      Math.round(canvas.clientWidth * sharp),
      Math.round(canvas.clientHeight * sharp),
    );
  };
  new ResizeObserver(fit).observe(canvas);
  fit();

  let around = 0;
  let above = 0;
  canvas.addEventListener("pointermove", (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    around += e.movementX * 0.005;
    above = Math.min(0.6, Math.max(-0.12, above + e.movementY * 0.003));
  });
  canvas.addEventListener("pointerdown", (e) => canvas.setPointerCapture(e.pointerId));

  let seen = true;
  new IntersectionObserver(([entry]) => (seen = entry!.isIntersecting)).observe(canvas);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 0;
  let last = performance.now();
  await new Promise<void>((drawn) => {
    const frame = (now: number): void => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!seen) return;
      if (!still) time += dt;
      scene.turn(time);
      scene.look(canvas.clientWidth / canvas.clientHeight, around, above);
      engine.render(dt);
      drawn();
    };
    requestAnimationFrame(frame);
  });
  await engine.context.device.queue.onSubmittedWorkDone();
  return scene;
}
