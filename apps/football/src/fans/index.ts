/** Sixty thousand people: sews their bodies, seats them, and tells the engine every frame how the crowd feels. */
import { type Fans, FanState } from "@vektor/engine";
import { Match } from "@vektor/football-wasm";
import type { Pattern } from "../clubs/list";
import { type Mood, SONGS, type StirKind } from "../mood";
import type { Part, Stage } from "../part";
import { arrange, paintPicture, workers } from "./arrange";
import { createBanners } from "./banners";
import { sewBodies } from "./body";
import { packPoses } from "./poses";
import type { Seats } from "./seats";

const PATTERNS: readonly Pattern[] = [
  "plain",
  "stripes",
  "hoops",
  "halves",
  "sash",
  "sleeves",
  "pinstripes",
];
const STIRS: readonly StirKind[] = ["none", "goal", "near", "save", "foul", "start", "end"];
const DOES = ["", "clap", "jump", "scarf", "arms"];
const DOING = SONGS.map((s) => DOES.indexOf(s.does));

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

/** Mood into the numbers of the engine. */
export function tell(state: Float32Array, mood: Mood): void {
  const S = FanState;
  for (let c = 0; c < 2; c++) {
    state[S.tension + c] = mood.tension[c]!;
    state[S.joy + c] = mood.joy[c]!;
    state[S.gone + c] = mood.left[c]!;
    const { song, beat, share, stand } = mood.chants[c]!;
    const o = S.chants + c * 8;
    state[o] = song < 0 ? 0 : DOING[song]!;
    state[o + 1] = beat;
    state[o + 2] = share;
    state[o + 3] = song < 0 ? 0 : SONGS[song]!.claps;
    state[o + 4] = stand;
    state[o + 5] = song < 0 ? 0 : SONGS[song]!.bpm / 60;
  }
  const { stir, wave } = mood;
  state[S.stir] = STIRS.indexOf(stir.kind);
  state[S.stir + 1] = stir.camp;
  state[S.stir + 2] = stir.since;
  state[S.stir + 3] = stir.strength;
  state[S.stir + 4] = stir.x;
  state[S.stir + 5] = stir.z;
  state[S.wave] = wave.at;
  state[S.wave + 1] = wave.strength;
  state[S.show] = mood.show;
}

export function createFans(stage: Stage, seats: Promise<Seats>): Part {
  const { engine, fixture, mood, params, places, seen } = stage;
  let fans: Fans | undefined;
  let lights = 0;
  const ready = seats.then((taken) => {
    const { home } = fixture;
    const words = arrange(taken, paintPicture(home.code, home.id.length), workers(places));
    createBanners(stage, taken.rails);
    fans = engine.addFans({ seats: words, bodies: sewBodies(), poses: packPoses() });
    const { state } = fans;
    const { hour, sky, kits } = fixture;
    const { colours, patterns } = FanState;
    // Supporters wear what they always wear, whatever the players have on.
    const sets = [fixture.home.home, kits[1]];
    sets.forEach((kit, c) => {
      state.set([...rgb(kit.shirt), ...rgb(kit.second)], colours + c * 6);
      state[patterns + c] = PATTERNS.indexOf(kit.pattern);
    });
    const { shirt, second, print } = fixture.home.home;
    state.set([shirt, second, "#f4f2ea", print].flatMap(rgb), colours + 12);
    const late = Math.min(1, Math.max(0, (hour - 16) / 6));
    state[FanState.cold] =
      { clear: 0.12, clouds: 0.3, rain: 0.6, snow: 1, fog: 0.75 }[sky] + 0.25 * late;
    state[FanState.wet] = sky === "rain" ? 1 : 0;
    // For stills: `crowd=0.4`.
    state[FanState.taken] = Number(params.get("crowd") ?? 0.965);
    lights = Number(params.get("lights") ?? 0);
    return undefined;
  });
  return {
    async settle() {
      await ready;
    },
    update() {
      if (!fans) return;
      const { state } = fans;
      tell(state, mood);
      state[FanState.lights] = lights;
      state[FanState.ball] = seen.floats[Match.pos]!;
      state[FanState.ball + 1] = seen.floats[Match.pos + 2]!;
    },
  };
}
