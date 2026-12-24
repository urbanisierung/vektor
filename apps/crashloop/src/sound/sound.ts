/**
 * Plays the building: one-shots, the air of each room, footsteps, the alarm and the elevator music.
 * Silent and unbuilt until the first key press or click. What it all sounds like is in `synth`.
 */
import { resumeSound } from "@vektor/shell";
import type { AreaId } from "../building/plan";
import type { SoundName } from "./names";
import { createStepper, roomOf, type Bed } from "./score";
import { bed, type Clip, effect, footstep, music, siren } from "./synth";

export interface SoundState {
  /** null keeps the last room. */
  place: AreaId | null;
  /** `Walk.bob`: metres walked. */
  metres: number;
  speed: number;
  crouched: boolean;
  alarm: boolean;
  /** Commands run so far: the building answers each new one with a quiet relay. */
  kubectl: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface Sound {
  /** Before the first user gesture: nothing. */
  play(name: SoundName): void;
  /** Once per frame, no allocation unless something starts. */
  update(dt: number, state: Readonly<SoundState>): void;
  volume(master: number): void;
  /** Elevator music, for calls on hold and the elevator. */
  music(on: boolean): void;
  /** The game stands still: the room steps back, buttons still click. */
  pause(on: boolean): void;
}

const GESTURES = ["keydown", "pointerdown", "pointerup"] as const;
/** Seconds the alarm is heard before everybody has got used to it. */
const ALARM_SECONDS = 20;
const ignore = (): void => {};

interface Looping {
  source: AudioBufferSourceNode;
  level: GainNode;
}

function build(ctx: AudioContext, loudness: number) {
  const gain = (value: number, to: AudioNode): GainNode => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const master = gain(loudness, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.connect(master);
  const buffers = new Map<Clip, AudioBuffer>();

  const source = (clip: Clip): AudioBufferSourceNode => {
    let buffer = buffers.get(clip);
    if (!buffer) {
      buffer = ctx.createBuffer(1, clip.samples.length, clip.rate);
      buffer.copyToChannel(clip.samples, 0);
      buffers.set(clip, buffer);
    }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    return node;
  };

  return {
    ctx,
    master,
    limiter,
    /** Rooms and alarm. */
    air: gain(1, limiter),
    music: gain(1, limiter),
    once(clip: Clip, loud = 1, speed = 1): void {
      const node = source(clip);
      const level = gain(loud, limiter);
      node.playbackRate.value = speed;
      node.connect(level);
      node.addEventListener("ended", () => level.disconnect());
      node.start();
    },
    /** A loop that fades in over `seconds`. */
    loop(clip: Clip, to: AudioNode, seconds: number): Looping {
      const node = source(clip);
      node.loop = true;
      const level = gain(0, to);
      level.gain.setTargetAtTime(1, ctx.currentTime, seconds / 3);
      node.connect(level);
      node.start();
      return { source: node, level };
    },
    fadeOut({ source: node, level }: Looping, seconds: number): void {
      level.gain.cancelScheduledValues(ctx.currentTime);
      level.gain.setTargetAtTime(0, ctx.currentTime, seconds / 4);
      node.addEventListener("ended", () => level.disconnect());
      node.stop(ctx.currentTime + seconds);
    },
  };
}

export function createSound(
  make: () => AudioContext = () => new AudioContext(),
  target: Pick<EventTarget, "addEventListener"> = window,
): Sound {
  let graph: ReturnType<typeof build> | null = null;
  let loudness = 0.8;
  let paused = false;
  let wantsMusic = false;
  let tune: Looping | null = null;
  let room: Looping | null = null;
  let playing: Bed | null = null;
  let alarm: Looping | null = null;
  let alarmed = false;
  let commands = 0;
  let variant = 0;
  const lands = createStepper();

  /** Who is in front of whom: music over room, and everything continuous behind the pause menu. */
  const mix = (): void => {
    if (!graph) return;
    const now = graph.ctx.currentTime;
    graph.master.gain.setTargetAtTime(loudness, now, 0.05);
    graph.air.gain.setTargetAtTime(paused ? 0.25 : tune ? 0.4 : 1, now, 0.2);
    graph.music.gain.setTargetAtTime(paused ? 0.4 : 1, now, 0.2);
  };
  const elevator = (): void => {
    if (!graph) return;
    if (wantsMusic && !tune) tune = graph.loop(music(), graph.music, 0.6);
    else if (!wantsMusic && tune) {
      graph.fadeOut(tune, 0.8);
      tune = null;
    }
    mix();
  };
  const start = (): void => {
    if (!graph) {
      graph = build(make(), loudness);
      // iOS "interrupts" it for calls and the like.
      if (globalThis.window) resumeSound(graph.ctx);
      elevator();
    }
    if (graph.ctx.state === "suspended") void graph.ctx.resume().catch(ignore);
  };
  for (const type of GESTURES) target.addEventListener(type, start);
  globalThis.document?.addEventListener("visibilitychange", () => {
    if (!graph) return;
    void (document.hidden ? graph.ctx.suspend() : graph.ctx.resume()).catch(ignore);
  });

  return {
    play(name) {
      // Typing is never twice the same.
      graph?.once(effect(name), 1, name === "key" ? 0.9 + Math.random() * 0.2 : 1);
    },
    update(_dt, state) {
      const step = lands(state.metres, state.speed);
      if (!graph) return;
      const here = state.place && roomOf(state.place);
      if (here && here.bed !== playing) {
        if (room) graph.fadeOut(room, 1.2);
        room = graph.loop(bed(here.bed), graph.air, 1.2);
        playing = here.bed;
      }
      if (step && here && !paused) {
        variant = (variant + 1 + Math.floor(Math.random() * 3)) % 4;
        const loud = state.crouched ? 0.35 : state.speed > 4.2 ? 1 : 0.75;
        graph.once(footstep(here.surface, variant), loud, 0.94 + Math.random() * 0.12);
      }
      if (state.alarm !== alarmed) {
        alarmed = state.alarm;
        if (alarm) graph.fadeOut(alarm, 1);
        alarm = null;
        if (alarmed) {
          alarm = graph.loop(siren(), graph.air, 2);
          const end = graph.ctx.currentTime + ALARM_SECONDS;
          alarm.level.gain.setTargetAtTime(0, end - 3, 0.8);
          alarm.source.stop(end);
        }
      }
      if (state.kubectl > commands) graph.once(effect("button"), 0.35, 0.6);
      commands = state.kubectl;
    },
    volume(master) {
      loudness = Math.max(0, Math.min(1, master));
      mix();
    },
    music(on) {
      if (on === wantsMusic) return;
      wantsMusic = on;
      elevator();
    },
    pause(on) {
      paused = on;
      mix();
    },
  };
}
