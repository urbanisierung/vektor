import { CueKind, Match, Now, Phase } from "@vektor/football-wasm";
import { CUE_STRIDE, Cue, MAX_CUES } from "@vektor/shell";
import { describe, expect, it } from "vite-plus/test";
import { createHearing, hear, place, WHISTLES } from "./heard";

const floats = new Float32Array(20);
const words = new Uint32Array(32);
words[Now.owner] = 255;
words[Now.phase] = Phase.play;
const cues = new Float32Array(MAX_CUES * CUE_STRIDE);
const cue = (kind: number, seat: number, x: number, vx: number, strength: number): number => {
  cues.fill(0);
  cues[Cue.kind] = kind;
  cues[Cue.seat] = seat;
  cues[Cue.pos] = x;
  cues[Cue.dir] = vx;
  cues[Cue.strength] = strength;
  return 1;
};
const run = (h: ReturnType<typeof createHearing>, seconds: number): void => {
  for (let t = 0; t < seconds; t += 0.1) hear(h, floats, words, cues, 0, 0.1);
};

describe("hear", () => {
  it("tension rises for the team whose ball is near the other goal, then falls", () => {
    const h = createHearing();
    floats[Match.pos] = 45;
    words[Now.owner] = 9;
    run(h, 3);
    expect(h.tension[0]).toBeGreaterThan(0.7);
    expect(h.tension[1]).toBeLessThan(0.1);
    floats[Match.pos] = 0;
    run(h, 10);
    expect(h.tension[0]).toBeLessThan(0.1);
    words[Now.owner] = 255;
  });

  it("a goal is joy for who attacks that end, also in the second half", () => {
    const h = createHearing();
    words[Now.half] = 1;
    hear(h, floats, words, cues, cue(CueKind.phase, 0, 53, 0, Phase.goal), 0.02);
    expect(h.goal).toBe(1);
    expect(h.joy[1]).toBeGreaterThan(0.9);
    expect(h.joy[0]).toBeLessThan(-0.5);
    hear(h, floats, words, cues, 0, 0.02);
    expect(h.goal).toBe(-1);
    words[Now.half] = 0;
  });

  it("a saved shot and the post are near misses", () => {
    const h = createHearing();
    hear(h, floats, words, cues, cue(CueKind.kick, 9, 35, 25, 25), 0.02);
    expect(h.miss).toBe(-1);
    hear(h, floats, words, cues, cue(CueKind.save, 11, 51, -3, 3), 0.02);
    expect(h.miss).toBe(0);
    hear(h, floats, words, cues, cue(CueKind.frame, 0, -52.5, -20, 20), 0.02);
    expect(h.miss).toBe(1);
  });

  it("a soft pass at the keeper is not one, and the whistle follows the phase", () => {
    const h = createHearing();
    hear(h, floats, words, cues, cue(CueKind.kick, 9, 35, 9, 9), 0.02);
    hear(h, floats, words, cues, cue(CueKind.save, 11, 51, 0, 0), 0.02);
    expect(h.miss).toBe(-1);
    hear(h, floats, words, cues, cue(CueKind.phase, 0, 0, 0, Phase.fullTime), 0.02);
    expect(h.whistle).toBe(Phase.fullTime);
    expect(WHISTLES[Phase.fullTime]!.length).toBeGreaterThan(WHISTLES[Phase.freeKick]!.length);
    expect(WHISTLES[Phase.throwIn]).toBeUndefined();
  });
});

describe("place", () => {
  const out = { pan: 0, level: 0 };
  const eye = [0, 24, 82];
  const at = [0, 0, 0];
  it("pans with the camera and fades with distance", () => {
    place(out, eye, at, 40, 0, 0);
    expect(out.pan).toBeGreaterThan(0.3);
    place(out, eye, at, -40, 0, 0);
    expect(out.pan).toBeLessThan(-0.3);
    place(out, eye, at, 0, 0, 30);
    const near = out.level;
    place(out, eye, at, 0, 0, -34);
    expect(out.level).toBeLessThan(near);
    expect(near).toBeLessThanOrEqual(1);
  });
});
