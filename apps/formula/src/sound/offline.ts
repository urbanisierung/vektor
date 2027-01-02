/** The key moments rendered without speakers, for `render.mjs`. */
import { Car, CAR_STRIDE, LAYOUT, openDesk, openRoad, Word } from "@vektor/formula-wasm";
import wasm from "@vektor/formula-wasm/sim.wasm?url";
import { loadSim } from "@vektor/shell";
import { CIRCUITS } from "../circuits";
import { createGraph, type Graph } from "./graph";
import { createFrame, createHearing, type Frame, type Listening } from "./hear";

const volumes = { master: 0.8, cars: 0.85, world: 0.8, music: 0.6 };

interface Moment {
  seconds: number;
  /** Sixty times a second. */
  frame?(f: Frame, t: number, g: Graph): void;
  begin?(g: Graph): void;
  inside?: boolean;
  /** Out of the real sim instead of `frame`: the computer drives on this circuit, in a race or alone, heard after so many seconds. */
  driven?: { track: number; after: number; race?: boolean };
}

/** An own car at full throttle, up through the gears from `gear` for `t` seconds. */
function pull(f: Frame, t: number, g: Graph, at: number): void {
  const gear = Math.min(8, 1 + Math.floor(t / 0.85));
  const into = t - (gear - 1) * 0.85;
  f.own.rpm = gear === 1 ? 7000 + into * 5600 : 9300 + Math.min(2700, into * (3400 - 250 * gear));
  f.own.load = 1;
  f.own.level = 0.7;
  f.own.flow = 0.8;
  const speed = Math.min(88, 14 * t);
  f.tyres.speed = speed;
  f.tyres.level = 0.75;
  f.wind = (speed / 90) ** 2;
  if (gear > 1 && into < 1 / 60) g.shift(at, true);
  gears(f, speed, Math.min(1, t / 2));
}

/** What turns and scrubs beside an engine at that speed. */
function gears(f: Frame, speed: number, turbo: number): void {
  Object.assign(f.drive, { rpm: f.own.rpm, load: f.own.load, flow: f.own.flow, level: 0.56 });
  f.drive.wheels = speed / 2.23;
  f.drive.turbo = turbo;
  f.contact.speed = speed;
  f.contact.level = 0.75;
}

