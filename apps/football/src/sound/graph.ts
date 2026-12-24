/**
 * The mix: looped crowd, chants and music, one-shots, the bowl's echo and the limiter. Works on any
 * `BaseAudioContext`, live or offline, and only ever schedules at the times it is given.
 */
import { CueKind, Phase } from "@vektor/football-wasm";
import type { BufferName, Made } from "./bank";
import { bowl, CHANTS, type SoundName } from "./crowd";
import { type Heard, WHISTLES } from "./heard";

export interface Volumes {
  master: number;
  crowd: number;
  effects: number;
  music: number;
}

function gain(ctx: BaseAudioContext, value: number, to: AudioNode): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  node.connect(to);
  return node;
}

/** Nothing leaves this above `top`, whatever comes in. */
export function ceiling(top = 0.9): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1025);
  const knee = 0.6 * top;
  for (let i = 0; i < curve.length; i++) {
    const x = (i - 512) / 512;
    const a = Math.abs(x);
    const y = a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

/** A parameter that is only scheduled anew when its target moves. */
function dial(param: AudioParam, tau: number) {
  let last = Number.NaN;
  return (value: number, at: number): void => {
    if (Math.abs(value - last) <= 0.004) return;
    last = value;
    param.setTargetAtTime(value, at, tau);
  };
}

export function createGraph(ctx: BaseAudioContext) {
  const shaper = ctx.createWaveShaper();
  shaper.curve = ceiling();
  shaper.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 8;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.3;
  limiter.connect(gain(ctx, 1, shaper));
  const master = gain(ctx, 0.8, limiter);
  const crowdBus = gain(ctx, 0.8, master);
  const effectsBus = gain(ctx, 0.8, master);
  const musicBus = gain(ctx, 0, master);
  /** Both fall silent while the menu covers a paused match. */
  const crowd = gain(ctx, 1, crowdBus);
  const effects = gain(ctx, 1, effectsBus);
  const reverb = ctx.createConvolver();
  const wet = gain(ctx, 0.5, master);
  reverb.connect(wet);
  crowd.connect(gain(ctx, 0.5, reverb));
  effects.connect(gain(ctx, 0.35, reverb));

  const bank = new Map<BufferName, AudioBuffer>();
  const store = (stems: Float32Array<ArrayBuffer>[], rate: number): AudioBuffer => {
    const out = ctx.createBuffer(stems.length, stems[0]!.length, rate);
    stems.forEach((s, c) => out.copyToChannel(s, c));
    return out;
  };

  /** A source of a ready buffer, or none while it is still being made. */
  function play(
    name: BufferName,
    at: number,
    loud: number,
    to: AudioNode = effects,
    pan = 0,
    speed = 1,
    loop = false,
  ) {
    const buffer = bank.get(name);
    if (!buffer) return null;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = speed;
    const amp = ctx.createGain();
    amp.gain.value = loud;
    source.connect(amp);
    if (pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      amp.connect(panner).connect(to);
    } else amp.connect(to);
    source.start(at);
    return { source, amp: amp.gain };
  }

  /** The loops: they start as soon as they exist, silent until the mood opens them. */
  const beds: Partial<Record<SoundName, ReturnType<typeof dial>>> = {};
  const bed = (name: SoundName, to: AudioNode, at: number) => {
    const voice = play(name, at, 0, to, 0, 1, true);
    if (voice) beds[name] = dial(voice.amp, name === "theme" ? 0.4 : 0.35);
  };
  const colour = ctx.createBiquadFilter();
  colour.type = "lowpass";
  colour.frequency.value = 2500;
  colour.connect(crowd);
  const colourDial = dial(colour.frequency, 0.4);
  let menuOn = false;
  let raining = false;

  reverb.buffer = store(bowl(ctx.sampleRate), ctx.sampleRate);

  let chantNext = 6;
  let chantTurn = 0;
  let chanting: { amp: AudioParam; source: AudioBufferSourceNode } | null = null;
  let chantEnd = 0;
  let callNext = 3;
  let jeerNext = 0;
  /** Deterministic enough, and no two runs of the same match need to match. */
  let seed = 1;
  const dice = (): number => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;

  function hush(at: number): void {
    if (!chanting) return;
    chanting.amp.setTargetAtTime(0, at, 0.15);
    chanting.source.stop(at + 1);
    chanting = null;
  }

  function chant(at: number, i: number, away: boolean, loud: number): number {
    const name = `chant${i % CHANTS.length}` as SoundName;
    const voice = play(name, at, 0, crowd, away ? 0.55 : -0.2, 1, true);
    if (!voice) return 0;
    const long = voice.source.buffer!.duration * 2;
    // Picked up by a few, carried by all, dying away.
    voice.amp.setValueAtTime(0, at);
    voice.amp.linearRampToValueAtTime(loud, at + 3);
    voice.amp.setValueAtTime(loud, at + long - 3);
    voice.amp.linearRampToValueAtTime(0, at + long);
    voice.source.stop(at + long + 0.1);
    chanting = voice;
    return long;
  }

  return {
    ctx,
    /** A buffer of the `bank` has arrived. */
    add({ name, rate, stems }: Made): void {
      bank.set(name, store(stems, rate));
      const at = ctx.currentTime;
      if (name === "murmur" || name === "excite") bed(name, colour, at);
      else if (name === "rain") bed(name, effects, at);
      else if (name === "theme") bed(name, musicBus, at);
    },
    volumes(v: Volumes, at: number): void {
      for (const [bus, value] of [
        [master, v.master],
        [crowdBus, v.crowd],
        [effectsBus, v.effects],
      ] as const)
        bus.gain.setTargetAtTime(value, at, 0.05);
      musicBus.gain.setTargetAtTime(menuOn ? v.music : 0, at, 0.3);
    },
    /** The menu's theme, over the crowd or instead of a paused match. */
    menu(on: boolean, paused: boolean, v: Volumes, at: number): void {
      menuOn = on;
      musicBus.gain.setTargetAtTime(on ? v.music : 0, at, 0.3);
      crowd.gain.setTargetAtTime(paused ? 0 : on ? 0.5 : 1, at, 0.1);
      effects.gain.setTargetAtTime(paused ? 0 : 1, at, 0.1);
    },
    rain(on: boolean): void {
      raining = on;
    },
    /** Once per frame: follows the mood, starts chants. Allocates only when something starts. */
    mood(h: Heard, at: number): void {
      const tension = Math.max(h.tension[0], 0.8 * h.tension[1]);
      const joy = Math.max(h.joy[0], 0.5 * h.joy[1], 0);
      const gloom = Math.max(0, -h.joy[0]);
      beds.murmur?.(0.34 + 0.1 * tension + 0.12 * joy - 0.12 * gloom, at);
      beds.excite?.(0.75 * tension ** 2 + 0.3 * joy, at);
      beds.rain?.(raining ? 0.22 : 0, at);
      beds.theme?.(0.6, at);
      colourDial(1800 + 6000 * Math.max(tension, joy), at);
      if (chanting && at > chantEnd) chanting = null;
      if (tension > 0.6) chantNext = Math.max(chantNext, at + 4);
      if (!chanting && at >= chantNext) {
        const away = dice() < 0.25 + 0.4 * Math.max(0, h.joy[1]);
        // Each camp owns two tunes.
        const long = chant(at + 0.1, (away ? 2 : 0) + (chantTurn++ % 2), away, away ? 0.22 : 0.42);
        chantEnd = at + long;
        if (long) chantNext = chantEnd + 8 + 18 * dice();
      }
      if (h.tension[1] > 0.45 && at >= jeerNext) {
        jeerNext = at + 9;
        play("jeer", at, 0.22, crowd);
      }
    },
    /** Now and then somebody on the pitch calls for the ball. */
    calls(at: number, loud: number, pan: number): void {
      if (at < callNext) return;
      callNext = at + 1.5 + 4 * dice();
      play("call", at, 0.12 * loud, effects, pan, 0.8 + 0.5 * dice());
    },
    /** A cue of the ball, placed. */
    cue(kind: number, strength: number, at: number, loud: number, pan: number): void {
      const hard = Math.min(1, strength / 30);
      const vary = 0.94 + 0.12 * dice();
      if (kind === CueKind.kick) {
        play("kick", at, (0.25 + 0.75 * hard) * loud, effects, pan, (0.85 + 0.35 * hard) * vary);
        if (strength < 14) play("boot", at, 0.3 * loud, effects, pan, vary);
      } else if (kind === CueKind.bounce)
        play("bounce", at, Math.min(0.5, strength / 20) * loud, effects, pan, vary);
      else if (kind === CueKind.frame)
        play("post", at, (0.35 + 0.65 * hard) * loud, effects, pan, vary);
      else if (kind === CueKind.net) play("net", at, (0.3 + 0.5 * hard) * loud, effects, pan);
      else if (kind === CueKind.touch) play("boot", at, 0.14 * loud, effects, pan, vary);
      else if (kind === CueKind.tackle) play("scuff", at, 0.5 * loud, effects, pan, vary);
      else if (kind === CueKind.save) play("boot", at, 0.8 * loud, effects, pan, 0.6 * vary);
    },
    whistle(phase: number, at: number): void {
      WHISTLES[phase]?.forEach(([from], i) =>
        play(`whistle${phase * 8 + i}`, at + from, 0.3, effects),
      );
      if (phase === Phase.freeKick || phase === Phase.penalty) play("jeer", at + 0.3, 0.2, crowd);
      if (phase === Phase.halfTime || phase === Phase.fullTime) {
        hush(at);
        play("gong", at + 3, 0.3);
        play("applause", at + 1, 0.5, crowd);
      }
    },
    goal(team: number, at: number): void {
      hush(at);
      const home = team === 0;
      play("roar", at, home ? 1.7 : 0.6, crowd, home ? 0 : 0.55);
      if (!home) play("groan", at, 0.5, crowd);
      play("applause", at + 2, home ? 0.5 : 0.2, crowd);
      play("gong", at + 6, 0.3);
      // The goal's own song.
      chant(at + 7.5, home ? 1 : 3, !home, home ? 0.55 : 0.3);
      chantEnd = at + 30;
      chantNext = at + 40;
    },
    miss(team: number, at: number): void {
      play("groan", at + 0.1, team === 0 ? 0.75 : 0.45, crowd);
      if (team === 0) play("applause", at + 1.8, 0.3, crowd);
    },
    /** For the offline render. */
    chant,
  };
}
export type Graph = ReturnType<typeof createGraph>;
