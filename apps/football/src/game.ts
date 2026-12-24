import type { Engine } from "@vektor/engine";
import { Grass, openBoard, options } from "@vektor/football-wasm";
import type { GameParts, Session, Sim } from "@vektor/shell";
import { sheetOf } from "./clubs/squads";
import { fixtureOf } from "./fixture";
import { createFans } from "./fans";
import { createLight } from "./light";
import { createMood } from "./mood";
import type { Part, Stage } from "./part";
import { createPitch } from "./pitch";
import { createPlay } from "./play";
import { createShow } from "./show";
import { createSound } from "./sound";
import { createSquad } from "./squad";
import { createStadium } from "./stadium";
import { loadSurfaces } from "./surfaces";

/** Hands the teams over and begins the match. */
export function kickOff(sim: Sim, params: URLSearchParams): void {
  const { home, away, minutes, skill, pads, ends, drill, help, sky } = fixtureOf(params);
  const grass = sky === "rain" ? Grass.wet : sky === "snow" ? Grass.snow : Grass.dry;
  openBoard(sim).teams(sheetOf(home), sheetOf(away));
  sim.solo(
    0,
    1,
    options(minutes, skill, ...pads, ends, drill, grass, help),
    Number(params.get("seed") ?? Date.now()),
  );
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const base: Omit<Stage, "mood"> = {
    engine,
    sim,
    session,
    still,
    params,
    seen: {
      floats: sim.floats.slice(),
      words: sim.words.slice(),
      replay: false,
      scene: false,
      dt: 0,
      cut: false,
    },
    places: {
      gantry: [0, 24, 82],
      tunnel: [0, 0, -43],
      benches: [
        [-14, 0, -39.5],
        [14, 0, -39.5],
      ],
      free: { x: 61, z: 42, roof: 26 },
      top: 30,
      radius: 110,
    },
    view: {
      kind: "tele",
      zoom: 0.5,
      height: 0.5,
      replays: "all",
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      yaw: 0,
      skippable: false,
      photo: false,
    },
    board: openBoard(sim),
    fixture: fixtureOf(params),
  };
  const mood = createMood(base);
  const stage: Stage = { ...base, mood };
  if (!still) kickOff(sim, params);
  await loadSurfaces(engine);
  const play = createPlay(stage);
  const stadium = createStadium(stage);
  // After the stadium, which says where cameras may stand.
  const show = createShow(stage);
  // The camera last: it may follow what the others have moved.
  const parts: Part[] = [
    mood,
    createLight(stage),
    createPitch(stage),
    stadium,
    createFans(stage, stadium.seats),
    createSquad(stage),
    play,
    show,
  ];
  // After the camera: it places what it hears from there.
  if (!still) parts.push(createSound(stage));
  return {
    controls: play.controls,
    async settle() {
      await Promise.all(parts.map((part) => part.settle?.()));
    },
    update({ dt, time, cues }) {
      show.direct(dt, cues);
      for (const part of parts) part.update(dt, time, cues);
    },
  };
}
