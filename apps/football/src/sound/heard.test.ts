import { CueKind, Phase } from "@vektor/football-wasm";
import { CUE_STRIDE, Cue, MAX_CUES } from "@vektor/shell";
import { describe, expect, it } from "vite-plus/test";
import { SONGS, type Stir } from "../mood";
import { CHANTS, chantScore } from "./crowd";
import { createHearing, hear, place, WHISTLES } from "./heard";

const cues = new Float32Array(MAX_CUES * CUE_STRIDE);
const cue = (kind: number, strength: number): number => {
  cues.fill(0);
  cues[Cue.kind] = kind;
  cues[Cue.strength] = strength;
  return 1;
};
const stir = (kind: Stir["kind"], camp: number, since: number): Stir => ({
  kind,
  camp,
  since,
  x: 0,
  z: 0,
  strength: 1,
});

describe("hear", () => {
  it("a goal in the mood is heard once", () => {
    const h = createHearing();
    hear(h, stir("goal", 1, 0), cues, 0);
    expect(h.goal).toBe(1);
    hear(h, stir("goal", 1, 0.1), cues, 0);
    expect(h.goal).toBe(-1);
    hear(h, stir("goal", 1, 0), cues, 0);
    expect(h.goal).toBe(1);
  });

  it("a save or a near miss is a groan of the camp that attacked", () => {
    const h = createHearing();
    hear(h, stir("save", 1, 0), cues, 0);
    expect(h.miss).toBe(0);
    hear(h, stir("near", 0, 0), cues, 0);
    expect(h.miss).toBe(1);
  });

  it("an old stir is not news", () => {
    const h = createHearing();
    hear(h, stir("goal", 0, 40), cues, 0);
    expect(h.goal).toBe(-1);
  });

  it("whistles with the phase, until the match blows its own", () => {
    const h = createHearing();
    const quiet = stir("none", 2, 99);
    hear(h, quiet, cues, cue(CueKind.phase, Phase.fullTime));
    expect(h.whistle).toBe(Phase.fullTime);
    expect(h.interval).toBe(true);
    hear(h, quiet, cues, cue(CueKind.whistle, 1));
    expect(h.whistle).toBe(Phase.freeKick);
    hear(h, quiet, cues, cue(CueKind.phase, Phase.fullTime));
    expect(h.whistle).toBe(-1);
    expect(h.interval).toBe(true);
    expect(WHISTLES[Phase.fullTime]!.length).toBeGreaterThan(WHISTLES[Phase.freeKick]!.length);
    expect(WHISTLES[Phase.throwIn]).toBeUndefined();
  });
});

describe("chants", () => {
  it("are as long as the song the stands move to", () => {
    expect(CHANTS.length).toBe(SONGS.length);
    SONGS.forEach((song, i) => {
      for (const club of ["lanterns", "spree"])
        expect(chantScore(i, club).reduce((sum, [, b]) => sum + b, 0)).toBeCloseTo(song.beats);
    });
  });

  it("differ in melody from club to club", () => {
    expect(chantScore(0, "lanterns")).not.toEqual(chantScore(0, "spree"));
    expect(chantScore(0, "spree")).toEqual(chantScore(0, "spree"));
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
