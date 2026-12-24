/**
 * The mix: looped crowd, chants and music, one-shots, the bowl's echo and the limiter. Works on any
 * `BaseAudioContext`, live or offline, and only ever schedules at the times it is given.
 */
import { CueKind } from "@vektor/football-wasm";
import { type Chant, SONGS } from "../mood";
import type { BufferName, Made } from "./bank";
import { bowl, type SoundName } from "./crowd";
import { WHISTLES } from "./heard";

/** Of `Mood`: per camp, home and away. */
export interface Feeling {
  readonly tension: ArrayLike<number>;
  readonly joy: ArrayLike<number>;
}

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
  // After the sliders: what is turned down does not echo either.
  crowdBus.connect(gain(ctx, 0.5, reverb));
  effectsBus.connect(gain(ctx, 0.35, reverb));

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

  interface Sung {
    source: AudioBufferSourceNode;
    amp: AudioParam;
    song: number;
    /** When beat 0 was, in the context's time. */
    from: number;
    loud: number;
  }
  const sung: (Sung | null)[] = [null, null];
  let callNext = 3;
  let jeerNext = 0;
  /** Deterministic enough, and no two runs of the same match need to match. */
  let seed = 1;
  const dice = (): number => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;

  function hush(camp: number, at: number): void {
    const s = sung[camp];
    if (!s) return;
    s.amp.setTargetAtTime(0, at, 0.3);
    s.source.stop(at + 1.5);
    sung[camp] = null;
  }

  /** What a camp sings now, to the beat of the stands. */
  function sing(camp: number, c: Chant, at: number): void {
    const song = SONGS[c.song];
    if (!song || c.share <= 0) return hush(camp, at);
    const beat = 60 / song.bpm;
    const from = at - c.beat * beat;
    const loud = c.share * (camp ? 0.3 : 0.45);
    let s = sung[camp];
    // Another song, or the match has jumped or waited.
    if (s && (s.song !== c.song || Math.abs(from - s.from) > 0.12)) hush(camp, at);
    s = sung[camp] ?? null;
    if (!s) {
      const buffer = bank.get(`chant${camp}.${c.song}`);
      if (!buffer) return;
      // Not by `play`: it begins at the right place in the song.
      const source = ctx.createBufferSource();
      const amp = ctx.createGain();
      const panner = ctx.createStereoPanner();
      source.buffer = buffer;
      source.loop = true;
      amp.gain.value = 0;
      panner.pan.value = camp ? 0.55 : -0.2;
      source.connect(amp).connect(panner).connect(crowd);
      source.start(at, (((c.beat % song.beats) + song.beats) % song.beats) * beat);
      s = sung[camp] = { source, amp: amp.gain, song: c.song, from, loud: -1 };
    }
    if (Math.abs(s.loud - loud) > 0.02) {
      s.loud = loud;
      s.amp.setTargetAtTime(loud, at, 0.5);
    }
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
    /** Once per frame: follows the mood. Allocates only when something starts. */
    mood(h: Feeling, at: number): void {
      const tension = Math.max(h.tension[0]!, 0.8 * h.tension[1]!);
      const joy = Math.max(h.joy[0]!, 0.5 * h.joy[1]!, 0);
      const gloom = Math.max(0, -h.joy[0]!);
      beds.murmur?.(0.34 + 0.1 * tension + 0.12 * joy - 0.12 * gloom, at);
      beds.excite?.(0.75 * tension ** 2 + 0.3 * joy, at);
      beds.rain?.(raining ? 0.22 : 0, at);
      beds.theme?.(0.6, at);
      colourDial(1800 + 6000 * Math.max(tension, joy), at);
      if (h.tension[1]! > 0.45 && at >= jeerNext) {
        jeerNext = at + 9;
        play("jeer", at, 0.22, crowd);
      }
    },
    /** `Mood.chants`. */
    chants(chants: readonly Chant[], at: number): void {
      sing(0, chants[0]!, at);
      sing(1, chants[1]!, at);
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
      else if (kind === CueKind.block) play("bounce", at, 0.5 * loud, effects, pan, 1.3 * vary);
      else if (kind === CueKind.bump || kind === CueKind.slide)
        play("scuff", at, 0.35 * loud, effects, pan, vary);
      else if (kind === CueKind.foul) play("jeer", at + 0.4, 0.1 + 0.2 * strength, crowd);
      else if (kind === CueKind.card) play("jeer", at + 0.2, 0.3, crowd);
      else if (kind === CueKind.offside) play("groan", at + 0.3, 0.2, crowd);
      else if (kind === CueKind.substitute) play("applause", at, 0.25, crowd);
    },
    whistle(phase: number, at: number): void {
      WHISTLES[phase]?.forEach(([from], i) =>
        play(`whistle${phase * 8 + i}`, at + from, 0.3, effects),
      );
    },
    /** Half or full time. */
    interval(at: number): void {
      hush(0, at);
      hush(1, at);
      play("gong", at + 3, 0.3);
      play("applause", at + 1, 0.5, crowd);
    },
    goal(team: number, at: number): void {
      const home = team === 0;
      play("roar", at, home ? 1.7 : 0.6, crowd, home ? 0 : 0.55);
      if (!home) play("groan", at, 0.5, crowd);
      play("applause", at + 2, home ? 0.5 : 0.2, crowd);
      play("gong", at + 6, 0.3);
    },
    miss(team: number, at: number): void {
      play("groan", at + 0.1, team === 0 ? 0.75 : 0.45, crowd);
      if (team === 0) play("applause", at + 1.8, 0.3, crowd);
    },
  };
}
export type Graph = ReturnType<typeof createGraph>;
