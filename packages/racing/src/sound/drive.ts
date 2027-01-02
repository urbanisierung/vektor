/** What turns beside the engine: gears that mesh, an electric motor, a turbo that spools and sighs. */
import { buffer, dial, filter, gain, loop } from "./nodes";
import { random, seamless } from "./synth";

const RATE = 32_000;

export interface DriveSheet {
  /** Teeth on the shaft of the engine, and on the last pair before the wheels: a tone each. */
  teeth: readonly [engine: number, wheels: number];
  /** Of the electric motor: turns for one of the engine, and its poles. */
  motor: readonly [ratio: number, poles: number];
  /** Of the turbo's wheel: Hz standing and at its fastest. */
  turbo: readonly [hz: number, most: number];
}

/** Straight-cut gears, a motor at the crank, one large turbo. */
export const SINGLE_SEATER_DRIVE: DriveSheet = {
  teeth: [19, 53],
  motor: [3.4, 3],
  turbo: [1700, 6400],
};

export interface DriveState {
  rpm: number;
  /** Turns a second of the driven wheels. */
  wheels: number;
  /** 0 off the throttle .. 1 on it. */
  load: number;
  /** 0 still .. 1 at its fastest. */
  turbo: number;
  /** -1 the motor brakes .. 1 it pushes. */
  flow: number;
  level: number;
  pitch: number;
  /** 0 closed .. 1 it slips: plates that rub while the car gets going. */
  clutch?: number;
}

export interface DriveVoice {
  set(state: DriveState, at: number): void;
}

/** Where a turbo stands that nobody reports: it follows the engine, slower down than up. */
export function spool(turbo: number, load: number, share: number, dt: number): number {
  const want = load * Math.min(1, share);
  return turbo + (want - turbo) * (1 - Math.exp(-dt / (want > turbo ? 0.35 : 0.7)));
}

export function driveVoice(
  ctx: BaseAudioContext,
  out: AudioNode,
  sheet: DriveSheet = SINGLE_SEATER_DRIVE,
): DriveVoice {
  const master = gain(ctx, 0, out);
  const tone = (type: OscillatorType, tau = 0.03) => {
    const amp = gain(ctx, 0, master);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.connect(amp);
    osc.start();
    return { amp: dial(amp.gain, 0.05), hz: dial(osc.frequency, tau) };
  };
  const mesh = tone("triangle");
  const last = tone("triangle");
  const motor = tone("sine");
  const whine = tone("sine");
  const whistle = tone("sine");
  const ring = tone("sine");
  const dice = random(41);
  const air = buffer(
    ctx,
    seamless(RATE * 2, RATE, () => dice() * 2 - 1),
    RATE,
  );
  /** Air that the closed throttle sends back through the wheel. */
  const sighs = gain(ctx, 0, master);
  const throat = filter(ctx, "bandpass", 2000, 1.6, sighs);
  loop(ctx, air, throat);
  const sigh = dial(sighs.gain, 0.03);
  const throatHz = dial(throat.frequency, 0.04);
  const plates = gain(ctx, 0, master);
  const rubbing = filter(ctx, "bandpass", 420, 3, plates);
  loop(ctx, air, rubbing);
  const rub = dial(plates.gain, 0.05);
  const rubHz = dial(rubbing.frequency, 0.05);
  const level = dial(master.gain, 0.06);
  return {
    set(s, at) {
      level(s.level, at);
      const turning = Math.min(1, s.wheels / 20);
      const loaded = 0.35 + 0.65 * Math.max(s.load, Math.abs(s.flow));
      mesh.hz(Math.max(40, (s.rpm / 60) * sheet.teeth[0] * s.pitch), at);
      mesh.amp(0.02 * loaded * turning, at);
      last.hz(Math.max(40, s.wheels * sheet.teeth[1] * s.pitch), at);
      last.amp(0.03 * loaded * turning, at);
      // A motor hums by its poles and sings by its switches, louder as a brake.
      const turns = (s.rpm / 60) * sheet.motor[0] * s.pitch;
      const works = Math.abs(s.flow) * (s.flow < 0 ? 1.35 : 1);
      motor.hz(Math.max(40, turns * sheet.motor[1]), at);
      motor.amp(0.034 * works, at);
      whine.hz(Math.max(40, turns * sheet.motor[1] * 2), at);
      whine.amp(0.015 * works, at);
      const fast = sheet.turbo[0] + (sheet.turbo[1] - sheet.turbo[0]) * s.turbo;
      whistle.hz(fast * s.pitch, at);
      // At its most for half of a lap: a steady tone must not stick out.
      whistle.amp(0.006 * s.turbo ** 2 * (0.45 + 0.55 * s.load), at);
      ring.hz(fast * 1.5 * s.pitch, at);
      ring.amp(0.005 * s.turbo ** 2 * s.load, at);
      // Out of a wheel that still turns while nobody wants its air.
      sigh(0.3 * s.turbo ** 1.5 * (1 - s.load) ** 2, at);
      throatHz(900 + 2600 * s.turbo, at);
      // Held open it is still: it rubs when the wheels begin to turn, and its tone falls as the two come together.
      const slips = s.clutch ?? 0;
      rub(0.16 * slips * s.load * Math.min(1, s.wheels), at);
      rubHz(260 + 420 * slips, at);
    },
  };
}
