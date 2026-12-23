/** The props of a running game. They appear when their worker has made them, some frames after the start. */
import type { Engine } from "@vektor/engine";
import type { Painted, Painter } from "./painter";
import type { Answer, Ask } from "./worker";
import { createPropsWorld, type PropsWorld } from "./world";

export type PropsWorker = Pick<Worker, "postMessage" | "addEventListener">;

const start = (): PropsWorker =>
  new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

export function startProps(engine: Engine, worker: PropsWorker = start()): PropsWorld {
  let world: PropsWorld | null = null;
  let here: ReadonlySet<string> = new Set();
  const waiting: ((source: Painted) => void)[] = [];
  const painter: Painter = (index, width, height, time, done) => {
    waiting.push(done);
    const ask: Ask = { index, width, height, time };
    worker.postMessage(ask, []);
  };
  worker.addEventListener("message", ({ data }: MessageEvent<Answer>) => {
    if ("plan" in data) {
      world = createPropsWorld(engine, data.plan, painter);
      world.show(here);
      return;
    }
    waiting.shift()!(data.picture);
    data.picture.close();
  });
  // The game goes on without them, so this only says why the building is empty.
  worker.addEventListener("error", (e) => console.error(`The props' worker failed: ${e.message}`));
  return {
    update: (dt, eye, look) => world?.update(dt, eye, look),
    show(from) {
      here = from;
      world?.show(from);
    },
    inspect: (eye, look) => world?.inspect(eye, look) ?? null,
  };
}
