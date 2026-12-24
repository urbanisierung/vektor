import { describe, expect, test, vi } from "vite-plus/test";
import { SOUNDS } from "./names";
import { createSound } from "./sound";

const param = () => ({
  value: 0,
  setTargetAtTime() {},
  setValueAtTime() {},
  linearRampToValueAtTime() {},
  cancelScheduledValues() {},
});
const node = <Extra extends object>(extra: Extra) =>
  Object.assign({ connect: (to: unknown) => to, disconnect() {} }, extra);

/** Just enough of an AudioContext: counts what is started. */
function fake() {
  const started: unknown[] = [];
  const ctx = {
    currentTime: 0,
    state: "running",
    destination: {},
    resume: async () => {},
    suspend: async () => {},
    createGain: () => node({ gain: param() }),
    createDynamicsCompressor: () => node({ threshold: param(), ratio: param(), knee: param() }),
    createBiquadFilter: () => node({ type: "", frequency: param(), Q: param() }),
    createBuffer: (_: number, length: number) => ({ duration: length, copyToChannel() {} }),
    createBufferSource: () => {
      const source = node({
        buffer: null as unknown,
        loop: false,
        playbackRate: param(),
        addEventListener() {},
        start: () => started.push(source.buffer),
        stop() {},
      });
      return source;
    },
  };
  return { ctx: ctx as unknown as AudioContext, started };
}

const state = {
  place: "lobby" as const,
  metres: 0,
  speed: 0,
  crouched: false,
  alarm: false,
  kubectl: 0,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
};

describe("sound", () => {
  test("nothing is built before the first gesture", () => {
    let built = 0;
    const sound = createSound(() => {
      built++;
      return fake().ctx;
    }, new EventTarget());
    sound.play("pager");
    sound.music(true);
    sound.update(0.016, state);
    expect(built).toBe(0);
  });

  test("plays every sound, the room, the steps, the alarm and the music", () => {
    const { ctx, started } = fake();
    const target = new EventTarget();
    const sound = createSound(() => ctx, target);
    sound.volume(0.5);
    target.dispatchEvent(new Event("keydown"));
    for (const name of SOUNDS) sound.play(name);
    expect(started).toHaveLength(SOUNDS.length);
    sound.update(0.016, state);
    sound.update(0.016, state);
    expect(started).toHaveLength(SOUNDS.length + 1);
    sound.update(0.016, { ...state, metres: 0.8, speed: 3 });
    sound.update(0.016, { ...state, metres: 0.8, place: "nodes", alarm: true, kubectl: 1 });
    sound.music(true);
    sound.music(true);
    sound.pause(true);
    sound.pause(false);
    sound.music(false);
    // step, then the new room, the siren, the tick and the music
    expect(started).toHaveLength(SOUNDS.length + 6);
  });
});

test("after a call the next touch brings the sound back", () => {
  const win = Object.assign(new EventTarget(), { document: new EventTarget() });
  vi.stubGlobal("window", win);
  let resumed = 0;
  const { ctx } = fake();
  Object.assign(ctx, { state: "interrupted", resume: async () => void resumed++ });
  const target = new EventTarget();
  createSound(() => ctx, target);
  target.dispatchEvent(new Event("pointerdown"));
  win.dispatchEvent(new Event("pointerup"));
  expect(resumed).toBe(1);
  vi.unstubAllGlobals();
});
