import { describe, expect, it } from "vite-plus/test";

import { KETTLE_TUNE, LOOK, pitch, Sequencer, stepsIn, TUNES } from "./tunes";

const tunes = Object.entries(TUNES);

/** Every note from `from` to `to` seconds, asked for in frames of a sixtieth. */
function play(seq: Sequencer, from: number, to: number, rate = 1): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let f = Math.round(from * 60); f < to * 60; f++)
    seq.run(f / 60, rate, (track, midi, at) => out.push([track, midi, at]));
  return out;
}

describe("tunes", () => {
  it("reads note names", () => {
    expect([pitch("A4"), pitch("C4"), pitch("F#5"), pitch("r")]).toEqual([69, 60, 78, -1]);
  });

  it.each(tunes)("%s: bars add up, 16 or more, in two sections", (_, tune) => {
    const bars = tune.tracks[0]!.bars.length;
    expect(bars).toBeGreaterThanOrEqual(16);
    for (const track of tune.tracks) {
      expect(track.bars.length).toBe(bars);
      for (const bar of track.bars) expect(stepsIn(bar), bar).toBe(tune.stepsPerBar);
    }
    const lead = tune.tracks[0]!.bars;
    expect(lead.slice(0, 8)).not.toEqual(lead.slice(8, 16));
  });

  it.each(tunes)("%s: notes in range", (_, tune) => {
    const notes = play(new Sequencer(tune), 0, 60);
    expect(notes.length).toBeGreaterThan(100);
    for (const [, midi] of notes) {
      expect(midi).toBeGreaterThanOrEqual(36);
      expect(midi).toBeLessThanOrEqual(90);
    }
  });

  it.each(tunes)("%s: loops", (_, tune) => {
    const long = tune.tracks[0]!.bars.length * tune.stepsPerBar * tune.step;
    const notes = play(new Sequencer(tune), 0, long * 2 + 1);
    const lead = notes.filter((n) => n[0] === 0);
    const count = lead.filter((n) => n[2] < long).length;
    expect(lead.slice(count, count * 2).map((n) => n[1])).toEqual(
      lead.slice(0, count).map((n) => n[1]),
    );
    expect(lead[count]![2] - lead[0]![2]).toBeCloseTo(long, 6);
  });

  it("looks ahead, but not far", () => {
    const seq = new Sequencer(TUNES.garden);
    const times: number[] = [];
    seq.run(10, 1, (_t, _m, at) => times.push(at));
    expect(times.length).toBeGreaterThan(0);
    for (const at of times) expect(at).toBeLessThan(10 + LOOK);
  });

  it("goes on from now after a stall instead of playing all it missed", () => {
    const seq = new Sequencer(TUNES.roof);
    play(seq, 0, 1);
    const times: number[] = [];
    seq.run(100, 1, (_t, _m, at) => times.push(at));
    expect(times.length).toBeLessThan(8);
    for (const at of times) expect(at).toBeGreaterThanOrEqual(100);
  });

  it("plays faster at a higher rate", () => {
    const slow = play(new Sequencer(TUNES.cellar), 0, 10).length;
    expect(play(new Sequencer(TUNES.cellar), 0, 10, 1.25).length).toBeGreaterThan(slow);
  });

  it("has a short tune of the kettle's own", () => {
    expect(KETTLE_TUNE.length).toBeGreaterThanOrEqual(6);
    for (const [midi, , long] of KETTLE_TUNE) {
      expect(midi).toBeGreaterThanOrEqual(60);
      expect(midi).toBeLessThanOrEqual(90);
      expect(long).toBeGreaterThan(0);
    }
  });
});
