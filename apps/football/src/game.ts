import type { Engine } from "@vektor/engine";
import { openBoard, options } from "@vektor/football-wasm";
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
import { createSquad } from "./squad";
import { createStadium } from "./stadium";
import { loadSurfaces } from "./surfaces";

/** Hands the teams over and begins the match. */
export function kickOff(sim: Sim, params: URLSearchParams): void {
  const { home, away, minutes, skill, pads } = fixtureOf(params);
  openBoard(sim).teams(sheetOf(home), sheetOf(away));
  sim.solo(0, 1, options(minutes, skill, ...pads), Number(params.get("seed") ?? Date.now()));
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
    seen: { floats: sim.floats.slice(), words: sim.words.slice(), replay: false },
    board: openBoard(sim),
    fixture: fixtureOf(params),
  };
  const mood = createMood(base);
  const stage: Stage = { ...base, mood };
  if (!still) kickOff(sim, params);
  await loadSurfaces(engine);
  const play = createPlay(stage);
  const show = createShow(stage);
  const stadium = createStadium(stage);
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
  return {
    controls: play.controls,
    async settle() {
      await Promise.all(parts.map((part) => part.settle?.()));
    },
    update({ dt, time, cues }) {
      show.direct(dt);
      for (const part of parts) part.update(dt, time, cues);
    },
  };
}
