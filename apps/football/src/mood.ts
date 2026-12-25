/**
 * What the supporters feel and do, from the match: one state for the picture (`fans`) and the sound (`clubs`).
 * Everything about one match follows from the match and the time, so that both agree to the beat.
 */
import { Count, CueKind, Match, NONE, Now, Phase } from "@vektor/football-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import type { Part, Stage } from "./part";

export interface Song {
  /** Beats a minute. */
  bpm: number;
  /** Beats after which it begins anew. */
  beats: number;
  /** Half beats on which everybody claps, or drums sound, within the first eight beats: bit 0 the first. */
  claps: number;
  does: "clap" | "jump" | "scarf" | "arms";
}
/** Four own chants per club differ in melody (`sound`), not in this. */
export const SONGS: readonly Song[] = [
  { bpm: 104, beats: 32, claps: 0b0001_0101_0001_0101, does: "clap" },
  { bpm: 132, beats: 32, claps: 0b0101_0101_0101_0101, does: "jump" },
  { bpm: 72, beats: 32, claps: 0, does: "scarf" },
  { bpm: 92, beats: 16, claps: 0b0101_0000_0000_0001, does: "arms" },
];

export interface Chant {
  /** Index in `SONGS`, or -1: silence. */
  song: number;
  /** Beats since it began, with fractions. */
  beat: number;
  /** 0..1: how much of the camp sings along; its own end is always the first. */
  share: number;
  /** `Stand` where it began. */
  stand: number;
}
export type StirKind = "none" | "goal" | "near" | "save" | "foul" | "start" | "end";
/** The last thing that made people jump up or groan. */
export interface Stir {
  kind: StirKind;
  /** The team that is glad of it: 0, 1, or 2 for both. */
  camp: number;
  /** Seconds ago. */
  since: number;
  /** On the pitch. */
  x: number;
  z: number;
  /** 0..1. */
  strength: number;
}
export interface Mood {
  /** Per camp (home, away) 0..1: how much there is to win or lose this moment. Swells with an attack. */
  readonly tension: Float32Array;
  /** Per camp -1..1: score and course of the match. */
  readonly joy: Float32Array;
  readonly chants: readonly [Chant, Chant];
  readonly stir: Stir;
  /** The wave: where its crest is, in turns clockwise from above starting at +x; `strength` 0: none. */
  readonly wave: { at: number; strength: number };
  /** Before kick-off 1, then falling: the choreography is held up. */
  readonly show: number;
  /** 0..1 of the camp that has gone home. */
  readonly left: Float32Array;
}

const chant = (stand: number): Chant => ({ song: -1, beat: 0, share: 0, stand });

const HALF_LENGTH = 52.5;
const GOAL_HALF = 3.66;
const GOAL_HEIGHT = 2.44;
const [CLAP, JUMP, SCARF, ARMS] = [0, 1, 2, 3];
const WAVE_TURN = 22;
const STRENGTH = { goal: 1, end: 0.9, near: 0.7, start: 0.6, save: 0.6, foul: 0.35 } as const;

const clamp = (v: number, min = 0, max = 1): number => Math.min(max, Math.max(min, v));
/** Share of the way to a target that is gone after `dt`, with time constant `tau`. */
const ease = (dt: number, tau: number): number => 1 - Math.exp(-dt / tau);

function dice(text: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < text.length; i++) state = Math.imul(state ^ text.charCodeAt(i), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 2 ** 32;
  };
}

/** What a camp is up to between and during its songs. */
interface Singer {
  wait: number;
  age: number;
  length: number;
  peak: number;
  /** Falls when there is something else to do. */
  factor: number;
  /** Seconds it stays silent after a goal. */
  hush: number;
  jumpNext: boolean;
}