const MOMENTS: Record<string, Moment> = {
  /** Five lights over idling cars, and away. */
  start: {
    seconds: 9,
    frame(f, t, g) {
      f.own.level = 0.7;
      f.own.rpm = t < 6 ? 4200 + (t > 3 ? 5000 + 700 * Math.sin(t * 9) : 0) : 9000 + 1000 * (t - 6);
      f.own.load = t > 3 ? 0.8 : 0.1;
      f.crowd = 0.8;
      for (let v = 0; v < 6; v++) {
        const o = f.others[v]!;
        o.car = v + 1;
        o.level = 0.15;
        o.rpm = f.own.rpm * (0.93 + 0.02 * v);
        o.load = f.own.load;
        o.pan = v % 2 ? 0.5 : -0.5;
      }
      for (let i = 0; i < 5; i++) if (Math.abs(t - (1 + i * 0.9)) < 1 / 120) g.light(t);
      if (Math.abs(t - 6) < 1 / 120) g.go(t);
      g.helicopter(1, t);
    },
  },
  gears: { seconds: 8, frame: (f, t, g) => pull(f, t, g, t) },
  cockpit: { seconds: 8, inside: true, frame: (f, t, g) => pull(f, t, g, t) },
  /** Braking from the top into a slow bend: down the gears, the exhaust bangs, a wheel stands, a kerb. */
  braking: {
    seconds: 7,
    frame(f, t, g) {
      f.own.level = 0.7;
      const braking = t > 1.5 && t < 4.5;
      const gear = braking ? 8 - Math.floor((t - 1.5) * 2) : t <= 1.5 ? 8 : 3;
      f.own.rpm = braking
        ? 9500 + 2200 * (((t - 1.5) * 2) % 1 < 0.2 ? 1 : 1 - (((t - 1.5) * 2) % 1))
        : 11_200;
      f.own.load = braking ? 0 : 1;
      f.own.flow = braking ? -1 : 0.6;
      f.tyres.speed = braking ? 86 - (t - 1.5) * 22 : t <= 1.5 ? 86 : 25 + (t - 4.5) * 12;
      f.tyres.level = 0.75;
      gears(f, f.tyres.speed, braking ? Math.max(0, 1 - (t - 1.5) * 1.2) : 1);
      f.contact.locked = t > 3.2 && t < 3.8 ? 0.8 : 0;
      f.contact.scrub = t > 3.8 && t < 4.6 ? 1 : 0;
      f.tyres.slip = t > 3.8 && t < 5.2 ? 1.6 : 0.4;
      f.tyres.kerb = t > 4.4 && t < 5.4 ? 0.5 : 0;
      f.tyres.gravel = t > 5.8 ? 1 : 0;
      f.wind = (f.tyres.speed / 90) ** 2;
      if (braking && ((t - 1.5) * 2) % 1 < 1 / 30 && gear < 8) g.shift(t, false);
    },
  },
  /** A television camera: two cars come, pass and leave. */
  passing: {
    seconds: 8,
    frame(f, t) {
      f.own.level = 0;
      for (let v = 0; v < 2; v++) {
        const o = f.others[v]!;
        const x = (t - 3.5 - v * 0.7) * 80;
        const far = Math.hypot(x, 9);
        o.car = v + 1;
        o.level = 1 / (1 + (far / 14) ** 1.35);
        o.pan = Math.max(-0.85, Math.min(0.85, (x / far) * 0.85));
        o.pitch = 343 / (343 + (80 * x) / far);
        o.rpm = 11_300;
        o.load = 1;
        o.bright = 900 + 15_000 * o.level;
      }
      f.crowd = 0.3 + (t > 3 && t < 5 ? 0.5 : 0);
    },
  },
  rain: {
    seconds: 6,
    frame(f, t, g) {
      f.own.level = 0.6;
      f.own.rpm = 10_500;
      f.own.load = 0.6;
      f.rain = 1;
      f.spray = 1;
      f.wind = 0.6;
      f.tyres.speed = 70;
      f.tyres.level = 0.75;
      gears(f, 70, 0.7);
      f.contact.floor = t > 2 && t < 2.4 ? 1 : 0;
      if (Math.abs(t - 4) < 1 / 120) g.hit(t, 9, 1, -0.3);
    },
  },
  /** One after the other, over a car that only rolls: scrub, slide, a wheel that stands, a flat side from fast to slow, the floor. */
  rubber: {
    seconds: 15,
    frame(f, t) {
      const speed = t < 9 ? 50 : Math.max(4, 75 - (t - 9) * 17);
      Object.assign(f.own, { level: 0.25, rpm: 7000, load: 0 });
      Object.assign(f.tyres, { speed, level: 0.75, slip: t > 3 && t < 5 ? 1.6 : 0 });
      gears(f, speed, 0);
      f.contact.scrub = t > 1 && t < 3 ? 1 : 0;
      f.contact.locked = t > 6 && t < 8 ? 1 : 0;
      f.contact.flat = t > 9 && t < 13 ? 0.6 : 0;
      f.contact.turns = speed / 2.23;
      f.contact.floor = t > 13.5 && t < 14.5 ? 1 : 0;
    },
  },
  /** At full speed: open road, a wall on the left, a tunnel, and then behind another car. */
  around: {
    seconds: 10,
    frame(f, t) {
      Object.assign(f.own, { level: 0.7, rpm: 11_000, load: 1, flow: 0.5 });
      Object.assign(f.tyres, { speed: 75, level: 0.75 });
      gears(f, 75, 1);
      f.echo.left = t > 2 && t < 4 ? 3 : Infinity;
      f.echo.roof = t > 4.5 && t < 7 ? 1 : 0;
      const draft = t > 7.5 ? 1 : 0;
      f.wind = 0.7 * (1 - 0.6 * draft);
      f.buffet = 0.7 * draft;
    },
  },
  lap: { seconds: 30, inside: true, driven: { track: 0, after: 20 } },
  street: { seconds: 30, inside: true, driven: { track: 10, after: 45 } },
  /** The clutch bites: lights out after 6.6 s. */
  launch: { seconds: 6, inside: true, driven: { track: 0, after: 5, race: true } },
  pack: { seconds: 20, inside: true, driven: { track: 1, after: 22, race: true } },
  finish: {
    seconds: 6,
    frame(f, t, g) {
      f.own.level = 0.4;
      f.own.rpm = 7000;
      f.crowd = 1;
      if (Math.abs(t - 0.5) < 1 / 120) g.finish(t);
      if (Math.abs(t - 3.5) < 1 / 120) g.gun(t);
    },
  },
  menu: { seconds: 17, begin: (g) => g.theme("menu", volumes.music, 0) },
  podium: { seconds: 21, begin: (g) => g.theme("podium", volumes.music, 0) },
  /** Everything at once, far too loud: the ceiling has to hold. */
  worst: {
    seconds: 5,
    begin(g) {
      g.volumes({ master: 1, cars: 1, world: 1, music: 1 }, 0);
      g.theme("menu", 1, 0);
    },
    frame(f, t, g) {
      pull(f, t, g, t);
      f.own.level = 1;
      f.crowd = f.rain = f.spray = f.buffet = f.wind = 1;
      f.tyres.slip = 2;
      f.tyres.kerb = f.echo.roof = 1;
      f.echo.left = f.echo.right = 1;
      Object.assign(f.contact, { scrub: 1, locked: 1, flat: 1, turns: 30, floor: 1, level: 1 });
      f.others.forEach((o, v) => Object.assign(o, { car: v + 1, level: 1, rpm: 11_000, load: 1 }));
      if (t % 0.5 < 1 / 60) g.hit(t, 15, 1, 0);
    },
  },
};

