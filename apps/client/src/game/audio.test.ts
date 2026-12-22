import {
  EVENT_STRIDE,
  Ev,
  EventKind,
  MAX_CARS,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import type { Camera } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { createAudio } from "./audio";
import {
  engineCutoff,
  firingHz,
  impactLevel,
  remoteLoad,
  squealLevel,
  underCover,
} from "./audio-map";

test("mappings", () => {
  expect(firingHz(6000)).toBe(200);
  expect(firingHz(0)).toBeGreaterThan(0);
  expect(engineCutoff(6000, 1)).toBeGreaterThan(engineCutoff(6000, 0));
  expect(squealLevel(1, 0)).toBe(0);
  expect(squealLevel(0.1, 30)).toBe(0);
  expect(squealLevel(1, 30)).toBeCloseTo(1);
  expect(impactLevel(0.1)).toBe(0);
  expect(impactLevel(100)).toBe(1);
  expect(underCover(0.7)).toBe(true);
  expect(underCover(10.9)).toBe(false);
  expect(remoteLoad(8)).toBeGreaterThan(remoteLoad(-8));
});

function fake() {
  const gains: FakeNode[] = [];
  const count = { contexts: 0, sources: 0, closed: 0 };
  const destination = {};
  class FakeParam {
    value = 0;
    setTargetAtTime(v: number) {
      expect(Number.isFinite(v)).toBe(true);
      this.value = v;
    }
    setValueAtTime(v: number) {
      this.value = v;
    }
    linearRampToValueAtTime() {}
    exponentialRampToValueAtTime(v: number) {
      expect(v).toBeGreaterThan(0);
    }
  }
  class FakeNode {
    to: unknown[] = [];
    gain = new FakeParam();
    playbackRate = new FakeParam();
    frequency = new FakeParam();
    Q = new FakeParam();
    positionX = new FakeParam();
    positionY = new FakeParam();
    positionZ = new FakeParam();
    threshold = new FakeParam();
    ratio = new FakeParam();
    connect(n: unknown) {
      this.to.push(n);
      return n;
    }
    disconnect() {}
    start() {}
    stop() {}
    setPeriodicWave() {}
    addEventListener() {}
  }
  class FakeContext {
    currentTime = 0;
    sampleRate = 100;
    state = "running";
    destination = destination;
    listener = Object.fromEntries(
      [
        "positionX",
        "positionY",
        "positionZ",
        "forwardX",
        "forwardY",
        "forwardZ",
        "upX",
        "upY",
        "upZ",
      ].map((k) => [k, new FakeParam()]),
    );
    constructor() {
      count.contexts++;
    }
    createGain() {
      const n = new FakeNode();
      gains.push(n);
      return n;
    }
    createOscillator() {
      count.sources++;
      return new FakeNode();
    }
    createBufferSource() {
      count.sources++;
      return new FakeNode();
    }
    createBiquadFilter = () => new FakeNode();
    createPanner = () => new FakeNode();
    createConvolver = () => new FakeNode();
    createWaveShaper = () => new FakeNode();
    createDynamicsCompressor = () => new FakeNode();
    createPeriodicWave = () => ({});
    createBuffer(_: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    suspend() {
      this.state = "suspended";
      return Promise.resolve();
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
    close() {
      count.closed++;
      return Promise.resolve();
    }
  }
  const document = Object.assign(new EventTarget(), { hidden: false });
  const target = Object.assign(new EventTarget(), { document, AudioContext: FakeContext });
  return {
    target: target as unknown as Window,
    document,
    count,
    gesture: () => target.dispatchEvent(new Event("keydown")),
    master: () => gains.find((g) => g.to.includes(destination))!,
  };
}

function world() {
  const sim = {
    localSlot: 0,
    transforms: new Float32Array(MAX_CARS * PARTS * 16),
    telemetry: new Float32Array(MAX_CARS * TELEMETRY_STRIDE),
    events: new Float32Array(4 * EVENT_STRIDE),
  };
  for (const slot of [0, 1]) {
    const t = slot * TELEMETRY_STRIDE;
    sim.telemetry[t + Tel.active] = 1;
    sim.telemetry[t + Tel.rpm] = 4000;
    sim.telemetry[t + Tel.gear] = 2;
  }
  const camera = {
    position: new Float32Array([0, 3, 6]),
    target: new Float32Array(3),
  } as unknown as Camera;
  return { sim, camera, asSim: sim as unknown as Sim };
}

test("nothing is built before a gesture, and only once after it", () => {
  const f = fake();
  const w = world();
  const audio = createAudio(0.5, f.target);
  audio.update(w.asSim, w.camera, 0.016, 0, 1);
  audio.horn(true);
  expect(f.count.contexts).toBe(0);
  f.gesture();
  f.gesture();
  expect(f.count.contexts).toBe(1);
  expect(f.master().gain.value).toBe(0.5);
  audio.setVolume(0);
  expect(f.master().gain.value).toBe(0);
  audio.destroy();
  expect(f.count.closed).toBe(1);
  f.gesture();
  expect(f.count.contexts).toBe(1);
});

test("hidden suspends, visible resumes", () => {
  const f = fake();
  createAudio(1, f.target);
  let state = "";
  const proto = (
    f.target as unknown as { AudioContext: { prototype: Record<string, () => unknown> } }
  ).AudioContext.prototype;
  for (const name of ["suspend", "resume"]) proto[name] = () => Promise.resolve((state = name));
  f.gesture();
  f.document.hidden = true;
  f.document.dispatchEvent(new Event("visibilitychange"));
  expect(state).toBe("suspend");
  f.document.hidden = false;
  f.document.dispatchEvent(new Event("visibilitychange"));
  expect(state).toBe("resume");
});

test("cars get voices when active, impacts are rate limited", () => {
  const f = fake();
  const w = world();
  const audio = createAudio(1, f.target);
  f.gesture();
  const idle = f.count.sources;
  audio.update(w.asSim, w.camera, 0.016, 0, 0.5);
  const voiced = f.count.sources;
  expect(voiced).toBeGreaterThan(idle);
  audio.update(w.asSim, w.camera, 0.016, 0, 0.5);
  expect(f.count.sources).toBe(voiced);
  for (let e = 0; e < 4; e++) {
    w.sim.events[e * EVENT_STRIDE + Ev.kind] = EventKind.crash;
    w.sim.events[e * EVENT_STRIDE + Ev.strength] = 8;
  }
  audio.update(w.asSim, w.camera, 0.016, 1, 0.5);
  const one = f.count.sources - voiced;
  expect(one).toBeGreaterThan(0);
  audio.update(w.asSim, w.camera, 0.016, 4, 0.5);
  expect(f.count.sources).toBe(voiced + one);
});
