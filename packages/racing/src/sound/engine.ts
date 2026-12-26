/** The engine of one car: its loops blended by revolutions and load, turbo and electric motor on top. */
import { layers } from "./mix";
import { buffer, dial, filter, gain, loop } from "./nodes";
import type { EngineSheet } from "./sheet";
import { engineLoop } from "./synth";

/** Enough for what an engine has to say. */
const RATE = 32_000;

export interface EngineLoops {
  readonly sheet: EngineSheet;
  /** Per anchor. */
  readonly on: readonly AudioBuffer[];
  readonly off: readonly AudioBuffer[];
}

/** Made once and shared by all cars of a kind. About a second of work on a slow phone. */
export function engineLoops(ctx: BaseAudioContext, sheet: EngineSheet): EngineLoops {
  const make = (load: number): AudioBuffer[] =>
    sheet.anchors.map((rpm) => buffer(ctx, engineLoop(RATE, sheet, rpm, load), RATE));
  return { sheet, on: make(1), off: make(0) };
}

export interface EngineState {
  rpm: number;
  /** 0 dragging .. 1 pulling. */
  load: number;
  level: number;
  pan: number;
  /** Everything above is lost: air, distance, a helmet. */
  bright: number;
  /** Doppler and the like. */
  pitch: number;
  /** -1..1 what the electric motor takes or gives. */
  flow: number;
}

export interface EngineVoice {
  set(state: EngineState, at: number): void;
  /** A change of gear: the drive is cut for a moment. */
  shift(at: number, up: boolean): void;
}

/** `full`: the own car, with coasting loops, turbo, motor and limiter. */
export function engineVoice(
  ctx: BaseAudioContext,
  loops: EngineLoops,
  out: AudioNode,
  full: boolean,
): EngineVoice {
  const { sheet } = loops;
  const panner = ctx.createStereoPanner();
  panner.connect(out);
  const level = gain(ctx, 0, panner);
  const air = filter(ctx, "lowpass", 16_000, 0.5, level);
  /** Dips for a shift and chops at the limiter. */
  const cut = gain(ctx, 1, air);
  const stems = (of: readonly AudioBuffer[]) =>
    of.map((one) => {
      const amp = gain(ctx, 0, cut);
      const source = loop(ctx, one, amp);
      return { amp: dial(amp.gain, 0.035), rate: dial(source.playbackRate, 0.025) };
    });
  const on = stems(loops.on);
  const off = full ? stems(loops.off) : undefined;
  const weights = new Float32Array(sheet.anchors.length);

  const tone = (type: OscillatorType, to: AudioNode) => {
    const amp = gain(ctx, 0, to);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.connect(amp);
    osc.start();
    return { amp: dial(amp.gain, 0.06), hz: dial(osc.frequency, 0.03) };
  };
  const turbo = full && sheet.turbo > 0 ? tone("sine", level) : undefined;
  const turbo2 = full && sheet.turbo > 0 ? tone("sine", level) : undefined;
  const motor = full && sheet.electric > 0 ? tone("triangle", level) : undefined;
  let chop: ((value: number, at: number) => void) | undefined;
  if (full) {
    const depth = gain(ctx, 0, ctx.destination);
    depth.disconnect();
    depth.connect(cut.gain);
    const square = ctx.createOscillator();
    square.type = "square";
    square.frequency.value = 22;
    square.connect(depth);
    square.start();
    chop = dial(depth.gain, 0.01);
  }

  const set = {
    level: dial(level.gain, 0.06),
    pan: dial(panner.pan, 0.05),
    bright: dial(air.frequency, 0.08),
  };
  let spool = 0;
  let last = 0;
  return {
    set(s, at) {
      set.level(s.level, at);
      set.pan(s.pan, at);
      set.bright(s.bright, at);
      layers(s.rpm, sheet.anchors, weights);
      // Equal power between pulling and dragging, too.
      const pull = off ? Math.sin((s.load * Math.PI) / 2) : 0.55 + 0.45 * s.load;
      const drag = Math.cos((s.load * Math.PI) / 2);
      for (let i = 0; i < weights.length; i++) {
        const rate = (s.rpm / sheet.anchors[i]!) * s.pitch;
        on[i]!.rate(rate, at);
        on[i]!.amp(weights[i]! * pull, at);
        off?.[i]!.rate(rate, at);
        off?.[i]!.amp(weights[i]! * drag * 0.6, at);
      }
      // The turbo takes its time to spin up and down.
      const dt = Math.max(0, Math.min(0.1, at - last));
      last = at;
      const share = Math.min(1, s.rpm / sheet.limit);
      spool += (s.load * share - spool) * (1 - Math.exp(-dt / (s.load > spool ? 0.35 : 0.7)));
      const whistle = sheet.turbo * (0.3 + 0.7 * spool) * s.pitch;
      turbo?.hz(whistle, at);
      turbo?.amp(0.022 * spool * spool, at);
      turbo2?.hz(whistle * 1.52, at);
      turbo2?.amp(0.008 * spool * spool, at);
      motor?.hz(Math.max(40, sheet.electric * s.rpm * s.pitch), at);
      motor?.amp(0.03 * Math.abs(s.flow) * (s.flow < 0 ? 1.3 : 1), at);
      chop?.(s.rpm > sheet.limit && s.load > 0.5 ? 0.45 : 0, at);
    },
    shift(at, up) {
      cut.gain.cancelScheduledValues(at);
      cut.gain.setValueAtTime(up ? 0.15 : 1.35, at);
      cut.gain.setTargetAtTime(1, at + (up ? 0.035 : 0.05), 0.015);
    },
  };
}
