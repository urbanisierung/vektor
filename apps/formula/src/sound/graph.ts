/**
 * The mix: the own car, six others, wind and weather, crowd, shots and themes, and a limiter. Works
 * on any `BaseAudioContext`, live or offline, and only ever schedules at the times it is given.
 */
import {
  buffer,
  contactVoice,
  dial,
  driveVoice,
  engineLoops,
  engineVoice,
  filter,
  gain,
  loop,
  type Samples,
  SINGLE_SEATER,
  tyreVoice,
  wallEcho,
} from "@vektor/racing/sound";
import { type Frame, VOICES } from "./hear";
import * as made from "./synth";

export interface Volumes {
  master: number;
  /** Engines, tyres, wind. */
  cars: number;
  /** Crowd, helicopter, rain, horns. */
  world: number;
  music: number;
}

export type Theme = "off" | "menu" | "podium";

/** Nothing leaves above `top`, whatever comes in. */
export function ceiling(top = 0.93): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1025);
  const knee = 0.65 * top;
  for (let i = 0; i < curve.length; i++) {
    const x = (i - 512) / 512;
    const a = Math.abs(x);
    const y = a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

/** The engine without what `driveVoice` says better. */
const ENGINE = { ...SINGLE_SEATER, turbo: 0, electric: 0 };

export function createGraph(ctx: BaseAudioContext) {
  const shaper = ctx.createWaveShaper();
  shaper.curve = ceiling();
  shaper.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 10;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  // The compressor adds make-up gain: take it back.
  limiter.connect(gain(ctx, 0.75, shaper));
  const master = gain(ctx, 0.8, limiter);
  const carBus = gain(ctx, 0.85, master);
  const worldBus = gain(ctx, 0.8, master);
  const musicBus = gain(ctx, 0, master);
  /** Both fall silent while the race stands. */
  const cars = gain(ctx, 1, carBus);
  const world = gain(ctx, 1, worldBus);
  /** Under the helmet the outside is dull. */
  const helmet = filter(ctx, "lowpass", 16_000, 0.5, world);

  /** All that the own car says: walls give it back. */
  const mine = gain(ctx, 1, cars);
  const loops = engineLoops(ctx, ENGINE);
  const own = engineVoice(ctx, loops, mine, true);
  const drive = driveVoice(ctx, mine);
  const others = Array.from({ length: VOICES }, () => engineVoice(ctx, loops, cars, false));
  const carOf = new Int16Array(VOICES).fill(-1);
  const tyres = tyreVoice(ctx, mine);
  const contact = contactVoice(ctx, mine);
  const echo = wallEcho(ctx, mine, cars);

  const of = (data: Samples): AudioBuffer => buffer(ctx, data, made.RATE);
  const white = of(made.noise());
  const bed = (from: AudioBuffer, to: AudioNode, tau = 0.1) => {
    const amp = gain(ctx, 0, to);
    loop(ctx, from, amp);
    return dial(amp.gain, tau);
  };
  const windShape = filter(ctx, "bandpass", 500, 0.45, cars);
  const wind = bed(white, windShape);
  const windHz = dial(windShape.frequency, 0.2);
  const buffet = bed(of(made.buffet()), cars, 0.15);
  const spray = bed(white, filter(ctx, "highpass", 2400, 0.6, cars));
  const scrape = bed(of(made.sparks()), mine, 0.02);
  const rain = bed(of(made.rain()), helmet, 0.6);
  const crowd = bed(of(made.crowd()), helmet, 0.35);
  const chopper = bed(of(made.helicopter()), helmet, 1.2);

  const shots = {
    pop: [0, 1, 2, 3].map((i) => of(made.pop(i))),
    crash: of(made.crash()),
    light: of(made.beep(520, 0.22)),
    go: of(made.beep(1040, 0.7)),
    sector: of(made.beep(1560, 0.07)),
    horn: of(made.horn()),
    gun: of(made.gun()),
  };
  function shot(from: AudioBuffer, at: number, loud: number, to: AudioNode, pan = 0, speed = 1) {
    const source = ctx.createBufferSource();
    source.buffer = from;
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
  }

  // The themes are made when first wanted: a race may never need them.
  let playing: Theme = "off";
  let song: AudioBufferSourceNode | undefined;
  const songs = new Map<Theme, AudioBuffer>();

  const level = {
    master: dial(master.gain, 0.05),
    cars: dial(carBus.gain, 0.05),
    world: dial(worldBus.gain, 0.05),
    music: dial(musicBus.gain, 0.4),
    carsOn: dial(cars.gain, 0.05),
    worldOn: dial(world.gain, 0.05),
    helmet: dial(helmet.frequency, 0.1),
  };
  let load = 0;
  let pops = 0;

  return {
    ctx,
    volumes(v: Volumes, at: number): void {
      level.master(v.master, at);
      level.cars(v.cars, at);
      level.world(v.world, at);
    },
    theme(name: Theme, volume: number, at: number): void {
      level.music(name === "off" ? 0 : volume, at);
      if (name === playing) return;
      playing = name;
      song?.stop(at + 0.5);
      song = undefined;
      if (name === "off") return;
      let found = songs.get(name);
      if (!found) songs.set(name, (found = of(made.theme(name === "podium"))));
      song = ctx.createBufferSource();
      song.buffer = found;
      song.loop = true;
      song.connect(musicBus);
      song.start(at);
    },
    pause(paused: boolean, at: number): void {
      level.carsOn(paused ? 0 : 1, at);
      level.worldOn(paused ? 0 : 1, at);
    },
    /** Once per frame of a running race. */
    frame(f: Frame, inside: boolean, at: number): void {
      own.set(f.own, at);
      // Lifting at high revolutions, the exhaust bangs.
      if (load > 0.6 && f.own.load < 0.25 && f.own.rpm > 9000)
        pops = 3 + Math.floor(Math.random() * 3);
      load = f.own.load;
      if (pops > 0 && Math.random() < 0.3) {
        pops--;
        const from = shots.pop[pops % shots.pop.length]!;
        shot(
          from,
          at + Math.random() * 0.03,
          f.own.level * 0.5,
          cars,
          f.own.pan,
          0.8 + Math.random() * 0.5,
        );
      }
      drive.set(f.drive, at);
      tyres.set(f.tyres, at);
      contact.set(f.contact, at);
      echo.set(f.echo, at);
      for (let v = 0; v < VOICES; v++) {
        const other = f.others[v]!;
        // A voice that takes another car must not sweep across: it starts silent.
        const changed = other.car !== carOf[v];
        carOf[v] = other.car;
        if (changed) {
          const was = other.level;
          other.level = 0;
          others[v]!.set(other, at);
          other.level = was;
        } else others[v]!.set(other, at);
      }
      wind(0.28 * f.wind, at);
      windHz(300 + 900 * f.wind, at);
      buffet(0.4 * f.buffet, at);
      spray(0.14 * f.spray, at);
      scrape(0.22 * f.contact.floor * f.contact.level, at);
      rain(0.24 * f.rain, at);
      crowd(0.45 * f.crowd, at);
      level.helmet(inside ? 3200 : 16_000, at);
    },
    /** 0..1: the helicopter of the television, over the start and the finish. */
    helicopter(amount: number, at: number): void {
      chopper(0.25 * amount, at);
    },
    light(at: number): void {
      shot(shots.light, at, 0.35, world);
    },
    go(at: number): void {
      shot(shots.go, at, 0.35, world);
    },
    sector(at: number): void {
      shot(shots.sector, at, 0.12, world);
    },
    finish(at: number): void {
      shot(shots.horn, at, 0.5, world);
    },
    shift(at: number, up: boolean): void {
      own.shift(at, up);
      if (up) shot(shots.pop[0]!, at, 0.35, cars, 0, 1.5);
    },
    /** `strength`: m/s of the blow. */
    hit(at: number, strength: number, loud_: number, pan: number): void {
      const hard = Math.min(1, strength / 12);
      shot(shots.crash, at, loud_ * (0.25 + 0.75 * hard), cars, pan, 1.25 - 0.45 * hard);
    },
    /** A wheel gun at a stop. */
    gun(at: number): void {
      shot(shots.gun, at, 0.5, world);
      shot(shots.gun, at + 1.7, 0.45, world, 0.2, 1.08);
    },
  };
}
export type Graph = ReturnType<typeof createGraph>;