export function createMood(stage: Omit<Stage, "mood">): Mood & Part {
  const { seen, params, fixture } = stage;
  const random = dice(`${fixture.home.id} ${fixture.away.id}`);
  const pause = (): number => 6 + random() * 14;
  const singer = (): Singer => ({
    wait: random() * 4,
    age: 0,
    length: 0,
    peak: 0,
    factor: 1,
    hush: 0,
    jumpNext: false,
  });
  const singers = [singer(), singer()] as const;
  const mood = {
    tension: new Float32Array(2),
    joy: new Float32Array(2),
    chants: [chant(2), chant(3)] as const,
    stir: { kind: "none", camp: 2, since: 99, x: 0, z: 0, strength: 0 } as Stir,
    wave: { at: 0, strength: 0 },
    show: 0,
    left: new Float32Array(2),
    update,
  };

  /** The match as it was last seen live. */
  const now = { phase: 0, half: 0, clock: 0, home: 0, away: 0, shots: 0, x: 0, y: 0, z: 0 };
  /** Kicks of the shootout, as in `Now.kicks`. */
  const kicks = new Uint32Array(2);
  let first = true;
  let age = 0;
  let slow = 0;
  /** Seconds since the last wave began, how long it runs, where it started. */
  let waveAge = 1e9;
  let waveLength = 0;
  let waveFrom = 0;
  let fullFor = 0;

  const shown = params.has("show") ? clamp(Number(params.get("show"))) : null;
  const forced = params.get("mood");
  if (forced) force(forced);
  if (shown !== null) mood.show = shown;

  function force(name: string): void {
    mood.tension.fill(name === "near" ? 0.8 : 0.1);
    const kind = name === "goalAway" ? "goal" : name;
    if (kind === "goal" || kind === "near" || kind === "foul" || kind === "end") {
      const camp = name === "goalAway" ? 1 : 0;
      const side = camp === 0 ? 1 : -1;
      const x = kind === "goal" || kind === "near" ? side * HALF_LENGTH : 0;
      const z = kind === "near" ? 6 : 0;
      Object.assign(mood.stir, { kind, camp, since: 2, x, z, strength: STRENGTH[kind] });
      if (kind === "goal") mood.joy.set([side * 0.6, -side * 0.6]);
    }
    const song = SONGS.findIndex((s) => s.does === name);
    if (song >= 0) Object.assign(mood.chants[0], { song, share: 0.95 });
    if (name === "wave") Object.assign(mood.wave, { at: 0.75, strength: 1 });
  }

  function stir(
    kind: keyof typeof STRENGTH,
    camp: number,
    x: number,
    z: number,
    strength: number = STRENGTH[kind],
  ): void {
    const s = mood.stir;
    if (s.kind === "goal" && s.since < 9 && kind !== "goal" && kind !== "end") return;
    s.kind = kind;
    s.camp = camp;
    s.since = 0;
    s.x = x;
    s.z = z;
    s.strength = strength;
  }

  /** -1 or 1: the end in x that a camp attacks. */
  const attacks = (camp: number): number => ((camp ^ (now.half & 1)) === 0 ? 1 : -1);

  function goal(camp: number, since: number): void {
    const x = seen.floats[Match.pos]!;
    const side = Math.abs(x) > 40 ? Math.sign(x) : attacks(camp);
    stir("goal", camp, side * HALF_LENGTH, seen.floats[Match.pos + 2]!);
    mood.stir.since = since;
    for (let c = 0; c < 2; c++) {
      const s = singers[c]!;
      s.hush = Math.max(0, 8 - since);
      s.jumpNext = c === camp;
      s.wait = c === camp ? Math.max(0, 12 - since) : s.hush + pause();
    }
  }

  /** Reads the match, and finds what has happened since the last time. */
  function watch(cues: number): void {
    const { floats, words } = seen;
    const phase = words[Now.phase]!;
    const half = words[Now.half]!;
    const home = words[Now.score]!;
    const away = words[Now.score + 1]!;
    const x = floats[Match.pos]!;
    const y = floats[Match.pos + 1]!;
    const z = floats[Match.pos + 2]!;
    const scored = home > now.home ? 0 : away > now.away ? 1 : -1;
    const before = now.phase;
    const wasX = now.x;
    now.phase = phase;
    now.half = half;
    now.clock = floats[Match.clock]!;
    now.home = home;
    now.away = away;
    now.shots =
      words[Now.counts + Count.onTarget]! - words[Now.counts + Count.all + Count.onTarget]!;
    now.x = x;
    now.y = y;
    now.z = z;
    if (first) {
      for (let c = 0; c < 2; c++) kicks[c] = words[Now.kicks + c]!;
      if (phase === Phase.goal) goal(1 - words[Now.taking]!, words[Now.since]! / 60);
      return;
    }
    for (let c = 0; c < 2; c++) {
      const taken = words[Now.kicks + c]!;
      const had = kicks[c]!;
      kicks[c] = taken;
      if ((taken & 255) === (had & 255)) continue;
      // Nobody sings through it: joy, or a groan, and the next one steps up.
      const inside = taken >> 8 !== had >> 8;
      const side = Math.sign(x) || 1;
      if (inside) stir("near", c, side * HALF_LENGTH, 0, 0.85);
      else stir("save", 1 - c, side * HALF_LENGTH, z, 0.85);
    }
    const list = stage.sim.cues;
    for (let i = 0; i < cues; i++) {
      const at = i * CUE_STRIDE;
      const kind = list[at + Cue.kind];
      const strength = list[at + Cue.strength]!;
      const camp = Math.floor(list[at + Cue.seat]! / 11);
      if (kind === CueKind.frame) near(x, z);
      else if (kind === CueKind.save && strength > 12) stir("save", camp, x, z);
      else if (kind === CueKind.block && strength > 14 && Math.abs(x) > 30)
        stir("save", camp, x, z, 0.45);
      else if (kind === CueKind.foul) stir("foul", 1 - camp, x, z, 0.3 + 0.25 * strength);
      else if (kind === CueKind.card) stir("foul", 1 - camp, x, z, strength > 1 ? 0.8 : 0.45);
    }
    if (scored >= 0) goal(scored, 0);
    else if (
      phase !== Phase.goal &&
      Math.abs(wasX) <= HALF_LENGTH &&
      Math.abs(x) > HALF_LENGTH &&
      Math.abs(z) < GOAL_HALF + 6 &&
      y < GOAL_HEIGHT + 6 &&
      (Math.abs(z) > GOAL_HALF || y > GOAL_HEIGHT)
    )
      near(x, z);
    if (before === Phase.kickOff && phase === Phase.play && half === 0 && home + away === 0)
      stir("start", 2, x, z);
    if (before !== Phase.fullTime && phase === Phase.fullTime) stir("end", winner(), x, z);
  }

  /** 0, 1, or 2 for nobody; after a shootout the goals are level. */
  function winner(): number {
    if (now.home !== now.away) return now.home > now.away ? 0 : 1;
    const w = seen.words[Now.winner]!;
    return w < 2 && kicks[0]! + kicks[1]! > 0 ? w : 2;
  }

  /** The keeper's end is glad. */
  function near(x: number, z: number): void {
    const attacker = attacks(0) === Math.sign(x) ? 0 : 1;
    stir("near", 1 - attacker, x, z);
  }

  function feel(dt: number): void {
    const { floats, words } = seen;
    const { phase, x, z } = now;
    const owner = words[Now.owner]!;
    const last = words[Now.last]!;
    const set = phase === Phase.corner || phase === Phase.freeKick || phase === Phase.penalty;
    const who = owner !== NONE ? owner : last;
    const camp = set
      ? words[Now.taking]!
      : who !== NONE
        ? Math.floor(who / 11)
        : x * attacks(0) >= 0
          ? 0
          : 1;
    const side = attacks(camp);
    const dx = side * HALF_LENGTH - x;
    const far = Math.hypot(dx, z);
    const close = clamp((45 - far) / 35);
    const vx = floats[Match.vel]!;
    const vz = floats[Match.vel + 2]!;
    const towards = far > 0.1 ? (vx * dx - vz * z) / far : 0;
    let t = 0.1 + 0.73 * close + (owner === NONE ? 0 : 0.03) + 0.14 * clamp(towards / 15) * close;
    const reach = vx * side > 0 ? dx / vx : -1;
    const shot =
      owner === NONE && towards > 14 && far < 35 && Math.abs(z + vz * reach) < GOAL_HALF + 2;
    if (shot && reach >= 0) t = 1;
    const live = phase === Phase.play || set || phase === Phase.throwIn || phase === Phase.goalKick;
    if (phase === Phase.shootout) t = 0.9;
    else if (!live) t = phase === Phase.goal ? 0.2 : phase === Phase.kickOff ? 0.15 : 0.05;
    const late =
      live && Math.abs(now.home - now.away) <= 1 ? 0.15 * clamp((now.clock - 4500) / 600) : 0;
    for (let c = 0; c < 2; c++) {
      const target = clamp((c === camp || !live ? t : t * 0.85) + late);
      const value = mood.tension[c]!;
      const k = first ? 1 : ease(dt, target > value ? 0.15 : 0.5);
      mood.tension[c] = value + (target - value) * k;

      const sign = c === 0 ? 1 : -1;
      const joy = clamp(
        Math.tanh((now.home - now.away) * sign * 0.7) + 0.15 * Math.tanh((now.shots * sign) / 4),
        -1,
        1,
      );
      mood.joy[c] = mood.joy[c]! + (joy - mood.joy[c]!) * (first ? 1 : ease(dt, 1.5));
    }
  }

  function choose(c: number): number {
    const s = singers[c]!;
    const lead = (now.home - now.away) * (c === 0 ? 1 : -1);
    if (s.jumpNext) return JUMP;
    const before = now.phase === Phase.kickOff && now.half === 0 && now.home + now.away === 0;
    const soonTense = now.clock > 4200 && now.clock <= 4500 && Math.abs(lead) <= 1;
    if (before || soonTense || (lead > 0 && now.clock > 4500)) return SCARF;
    if (lead > 0) return JUMP;
    return random() < 0.5 ? CLAP : ARMS;
  }

  function sing(c: number, dt: number): void {
    const s = singers[c]!;
    const song = mood.chants[c]!;
    s.hush = Math.max(0, s.hush - dt);
    // Also while the last song dies away: a goal sets the time of the next.
    s.wait -= dt;
    if (song.song < 0) {
      if (s.wait > 0 || s.hush > 0) return;
      song.song = choose(c);
      song.beat = 0;
      s.jumpNext = false;
      s.age = 0;
      s.length = 24 + random() * 26;
      s.peak = 0.5 + random() * 0.45;
      s.factor = 1;
      return;
    }
    s.age += dt;
    song.beat += (dt * SONGS[song.song]!.bpm) / 60;
    const behind = (now.away - now.home) * (c === 0 ? 1 : -1);
    let want = 1;
    if (mood.tension[c]! > 0.75) want = 0.55;
    if (behind >= 2) want *= 0.45;
    if (s.hush > 0) want = 0;
    s.factor += (want - s.factor) * ease(dt, s.hush > 0 ? 0.25 : 0.6);
    song.share = s.peak * s.factor * clamp(Math.min(s.age / 5, (s.length - s.age) / 4));
    const silenced = s.hush > 0 && song.share < 0.02;
    if (s.age < s.length && !silenced) return;
    song.song = -1;
    song.share = 0;
    // After a goal the wait is set already.
    if (!silenced) s.wait = pause();
  }

  function roll(dt: number): void {
    const playing = now.phase !== Phase.halfTime && now.phase !== Phase.fullTime;
    const quiet = playing && mood.tension[0]! < 0.35 && mood.tension[1]! < 0.35;
    slow = quiet ? slow + dt : 0;
    waveAge += dt;
    const scoredLately = mood.stir.kind === "goal" && mood.stir.since < 10;
    const decided = Math.abs(now.home - now.away) >= 2 || slow >= 40;
    if (waveAge >= 150 && playing && decided && now.clock > 1800 && !scoredLately) {
      waveAge = 0;
      waveLength = (2 + random()) * WAVE_TURN;
      waveFrom = random();
    }
    const strength = clamp(Math.min(waveAge / 6, (waveLength - waveAge) / 6));
    mood.wave.strength = strength;
    mood.wave.at = strength > 0 ? (waveFrom + waveAge / WAVE_TURN) % 1 : 0;
  }

  function leave(dt: number): void {
    const full = now.phase === Phase.fullTime;
    fullFor = full ? fullFor + dt : 0;
    for (let c = 0; c < 2; c++) {
      const behind = (now.away - now.home) * (c === 0 ? 1 : -1);
      let most = 0;
      let speed = 0.005;
      if (!full) most = now.clock > 4800 && behind >= 2 ? 0.35 : 0;
      else if (behind > 0) {
        most = 0.8;
        speed = 0.8 / 60;
      } else if (behind < 0 && fullFor > 60) most = 0.3;
      const gone = mood.left[c]!;
      if (gone < most) mood.left[c] = Math.min(most, gone + speed * dt);
    }
  }

  function hold(dt: number): void {
    const kickOff = now.phase === Phase.kickOff && now.half === 0 && now.home + now.away === 0;
    if (first) mood.show = kickOff ? 1 : 0;
    age += dt;
    if (mood.show > 0 && age >= 6 && now.phase !== Phase.kickOff)
      mood.show = Math.max(0, mood.show - dt / 2);
    if (shown !== null) mood.show = shown;
  }

  function update(dt: number, _time: number, cues: number): void {
    mood.stir.since += dt;
    if (forced) {
      for (const song of mood.chants)
        if (song.song >= 0) song.beat += (dt * SONGS[song.song]!.bpm) / 60;
      return;
    }
    if (!seen.replay) {
      watch(cues);
      feel(dt);
    }
    hold(dt);
    sing(0, dt);
    sing(1, dt);
    roll(dt);
    leave(dt);
    if (!seen.replay) first = false;
  }

  return mood;
}
