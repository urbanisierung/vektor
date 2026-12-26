import type { Engine } from "@vektor/engine";
import { openDesk, openRoad, Prop, USUAL_HELP } from "@vektor/formula-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { createCars } from "./cars";
import { CAMERAS, createFeel } from "./feel";
import { createLand } from "./land";
import type { Part, Stage } from "./part";
import { createPlay } from "./play";
import { createRoad } from "./road";
import { createSky } from "./sky";
import { createSound } from "./sound";
import { loadSurfaces } from "./surfaces";
import { createVenue } from "./venue";

/** Folders under public/, in the order of `FACTS` in crates/formula/src/track.rs. */
const TRACKS = ["spielberg"] as const;

/**
 * For stills: `?shot=own&ticks=900&camera=cockpit`, the computer drives; with `hands`, `x`, `y` and `buttons` do. `laps`, `place`, `rivals`, `level`, `seed`; `trial`: alone, `qualify`.
 * `sky=1..3` a weather plan, `compound=0..4`, and to look at: `wear=0.8`, `wing=0.6` (broken), `yellow=5` (a post), `blue`, `out=3` (a car). The player's: `team`, `number`, `helmet`.
 */
export function stage(sim: Sim, params: URLSearchParams): void {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, n("track", 0), n("seed", 1));
  desk.help(n("help", USUAL_HELP));
  desk.wet(n("wet", 0));
  if (params.has("sky")) desk.sky(n("sky", 0));
  desk.setup(n("compound", 1), 0);
  if (params.has("trial")) desk.trial();
  else if (params.has("qualify")) desk.qualify(n("rivals", 19), n("level", 0.25));
  else desk.race(n("laps", 3), n("place", 9), n("rivals", 19), n("level", 0.25));
  for (const [name, kind] of Object.entries(Prop))
    if (params.has(name)) desk.prop(kind, n(name, 1));
  desk.autopilot((params.has("shot") && !params.has("hands")) || params.has("auto"));
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const test = params.has("bench") ? await import("./bench") : undefined;
  test?.prepare(params);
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
      team: Number(params.get("team") ?? 0),
      number: Number(params.get("number") ?? 0),
      helmet: Number(params.get("helmet") ?? -1),
      back: false,
      delta: 0,
      ghost: null,
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      line: params.has("line"),
    },
    ground: null,
    mood: { name: "evening", lamps: 0 },
  };
  await loadSurfaces(engine, Number(params.get("texels")));
  const feel = createFeel(all);
  const bench = test?.createBench(engine, all);
  // Play says which car, feel puts the camera there; others ask where it stands.
  const parts: Part[] = [
    createPlay(all),
    feel,
    ...(bench ? [bench.part] : []),
    createSky(all),
    createRoad(all),
    await createLand(all),
    await createVenue(all),
    createCars(all),
    // Last: it hears from where the camera stands.
    createSound(all),
  ];
  if (bench) {
    // The test begins when everything that its first picture shows is there.
    bench.part.update(0, 0, 0);
    await Promise.all(parts.map((part) => part.settle?.()));
    bench.begin();
  }
  if (!still) session.paused = false;
  return {
    controls: feel.controls,
    bench: bench?.overlay,
    async settle() {
      await Promise.all(parts.map((part) => part.settle?.()));
    },
    update({ dt, time, cues }) {
      for (const part of parts) part.update(dt, time, cues);
    },
  };
}