export const NAMES = Object.keys(MOMENTS);

/** The game without its picture: sim, hearing, and the mix at the time of every frame. */
async function drive(moment: Moment, graph: Graph, f: Frame): Promise<void> {
  const { track, after, race } = moment.driven!;
  const sim = await loadSim(new Uint8Array(await (await fetch(wasm)).arrayBuffer()), LAYOUT);
  sim.solo(0, 1, track, 1);
  const desk = openDesk(sim);
  if (race) desk.race(3, 9, 19, 0.5);
  else desk.trial();
  desk.autopilot(true);
  const { length, nodes } = openRoad(sim, track);
  const hearing = createHearing(length, undefined, {
    left: nodes.map((n) => n.left.wall),
    right: nodes.map((n) => n.right.wall),
    roof: CIRCUITS[track]!.tunnel,
  });
  const ear: Listening = {
    x: 0,
    y: 0,
    z: 0,
    fx: 0,
    fz: -1,
    own: 0,
    inside: moment.inside ?? false,
    outside: false,
  };
  let gear = 0;
  for (let i = 0; i < (after + moment.seconds) * 60; i++) {
    sim.step();
    sim.view(1);
    const { floats, words } = sim;
    const at = i / 60 - after;
    [ear.x, ear.y, ear.z] = [floats[0]!, floats[1]!, floats[2]!];
    [ear.fx, ear.fz] = [floats[Car.vel]!, floats[Car.vel + 2]!];
    hearing.hear(f, floats, words, ear, 1 / 60);
    if (at < 0) continue;
    graph.frame(f, ear.inside, at);
    const now = (words[Word.cars]! >> 12) & 15;
    if (now !== gear) graph.shift(at, now > gear);
    gear = now;
  }
  if (!(f.own.rpm > 0) || floatsBad(sim.floats)) throw new Error("the sim fell silent");
}
const floatsBad = (floats: Float32Array): boolean =>
  floats.subarray(0, CAR_STRIDE).some(Number.isNaN);

export async function renderMoment(name: string) {
  const moment = MOMENTS[name]!;
  const { seconds, begin, frame, inside = false } = moment;
  const rate = 48_000;
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  const t0 = performance.now();
  const graph = createGraph(ctx);
  const made = performance.now() - t0;
  graph.volumes(volumes, 0);
  begin?.(graph);
  if (frame) {
    const f = createFrame();
    for (let i = 0; i < seconds * 60; i++) {
      frame(f, i / 60, graph);
      graph.frame(f, inside, i / 60);
    }
  }
  if (moment.driven) await drive(moment, graph, createFrame());
  const out = await ctx.startRendering();
  return { rate, made, channels: [0, 1].map((c) => Array.from(out.getChannelData(c))) };
}

/** Frequencies up to 8 kHz over time, as a picture: what nobody can hear in the cloud. */
export function spectrogram(mono: number[], rate: number): string {
  const n = 2048;
  const [wide, high, top] = [900, 320, 8000];
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const c = canvas.getContext("2d")!;
  const image = c.createImageData(wide, high);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let x = 0; x < wide; x++) {
    const start = Math.floor((x / wide) * (mono.length - n));
    im.fill(0);
    for (let i = 0; i < n; i++)
      re[i] = mono[start + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j |= bit;
      if (i < j) [re[i], re[j]] = [re[j]!, re[i]!];
    }
    for (let len = 2; len <= n; len *= 2)
      for (let i = 0; i < n; i += len)
        for (let k = 0; k < len / 2; k++) {
          const cos = Math.cos((-2 * Math.PI * k) / len);
          const sin = Math.sin((-2 * Math.PI * k) / len);
          const [a, b] = [i + k, i + k + len / 2];
          const u = re[b]! * cos - im[b]! * sin;
          const v = re[b]! * sin + im[b]! * cos;
          re[b] = re[a]! - u;
          im[b] = im[a]! - v;
          re[a] = re[a]! + u;
          im[a] = im[a]! + v;
        }
    for (let y = 0; y < high; y++) {
      const k = Math.floor(((high - 1 - y) / high) * ((top * n) / rate));
      const db = 10 * Math.log10((re[k]! ** 2 + im[k]! ** 2) / n + 1e-12);
      const v = Math.max(0, Math.min(1, (db + 60) / 75));
      const o = (y * wide + x) * 4;
      image.data[o] = 255 * Math.min(1, v * 1.8);
      image.data[o + 1] = 255 * Math.max(0, v * 1.8 - 0.8);
      image.data[o + 2] = 255 * Math.max(0, 0.5 - Math.abs(v - 0.25) * 2);
      image.data[o + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  c.fillStyle = "#fff";
  c.font = "11px sans-serif";
  for (let khz = 2; khz < top / 1000; khz += 2)
    c.fillText(`${khz} kHz`, 2, high - (khz * 1000 * high) / top);
  return canvas.toDataURL("image/png");
}
