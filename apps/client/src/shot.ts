import type { Engine } from "@vektor/engine";
import { packInput, type Sim, TICK_HZ } from "@vektor/sim-wasm";

/**
 * Deterministic still for scripts/shot.mjs: `?shot=<view>&ticks=<n>&steer=&throttle=&buttons=&settle=`.
 * `eye=x,y,z&at=x,y,z` looks from anywhere, whatever the view. `shot=front,rear` takes several views of
 * the same moment in one load.
 * Runs `ticks` ticks with constant input, one frame each, then holds. Same URL, same picture.
 */
export interface Shot {
  view: string;
  ticks: number;
  input: number;
  /** Frames rendered at the end; raise it when a temporal effect needs longer to settle. */
  settle: number;
  pose: readonly number[] | undefined;
}

/** Eye and target. `chase` keeps the game camera. */
export const VIEWS: Record<string, readonly [number, number, number, number, number, number]> = {
  hall: [-29, 1.7, 1, 10, 1, -2],
  ramp: [-22, 1.6, 5, 4, 1.9, 13],
  roof: [-27, 13.5, 17, 6, 10, -4],
  // Close-ups of the local car on its start slot: use with `throttle=0&steer=0`.
  front: [-16.6, 1.25, -1.6, -19.9, 0.55, 2.6],
  rear: [-23.2, 1.3, 7.4, -20.1, 0.6, 3.4],
  side: [-14.6, 0.9, 3, -20, 0.6, 3],
  nose: [-18.1, 1.0, -1.1, -20, 0.52, 1.9],
  tail: [-21.9, 1.05, 7.2, -20, 0.55, 4.4],
  wheel: [-17.5, 0.7, 1.2, -19.3, 0.42, 1.9],
};

export function shotFrom(params: URLSearchParams): Shot | null {
  const view = params.get("shot")?.split(",")[0];
  if (view === undefined) return null;
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const free = `${params.get("eye")},${params.get("at")}`.split(",").map(Number);
  return {
    pose: free.length === 6 && free.every(Number.isFinite) ? free : VIEWS[view],
    view: view || "chase",
    ticks: n("ticks", 90),
    input: packInput(n("steer", 0.3), n("throttle", 1), 0, n("buttons", 0)),
    settle: n("settle", 8),
  };
}

export async function shoot(
  shot: Shot,
  engine: Engine,
  sim: Sim,
  advance: (dt: number, ticks: number, alpha: number) => void,
): Promise<void> {
  let { pose } = shot;
  const place = (): void => {
    if (!pose) return;
    engine.camera.position.set(pose.slice(0, 3));
    engine.camera.target.set(pose.slice(3));
  };
  sim.setInput(shot.input);
  await engine.ready();
  for (let i = 0; i < shot.ticks; i++) {
    advance(1 / TICK_HZ, 1, 1);
    place();
    // Software rendering is slow: draw only the frames that can still influence the last one.
    if (i >= shot.ticks - shot.settle) {
      engine.render(1 / TICK_HZ);
      await engine.context.device.queue.onSubmittedWorkDone();
    }
  }
  const { dataset } = document.documentElement;
  const more = new URLSearchParams(location.search).get("shot")?.split(",").slice(1) ?? [];
  dataset["shot"] = "ready";
  for (const view of more) {
    // The script asks for the next view by clearing the mark.
    while (dataset["shot"]) await new Promise((done) => setTimeout(done, 50));
    pose = VIEWS[view];
    place();
    // The world stands still, so particles and rain hold too.
    for (let i = 0; i < shot.settle; i++) {
      engine.render(0);
      await engine.context.device.queue.onSubmittedWorkDone();
    }
    dataset["shot"] = "ready";
  }
}
