/**
 * All sound of the race, made by code: nothing to load. `createSound(stage)` is a `Part`; menus and
 * pit stops use the functions above it. Nothing exists before the first gesture.
 */
import { crowdsOf } from "../venue/tracks";
import { CueKind, Phase, Word } from "@vektor/formula-wasm";
import { Cue, CUE_STRIDE, resumeSound } from "@vektor/shell";
import { heard } from "@vektor/racing/sound";
import type { Part, Stage } from "../part";
import { createGraph, type Graph, type Theme, type Volumes } from "./graph";
import { createFrame, createHearing, type Listening } from "./hear";

export type { Theme, Volumes } from "./graph";

const volumes: Volumes = { master: 0.8, cars: 0.85, world: 0.8, music: 0.6 };
let wanted: Theme = "off";
let changed = true;
let graph: Graph | undefined;

/** The theme of the menu or of the podium, or none. Also before the sound has started. */
export function music(theme: Theme): void {
  changed ||= theme !== wanted;
  wanted = theme;
}

/** 0..1 each; what is left out stays. */
export function setVolumes(v: Partial<Volumes>): void {
  for (const key of ["master", "cars", "world", "music"] as const) {
    const value = v[key];
    if (value !== undefined && Number.isFinite(value))
      volumes[key] = Math.max(0, Math.min(1, value));
  }
  changed = true;
}

/** The wheel guns of a stop. */
export function pitGun(): void {
  graph?.gun(graph.ctx.currentTime);
}

const ignore = (): void => {};

export function createSound({ engine, sim, session, view, road, circuit, still }: Stage): Part {
  if (still) return { update: ignore };
  const hearing = createHearing(road.length, crowdsOf(circuit.venue), {
    left: Float32Array.from(road.nodes, (node) => node.left.wall),
    right: Float32Array.from(road.nodes, (node) => node.right.wall),
    roof: circuit.tunnel,
  });
  const frame = createFrame();
  const ear: Listening = { x: 0, y: 0, z: 0, fx: 0, fz: -1, own: 0, inside: false, outside: false };
  const where = { level: 0, pan: 0, far: 0, pitch: 1 };
  let paused = false;

  const running = (): boolean => !document.hidden && (!session.paused || wanted !== "off");
  const steer = (context: AudioContext): void => {
    const state: string = context.state;
    if (running()) {
      if (state === "suspended" || state === "interrupted") context.resume().catch(ignore);
    } else if (state === "running") context.suspend().catch(ignore);
  };

  const stop = new AbortController();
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
    // The loops take a moment to make: after this touch has been answered.
    setTimeout(() => {
      graph = createGraph(context);
      changed = true;
    });
  };
  for (const type of ["pointerup", "touchend", "keydown"])
    window.addEventListener(type, start, { capture: true, signal: stop.signal });

  return {
    update(dt, _time, cues) {
      if (!graph) return;
      const context = graph.ctx as AudioContext;
      if (session.paused !== paused) {
        paused = session.paused;
        changed = true;
      }
      if (changed || !running()) steer(context);
      if (context.state !== "running") return;
      const at = context.currentTime;
      if (changed) {
        changed = false;
        graph.volumes(volumes, at);
        graph.theme(wanted, volumes.music, at);
        graph.pause(paused, at);
      }
      if (paused) return;

      const { position, target } = engine.camera;
      ear.x = position[0]!;
      ear.y = position[1]!;
      ear.z = position[2]!;
      ear.fx = target[0]! - ear.x;
      ear.fz = target[2]! - ear.z;
      ear.own = view.car;
      ear.inside = view.camera === "cockpit";
      ear.outside = view.camera === "tv";
      hearing.hear(frame, sim.floats, sim.words, ear, dt);
      graph.frame(frame, ear.inside, at);
      const phase = sim.words[Word.phase];
      const overhead = phase === Phase.lights ? 1 : phase === Phase.finished ? 0.8 : 0;
      graph.helicopter(ear.inside ? overhead * 0.4 : overhead, at);

      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const kind = sim.cues[o + Cue.kind]!;
        const strength = sim.cues[o + Cue.strength]!;
        if (kind === CueKind.light) graph.light(at);
        else if (kind === CueKind.go) graph.go(at);
        else if (kind === CueKind.sector) graph.sector(at);
        else if (kind === CueKind.finish) graph.finish(at);
        else if (kind === CueKind.shift) graph.shift(at, frame.own.load > 0.5);
        else if (kind === CueKind.hit) {
          const mine = sim.cues[o + Cue.seat] === view.car;
          heard(
            where,
            ear,
            sim.cues[o + Cue.pos]!,
            sim.cues[o + Cue.pos + 1]!,
            sim.cues[o + Cue.pos + 2]!,
            0,
            0,
            0,
          );
          graph.hit(at, strength, mine ? 1 : where.level, mine ? 0 : where.pan);
        }
      }
    },
  };
}
