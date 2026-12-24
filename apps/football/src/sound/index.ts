/**
 * All sound of the match, made by code. `createSound(stage)` is a `Part`; the menus use `menuMusic`
 * and `setVolumes`. Nothing exists before the first gesture.
 */
import { CueKind, Phase, Now } from "@vektor/football-wasm";
import { Cue, CUE_STRIDE, resumeSound } from "@vektor/shell";
import type { Part, Stage } from "../part";
import type { Made } from "./bank";
import { createGraph, type Graph, type Volumes } from "./graph";
import { createHearing, hear, place } from "./heard";

export type { Volumes } from "./graph";

const volumes: Volumes = { master: 0.8, crowd: 0.8, effects: 0.8, music: 0.6 };
let music = false;
let changed = true;

/** The menu's theme on or off. Also before the sound has started. */
export function menuMusic(on: boolean): void {
  changed ||= music !== on;
  music = on;
}

/** 0..1 each; what is left out stays. */
export function setVolumes(v: Partial<Volumes>): void {
  for (const key of ["master", "crowd", "effects", "music"] as const) {
    const value = v[key];
    if (value !== undefined && Number.isFinite(value))
      volumes[key] = Math.max(0, Math.min(1, value));
  }
  changed = true;
}

const ignore = (): void => {};

export function createSound(stage: Stage): Part {
  const { engine, seen, sim, session, fixture, mood } = stage;
  const hearing = createHearing();
  const where = { pan: 0, level: 0 };
  let graph: Graph | undefined;
  let paused = false;

  // Made from the start, long before the first touch may come.
  const ready: Made[] = [];
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  // A worker's `postMessage` has no origin to name.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  worker.postMessage([fixture.home.id, fixture.away.id]);
  worker.addEventListener("message", ({ data }: MessageEvent<Made>) => {
    if (graph) graph.add(data);
    else ready.push(data);
  });

  const running = (): boolean => !document.hidden && (!session.paused || music);
  const steer = (context: AudioContext): void => {
    const state: string = context.state;
    if (running()) {
      if (state === "suspended" || state === "interrupted") context.resume().catch(ignore);
    } else if (state === "running") context.suspend().catch(ignore);
  };

  const start = (): void => {
    stop.abort();
    const context = new AudioContext({ latencyHint: "interactive" });
    // Safari wants a sound from inside the gesture.
    const tick = context.createBufferSource();
    tick.buffer = context.createBuffer(1, 1, context.sampleRate);
    tick.connect(context.destination);
    tick.start();
    context.resume().catch(ignore);
    resumeSound(context);
    document.addEventListener("visibilitychange", () => steer(context));
    const built = createGraph(context);
    built.rain(fixture.sky === "rain");
    graph = built;
    changed = true;
    for (const item of ready.splice(0)) built.add(item);
  };
  const stop = new AbortController();
  for (const type of ["pointerup", "touchend", "keydown"])
    window.addEventListener(type, start, { capture: true, signal: stop.signal });

  return {
    update(dt, _time, cues) {
      hear(hearing, mood.stir, sim.cues, seen.replay ? 0 : cues);
      if (!graph) return;
      const context = graph.ctx as AudioContext;
      if (session.paused !== paused) {
        paused = session.paused;
        changed = true;
        steer(context);
      }
      const on = running();
      if (changed || !on) steer(context);
      if (!on || context.state !== "running") return;
      const at = context.currentTime;
      if (changed) {
        changed = false;
        graph.volumes(volumes, at);
        graph.menu(music, paused, volumes, at);
      }
      graph.mood(mood, at);
      // The match and with it the beat stands: a menu may cover it.
      if (paused) return;
      // In the intervals nobody sings.
      const phase = seen.words[Now.phase];
      if (phase !== Phase.halfTime && phase !== Phase.fullTime) graph.chants(mood.chants, at);
      if (hearing.goal >= 0) graph.goal(hearing.goal, at);
      if (hearing.miss >= 0) graph.miss(hearing.miss, at);
      if (hearing.whistle >= 0) graph.whistle(hearing.whistle, at);
      if (hearing.interval) graph.interval(at);
      if (seen.replay) return;
      const { position, target } = engine.camera;
      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const kind = sim.cues[o + Cue.kind]!;
        if (kind === CueKind.phase || kind === CueKind.whistle) continue;
        place(
          where,
          position,
          target,
          sim.cues[o + Cue.pos]!,
          sim.cues[o + Cue.pos + 1]!,
          sim.cues[o + Cue.pos + 2]!,
        );
        graph.cue(kind, sim.cues[o + Cue.strength]!, at, where.level, where.pan);
      }
      if (seen.words[Now.phase] === Phase.play) {
        place(where, position, target, seen.floats[0]!, 1, seen.floats[2]!);
        graph.calls(at, where.level, where.pan);
      }
    },
  };
}
