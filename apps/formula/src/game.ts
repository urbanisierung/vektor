import type { Engine } from "@vektor/engine";
import { openDesk, openRoad, USUAL_HELP } from "@vektor/formula-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCars } from "./cars";
import { CAMERAS, createFeel } from "./feel";
import { createLand } from "./land";
import type { Part, Stage } from "./part";
import { createPlay } from "./play";
import { createRoad } from "./road";
import { createSky } from "./sky";
import { loadSurfaces } from "./surfaces";

/** Folders under public/, in the order of `FACTS` in crates/formula/src/track.rs. */
const TRACKS = ["spielberg"] as const;

/**
 * For stills: `?shot=own&ticks=900&camera=cockpit`, the computer drives. `laps`, `place`, `rivals`, `level`, `seed`; `trial`: alone.
 */
export function stage(sim: Sim, params: URLSearchParams): void {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, n("track", 0), n("seed", 1));
  desk.help(n("help", USUAL_HELP));
  desk.wet(n("wet", 0));
  if (params.has("trial")) desk.trial();
  else desk.race(n("laps", 3), n("place", 9), n("rivals", 19), n("level", 0.6));
  desk.autopilot(params.has("shot") || params.has("auto"));
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const track = Number(params.get("track") ?? 0);
  if (!still) stage(sim, params);
  const all: Stage = {
    engine,
    sim,
    session,
    still,
    params,
    road: openRoad(sim, track),
    desk: openDesk(sim),
    track: TRACKS[track] ?? TRACKS[0],
    view: {
      camera: CAMERAS.find((it) => it === params.get("camera")) ?? "chase",
      car: 0,
      back: false,
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
    },
  };
  await loadSurfaces(engine, Number(params.get("texels")));
  const feel = createFeel(all);
  // Play says which car, feel puts the camera there; others ask where it stands.
  const parts: Part[] = [
    createPlay(all),
    feel,
    createSky(all),
    createRoad(all),
    await createLand(all),
    createCars(all),
  ];
  if (!still) session.paused = false;
  return {
    controls: feel.controls,
    async settle() {
      await Promise.all(parts.map((part) => part.settle?.()));
    },
    update({ dt, time, cues }) {
      for (const part of parts) part.update(dt, time, cues);
    },
  };
}
