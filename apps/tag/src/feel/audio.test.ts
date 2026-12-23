import type { Camera } from "@vektor/engine";
import { Cue, CUE_STRIDE, MAX_CUES, type Sim } from "@vektor/shell";
import { Match, Move, Phase, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { CueKind } from "@vektor/tag-wasm";
import { createAudio } from "./audio";

const finite = (v: number) => expect(Number.isFinite(v)).toBe(true);

function fake() {
  const count = { contexts: 0, sources: 0, panners: 0 };
  const gains: FakeNode[] = [];
  const tones: FakeNode[] = [];
  const destination = {};
  class FakeParam {
    value = 0;
    first: number | undefined;
    setTargetAtTime(v: number) {
      finite(v);
      this.value = v;
    }
    setValueAtTime(v: number) {
      finite(v);
      this.first ??= v;
      this.value = v;
    }
    linearRampToValueAtTime(v: number) {
      finite(v);
    }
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
    knee = new FakeParam();
    attack = new FakeParam();
    release = new FakeParam();
    connect(n: unknown) {
      this.to.push(n);
      return n;
    }
    disconnect() {}
    start() {}
    stop() {}
    addEventListener() {}
  }
  class FakeContext {
    currentTime = 0;
    sampleRate = 100;
    state = "running";
    destination = destination;
    listener = Object.fromEntries(
      ["position", "forward", "up"].flatMap((k) =>
        ["X", "Y", "Z"].map((a) => [k + a, new FakeParam()]),
      ),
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
      const n = new FakeNode();
      tones.push(n);
      return n;
    }
    createBufferSource() {
      count.sources++;
      return new FakeNode();
    }
    createPanner() {
      count.panners++;
      return new FakeNode();
    }
    createBiquadFilter = () => new FakeNode();
    createConvolver = () => new FakeNode();
    createDynamicsCompressor = () => new FakeNode();
    createBuffer(channels: number, length: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c: number) => data[c]! };
    }
    suspend() {
      return Promise.resolve();
    }
    resume() {
      return Promise.resolve();
    }
  }
  const document = Object.assign(new EventTarget(), { hidden: false });
  const target = Object.assign(new EventTarget(), { document, AudioContext: FakeContext });
  return {
    target: target as unknown as Window,
    count,
    tones,
    gesture: () => target.dispatchEvent(new Event("pointerdown")),
    master: () => gains.find((g) => g.to.includes(destination))!,
  };
}

function world() {
  const floats = new Float32Array(SEATS * RUNNER_STRIDE);
  const words = new Uint32Array(8 + SEATS);
  for (const seat of [0, 1, 2]) {
    floats[seat * RUNNER_STRIDE + Runner.active] = 1;
    floats[seat * RUNNER_STRIDE + Runner.pos] = seat * 20;
  }
  words[Match.phase] = Phase.playing;
  const cues = new Float32Array(MAX_CUES * CUE_STRIDE);
  const sim = { seat: 0, floats, words, solids: new Float32Array(0), solidCount: 0, cues };
  const camera = {
    position: new Float32Array([0, 1.6, 0]),
    target: new Float32Array([0, 1.6, -1]),
  } as unknown as Camera;
  const strikes = new Uint8Array(SEATS);
  return { sim, floats, words, cues, camera, strikes, asSim: sim as unknown as Sim };
}

function start() {
  const f = fake();
  const w = world();
  const audio = createAudio(0.5, f.target);
  f.gesture();
  /** Sources made by one frame. */
  const frame = (cues = 0, dt = 1 / 60, quiet = false) => {
    const before = f.count.sources;
    audio.update(w.asSim, w.camera, cues, w.strikes, dt, quiet);
    return f.count.sources - before;
  };
  const cue = (kind: number, seat: number, strength = 0) => {
    w.cues[Cue.kind] = kind;
    w.cues[Cue.seat] = seat;
    w.cues[Cue.strength] = strength;
    return frame(1);
  };
  return { f, w, audio, frame, cue };
}

test("nothing before a gesture, one context after it", () => {
  const f = fake();
  const w = world();
  const audio = createAudio(0.5, f.target);
  audio.update(w.asSim, w.camera, 0, w.strikes, 0.016, false);
  audio.setVolume(0.7);
  expect(f.count.contexts).toBe(0);
  f.gesture();
  f.gesture();
  expect(f.count.contexts).toBe(1);
  expect(f.master().gain.value).toBe(0.7);
  audio.setVolume(0);
  expect(f.master().gain.value).toBe(0);
});

test("every cue kind sounds, own and others, from a fixed pool of panners", () => {
  const { f, cue } = start();
  const panners = f.count.panners;
  for (const kind of Object.values(CueKind)) {
    for (const seat of [0, 1]) expect(cue(kind, seat, 3)).toBeGreaterThan(0);
  }
  expect(f.count.panners).toBe(panners);
});

test("being tagged and tagging sound different", () => {
  const { f, cue } = start();
  const pitches = (seat: number, tagger: number) => {
    const from = f.tones.length;
    cue(CueKind.tag, seat, tagger);
    return f.tones.slice(from).map((t): number => t.frequency.first ?? t.frequency.value);
  };
  const tagged = pitches(0, 1);
  const tagging = pitches(1, 0);
  const other = pitches(1, 2);
  expect(tagged).not.toEqual(tagging);
  expect(tagged.length).toBeGreaterThan(other.length);
  expect(tagging.length).toBeGreaterThan(other.length);
});

test("heartbeat only while a hunter is near a runner who is none", () => {
  const { f, w, frame } = start();
  /** Low tones over ten seconds; birds sing far higher. */
  const beats = () => {
    const from = f.tones.length;
    for (let i = 0; i < 600; i++) frame();
    return f.tones.slice(from).filter((t) => (t.frequency.first ?? Infinity) < 100).length;
  };
  w.words[Match.hunters] = 0b10;
  expect(beats()).toBe(0);
  w.floats[RUNNER_STRIDE + Runner.pos] = 10;
  const far = beats();
  expect(far).toBeGreaterThan(0);
  w.floats[RUNNER_STRIDE + Runner.pos] = 2;
  expect(beats()).toBeGreaterThan(far);
  w.words[Match.hunters] = 0b11;
  expect(beats()).toBe(0);
});

test("strikes sound, loops and quiet do not throw", () => {
  const { w, frame } = start();
  w.strikes[0] = 1;
  w.strikes[1] = 2;
  for (const move of Object.values(Move)) {
    w.floats[Runner.move] = move;
    w.floats[Runner.vel] = 9;
    w.floats[Runner.vel + 1] = -12;
    expect(frame()).toBeGreaterThan(0);
  }
  expect(frame(0, 0, true)).toBe(0);
  for (let i = 0; i < 100; i++) frame(0, 1);
});
