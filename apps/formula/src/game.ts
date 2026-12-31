import type { Engine } from "@vektor/engine";
import { openDesk, openRoad, Prop, USUAL_HELP } from "@vektor/formula-wasm";
import { type GameParts, inTurn, type Session, type Sim } from "@vektor/shell";
import { createCars } from "./cars";
import { CIRCUITS } from "./circuits";
import { CAMERAS, createFeel } from "./feel";
import { createLand } from "./land";
import type { Part, Stage } from "./part";
import { createPlay } from "./play";
import { createRoad } from "./road";
import { createShow } from "./show";
import { createCrew } from "./show/crew";
import { createSky } from "./sky";
import { createSound } from "./sound";
import { loadSurfaces } from "./surfaces";
import { createVenue } from "./venue";

/** Which of `CIRCUITS` this page is about. */
const trackOf = (params: URLSearchParams): number => {
  const track = Number(params.get("track") ?? 0);
  return CIRCUITS[track] ? track : 0;
};

/**
 * For stills: `?shot=own&ticks=900&camera=cockpit`, the computer drives; with `hands`, `x`, `y` and `buttons` do. `laps`, `place`, `rivals`, `level`, `seed`; `trial`: alone, `qualify`.
 * `sky=1..3` a weather plan, `compound=0..4`, and to look at: `wear=0.8`, `wing=0.6` (broken), `yellow=5` (a post), `blue`, `out=3` (a car). The player's: `team`, `number`, `helmet`.
 */
export function stage(sim: Sim, params: URLSearchParams): void {
  const n = (key: string, fallback: number): number => Number(params.get(key) ?? fallback);
  const desk = openDesk(sim);
  sim.solo(0, 1, trackOf(params), n("seed", 1));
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
  const track = trackOf(params);
  if (!still) stage(sim, params);
  const all: Stage = {
    engine,
    sim,
    session,
    still,
    params,
    road: openRoad(sim, track),
    desk: openDesk(sim),
    circuit: CIRCUITS[track]!,
    view: {
      camera: CAMERAS.find((it) => it === params.get("camera")) ?? "chase",
      car: 0,
      team: Number(params.get("team") ?? 0),
      number: Number(params.get("number") ?? 0),
      helmet: Number(params.get("helmet") ?? -1),
      back: false,
      delta: 0,
      ghost: null,
      air: "own",
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      line: params.has("line"),
      learning: false,
    },
    hands: { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 },
    ground: null,
    growth: null,
    show: null,
    mood: { name: CIRCUITS[track]!.look?.first ?? "evening", lamps: 0 },
  };
  await loadSurfaces(engine, Number(params.get("texels")), all.circuit.look);
  const show = (all.show = createShow(all));
  const feel = createFeel(all);
  const play = createPlay(all);
  const sound = createSound(all);
  const bench = test?.createBench(engine, all);
  // Play says which car, or show/ does; feel puts the camera there; others ask where it stands.
  const parts: Part[] = [
    show,
    feel,
    ...(bench ? [bench.part] : []),
    await inTurn(() => createSky(all)),
    await inTurn(() => createRoad(all)),
    await inTurn(() => createLand(all)),
    await inTurn(() => createVenue(all)),
    await inTurn(() => createCars(all)),
    await inTurn(() => createCrew(all, engine.context.quality.tier === "phone")),
  ];
  await show.prepare();
  let blind = still && params.has("watch") ? Number(params.get("ticks")) - 200 : 0;
  if (bench) {
    // The test begins when everything that its first picture shows is there.
    bench.part.update(0, 0, 0);
    await Promise.all(parts.map((part) => part.settle?.()));
    bench.begin();
  }
  if (!still) {
    session.paused = false;
    if (params.has("watch")) show.watch(true);
    else if (
      !params.has("bench") &&
      !params.has("auto") &&
      !params.has("trial") &&
      !params.has("go") &&
      !all.view.learning
    )
      show.flight();
  }
  return {
    controls: feel.controls,
    bench: bench?.overlay,
    async settle() {
      await Promise.all(parts.map((part) => part.settle?.()));
    },
    update({ dt, time, cues }) {
      // Stills of what the director filmed: until shortly before them only the tape runs.
      if (blind-- > 0) return void show.direct(dt, cues);
      // A replay may be slow, or stand still; hands, menus and sound go on.
      const step = show.direct(dt, cues);
      session.pace = dt > 0 ? step / dt : 1;
      play.update(dt, time, cues);
      for (const part of parts) part.update(step, show.clock, cues);
      // Last: it hears from where the camera stands.
      sound.update(dt, time, cues);
    },
  };
}
