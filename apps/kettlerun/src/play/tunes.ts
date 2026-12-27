/** The tunes of the levels and the kettle's own, as data, and what hands their notes out in time. */
import type { Level } from "../core/level";

export type Voice = "whistle" | "pizz" | "bass" | "marimba" | "reed" | "pad" | "bell";
export interface Track {
  voice: Voice;
  gain: number;
  /** One string a bar: notes as `F#5:2` (name, octave, steps; one step if left out), `r` rests, `+` sounds together. */
  bars: readonly string[];
}
export interface Tune {
  /** Seconds a step. */
  step: number;
  stepsPerBar: number;
  /** The first is the melody. */
  tracks: readonly Track[];
}

const NAMES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number of a name such as `F#5`, -1 for a rest. */
export function pitch(name: string): number {
  if (name === "r") return -1;
  const sharp = name[1] === "#" ? 1 : 0;
  return NAMES[name[0]!]! + sharp + (Number(name.slice(1 + sharp)) + 1) * 12;
}

const tokens = (bar: string): [names: string[], long: number][] =>
  bar.split(" ").map((token) => {
    const [names, long] = token.split(":");
    return [names!.split("+"), Number(long ?? 1)];
  });

export const stepsIn = (bar: string): number =>
  tokens(bar).reduce((sum, [, long]) => sum + long, 0);

/** A bar for each chord, after a pattern in which 1, 2, 3 stand for its notes. */
const after = (pattern: string, chords: string): string[] =>
  chords.split(" | ").map((chord) => {
    const notes = chord.split(" ");
    return pattern.replace(/(?<![:\d])[123](\+[23])?/g, (found) =>
      found
        .split("+")
        .map((i) => notes[Number(i) - 1]!)
        .join("+"),
    );
  });

/** G major, a skipping whistle over plucked strings. */
const garden: Tune = {
  step: 60 / 116 / 2,
  stepsPerBar: 8,
  tracks: [
    {
      voice: "whistle",
      gain: 0.11,
      bars: [
        "B4 D5 r A5 G5:2 D5:2",
        "E5:3 B4 r G5 F#5 E5",
        "C5 G5 E5:2 r:2 A5 G5",
        "F#5:2 A4 D5 E5:4",
        "B4 D5 r A5 B5:2 G5:2",
        "F#5:3 D5 r B4 C#5 D5",
        "E5 C5 G4:2 A4 C5 E5:2",
        "D5:2 r A4 C5 B4 A4:2",
        "G5:4 E5:2 C5:2",
        "A5:3 G5 F#5:4",
        "D5 F#5 B5:4 A5:2",
        "G5:6 r:2",
        "C5:2 E5 A5 r G5 E5:2",
        "G5:3 C5 D5:2 E5:2",
        "F#5 E5 D5 A4 r:2 B4 C5",
        "D5:4 r A4 B4 C5",
      ],
    },
    {
      voice: "pizz",
      gain: 0.07,
      bars: after(
        "r 1+2 r 3 r 1+2 r 3",
        "B3 D4 G4 | B3 E4 G4 | C4 E4 G4 | A3 D4 F#4 | B3 D4 G4 | B3 D4 F#4 | C4 E4 G4 | A3 D4 F#4 | C4 E4 G4 | A3 D4 F#4 | B3 D4 F#4 | B3 E4 G4 | A3 C4 E4 | C4 E4 G4 | A3 D4 F#4 | A3 C4 F#4",
      ),
    },
    {
      voice: "bass",
      gain: 0.13,
      bars: after(
        "1:2 r:2 2:2 r 3",
        "G2 D3 F#3 | E2 B2 D3 | C3 G2 B2 | D3 A2 F#2 | G2 D3 A2 | B2 F#2 A#2 | C3 G2 C#3 | D3 A2 F#2 | C3 G2 E2 | D3 A2 C3 | B2 F#2 D#2 | E2 B2 G#2 | A2 E2 B2 | C3 G2 C#3 | D3 A2 E3 | D3 A2 F#2",
      ),
    },
  ],
};

/** A minor, on tiptoe. */
const cellar: Tune = {
  step: 60 / 92 / 2,
  stepsPerBar: 8,
  tracks: [
    {
      voice: "marimba",
      gain: 0.12,
      bars: [
        "r:2 E4 r A4 r G#4 r",
        "C5 B4 r:2 A4:2 r:2",
        "r:2 F4 r A4 r D5 r",
        "B4:2 r G#4 E4:2 r:2",
        "r A4 C5 E5 r D#5 E5 r",
        "F5:2 r C5 A4:2 r:2",
        "r B4 D5 F5 r E5 D5 r",
        "G#4:3 r B4 r:3",
        "C5:3 A4 F5:2 E5:2",
        "D5:3 B4 G5:4",
        "B4 E5 G5 F#5 r:2 E5:2",
        "C5:4 r E4 F4 F#4",
        "D5 r F5 r E5 r D5 r",
        "C5 r A4 r F4:2 r:2",
        "E4 r G#4 r B4 r D5 r",
        "E5:2 r:4 E4 G#4",
      ],
    },
    {
      voice: "bass",
      gain: 0.16,
      bars: after(
        "1 r 2 r 3 r:2 2",
        "A2 C3 E3 | A2 E3 D#3 | D3 F3 A3 | E2 G#2 B2 | A2 C3 E3 | F2 A2 C3 | B2 D3 F3 | E2 B2 G#2 | F2 A2 C3 | G2 B2 D3 | E2 G2 B2 | A2 C3 E3 | D3 F3 A3 | F2 A2 C3 | E2 G#2 B2 | E2 B2 D3",
      ),
    },
    {
      voice: "pad",
      gain: 0.025,
      bars: after(
        "1+2:8",
        "C4 E4 | C4 E4 | D4 F4 | B3 E4 | C4 E4 | C4 F4 | D4 F4 | B3 E4 | C4 F4 | B3 D4 | B3 E4 | C4 E4 | D4 F4 | C4 F4 | B3 E4 | B3 D4",
      ),
    },
  ],
};

const ROOF =
  "D4 F#4 A4 | D4 F#4 A4 | D4 F#4 B4 | D4 F#4 B4 | D4 G4 B4 | E4 G4 B4 | C#4 E4 A4 | C#4 G4 A4 | D4 G4 B4 | C#4 E4 A4 | C#4 F#4 A4 | D4 F#4 B4 | E4 G4 B4 | D4 G4 B4 | C#4 E4 A4 | C#4 G4 A4";

/** D major, three to a bar, wide and slow over the chimneys. */
const roof: Tune = {
  step: 60 / 148 / 2,
  stepsPerBar: 6,
  tracks: [
    {
      voice: "reed",
      gain: 0.07,
      bars: [
        "F#5:4 A5:2",
        "E5:2 D5:4",
        "B4:2 D5:2 F#5:2",
        "B5:4 A5:2",
        "G5:3 F#5 D5:2",
        "E5:2 B4:2 G5:2",
        "C#5:4 E5:2",
        "A5:4 r:2",
        "D6:2 B5:4",
        "C#6:2 A5:2 E5:2",
        "A5:4 F#5:2",
        "D5:6",
        "E5 F#5 G5:2 B5:2",
        "A5:2 G5:2 D5:2",
        "C#5:2 G5:4",
        "E5:2 r:2 A4 C#5",
      ],
    },
    { voice: "pad", gain: 0.022, bars: after("r:2 1+2:1 r 2+3:1 r", ROOF) },
    {
      voice: "bass",
      gain: 0.14,
      bars: after(
        "1:3 r:3",
        "D3 | A2 | B2 | F#2 | G2 | E2 | A2 | E2 | G2 | A2 | F#2 | B2 | E2 | G2 | A2 | A2",
      ),
    },
  ],
};

/** A major, a bossa for a lazy afternoon under glass. */
const glass: Tune = {
  step: 60 / 116 / 2,
  stepsPerBar: 8,
  tracks: [
    {
      voice: "marimba",
      gain: 0.12,
      bars: [
        "r E5 C#5 E5:2 G#5:3",
        "F#5:3 E5 C#5:4",
        "r D5 B4 D5:2 F#5:3",
        "E5:3 D5 B4:2 r:2",
        "r G#5 E5 G#5:2 B5:3",
        "A#5:3 G#5 F#5:2 E5:2",
        "D5:2 F#5 A5:3 F#5:2",
        "G#5:2 F#5 E5:3 r:2",
        "A5:6 F#5:2",
        "F5:6 A5:2",
        "G#5:3 E5 r C#5 E5 G#5",
        "F#5:2 E5 C#5:5",
        "r B4 D5 F#5 A5:3 B5",
        "G#5:3 E5 D5:4",
        "C#5:2 E5 G#5:3 E5:2",
        "E5:4 r B4 D5 E5",
      ],
    },
    {
      voice: "pizz",
      gain: 0.05,
      bars: after(
        "1+2 r:2 2+3 r:2 1+3 r",
        "C#4 E4 G#4 | A3 C#4 E4 | D4 F#4 A4 | G#3 B3 D4 | E4 G#4 B4 | A#3 C#4 E4 | D4 F#4 A4 | G#3 B3 D4 | F#3 A3 C#4 | F3 A3 B3 | E4 G#4 B4 | A#3 C#4 E4 | D4 F#4 A4 | G#3 B3 D4 | C#4 E4 G#4 | G#3 B3 D4",
      ),
    },
    {
      voice: "bass",
      gain: 0.13,
      bars: after(
        "1:3 2 2:3 1",
        "A2 E2 | F#2 C#3 | B2 F#2 | E2 B2 | C#3 G#2 | F#2 C#3 | B2 F#2 | E2 B2 | D3 A2 | D3 A2 | C#3 G#2 | F#2 C#3 | B2 F#2 | E2 B2 | A2 E2 | E2 B2",
      ),
    },
  ],
};

/** E minor in six, clockwork: the second pizzicato follows four bars behind, round each half. */
const clock: Tune = {
  step: 60 / 228,
  stepsPerBar: 6,
  tracks: [
    {
      voice: "pizz",
      gain: 0.11,
      bars: [
        "E4 G4 B4 E5:2 B4",
        "C5 B4 A4 E5:2 C5",
        "D5 E5 F#5 A5:2 F#5",
        "B4 C#5 D#5 F#5:2 B4",
        "G5:2 F#5 G5 E5 B4",
        "A5:2 G5 A5 E5 C5",
        "F#5:2 E5 F#5 D5 A4",
        "D#5 F#5 B5 A5 F#5 D#5",
        "E5:3 G5:3",
        "D5:3 B4:3",
        "C5:2 B4 A4:2 C5",
        "B4:3 F#5:3",
        "G5 E5 C5 E5 G5 C6",
        "B5:2 A5 G5:2 D5",
        "E5 C5 A4 C5 E5 A5",
        "F#5:2 D#5 B4:3",
      ],
    },
    {
      voice: "pizz",
      gain: 0.05,
      bars: [
        "G5:2 F#5 G5 E5 B4",
        "A5:2 G5 A5 E5 C5",
        "F#5:2 E5 F#5 D5 A4",
        "D#5 F#5 B5 A5 F#5 D#5",
        "E4 G4 B4 E5:2 B4",
        "C5 B4 A4 E5:2 C5",
        "D5 E5 F#5 A5:2 F#5",
        "B4 C#5 D#5 F#5:2 B4",
        "G5 E5 C5 E5 G5 C6",
        "B5:2 A5 G5:2 D5",
        "E5 C5 A4 C5 E5 A5",
        "F#5:2 D#5 B4:3",
        "E5:3 G5:3",
        "D5:3 B4:3",
        "C5:2 B4 A4:2 C5",
        "B4:3 F#5:3",
      ],
    },
    {
      voice: "marimba",
      gain: 0.035,
      bars: after(
        "1 r 2 1 r 2",
        "E5 B4 | E5 A4 | D5 A4 | D#5 B4 | E5 B4 | E5 A4 | D5 A4 | D#5 B4 | E5 C5 | D5 B4 | E5 C5 | D#5 B4 | E5 C5 | D5 B4 | E5 C5 | D#5 B4",
      ),
    },
    {
      voice: "bass",
      gain: 0.13,
      bars: after(
        "1 r:2 2 r:2",
        "E2 B2 | A2 E2 | D3 A2 | B2 F#2 | E2 B2 | A2 E2 | D3 A2 | B2 F#2 | C3 G2 | G2 D3 | A2 E2 | B2 F#2 | C3 G2 | G2 D3 | A2 E2 | B2 F#2",
      ),
    },
  ],
};

/** D minor, a slow shanty in three on the squeezebox. */
const harbour: Tune = {
  step: 60 / 104 / 2,
  stepsPerBar: 6,
  tracks: [
    {
      voice: "reed",
      gain: 0.07,
      bars: [
        "A4:2 D5:3 E5",
        "A#5:3 A5 G5:2",
        "F5:2 E5 D5:3",
        "E5:4 C#5:2",
        "D5:2 F5:3 G5",
        "G5:2 E5:2 C5:2",
        "D5:3 E5 F5:2",
        "E5:4 r:2",
        "A5:4 F5:2",
        "G5:3 E5 G5:2",
        "A#5:4 G5:2",
        "F5:4 A5:2",
        "G5:2 A#5:2 D5:2",
        "F5:3 E5 D5:2",
        "C#5:2 E5:2 G5:2",
        "D5:4 r A4",
      ],
    },
    {
      voice: "pizz",
      gain: 0.05,
      bars: after(
        "r:2 1+2 r 2+3 r",
        "F3 A3 D4 | G3 A#3 D4 | F3 A3 D4 | A3 C#4 E4 | F3 A3 D4 | G3 C4 E4 | F3 A#3 D4 | A3 C#4 E4 | F3 A3 C4 | G3 C4 E4 | G3 A#3 D4 | F3 A3 D4 | G3 A#3 D4 | F3 A3 D4 | G3 A3 C#4 | F3 A3 D4",
      ),
    },
    {
      voice: "bass",
      gain: 0.14,
      bars: after(
        "1:4 r 2",
        "D3 A2 | G2 D3 | D3 A2 | A2 E2 | D3 A2 | C3 G2 | A#2 F2 | A2 E2 | F2 C3 | C3 G2 | G2 D3 | D3 A2 | G2 D3 | D3 A2 | A2 E2 | D3 A2",
      ),
    },
  ],
};

/** E major, small bells over quick plucked strings. */
const frost: Tune = {
  step: 60 / 132 / 2,
  stepsPerBar: 8,
  tracks: [
    {
      voice: "bell",
      gain: 0.07,
      bars: [
        "B5:2 G#5 E5 B5:4",
        "C#6:3 G#5 E5:2 r:2",
        "A5:2 C#6 E6 C#6:2 A5:2",
        "B5 C#6 D#6:2 B5 r F#5:2",
        "G#5:2 B5 E6 r D#6 E6:2",
        "D#6:3 B5 G#5:4",
        "E6:2 C#6 A5 E5 A5 C#6 E6",
        "D#6:4 B5:2 r:2",
        "E6:4 C#6:4",
        "C#6:3 B5 A5:4",
        "B5:4 G#5:2 B5:2",
        "F#5:4 r F#5 B5 D#6",
        "C#6:2 A5 F#5 A5:2 C#6:2",
        "B5:2 D#6:2 G#5:4",
        "A5 B5 C#6:2 E6:4",
        "D#6:2 F#6:2 B5 r:3",
      ],
    },
    {
      voice: "pizz",
      gain: 0.04,
      bars: after(
        "1 3 2 3 1 3 2 3",
        "E4 G#4 B4 | C#4 E4 G#4 | A3 C#4 E4 | B3 D#4 F#4 | E4 G#4 B4 | G#3 B3 D#4 | A3 C#4 E4 | B3 D#4 F#4 | C#4 E4 G#4 | A3 C#4 E4 | E4 G#4 B4 | B3 D#4 F#4 | F#3 A3 C#4 | G#3 B3 D#4 | A3 C#4 E4 | B3 D#4 F#4",
      ),
    },
    {
      voice: "bass",
      gain: 0.11,
      bars: after(
        "1:2 r:2 2:2 r:2",
        "E2 B2 | C#3 G#2 | A2 E2 | B2 F#2 | E2 B2 | G#2 D#3 | A2 E2 | B2 F#2 | C#3 G#2 | A2 E2 | E2 B2 | B2 F#2 | F#2 C#3 | G#2 D#3 | A2 E2 | B2 F#2",
      ),
    },
  ],
};

/** A minor towards C, wheels in the bass; in the second half the whistle climbs and more join in. */
const train: Tune = {
  step: 60 / 128 / 2,
  stepsPerBar: 8,
  tracks: [
    {
      voice: "whistle",
      gain: 0.1,
      bars: [
        "E5:6 A5:2",
        "A5:2 G5 F5:5",
        "G5:4 r C5 E5 G5",
        "D5:6 r:2",
        "E5:4 A5:2 C6:2",
        "C6:3 A5 F5:4",
        "E5:2 G5 C6:5",
        "B5:4 r:2 G5:2",
        "C6:3 A5 C6:2 D6:2",
        "D6:4 B5:2 G5:2",
        "B5:3 G5 B5:2 E6:2",
        "E6:2 C6:2 A5:4",
        "A5 C6 F6:4 E6:2",
        "D6:3 B5 D6:2 F6:2",
        "E6:6 C6:2",
        "D6:4 r G5 B5 D6",
      ],
    },
    {
      voice: "bass",
      gain: 0.13,
      bars: after(
        "1 1 r 2 1 1 r 2",
        "A2 E3 | F2 C3 | C3 G2 | G2 D3 | A2 E3 | F2 C3 | C3 G2 | G2 D3 | F2 C3 | G2 D3 | E2 B2 | A2 E3 | F2 C3 | G2 D3 | C3 G2 | G2 D3",
      ),
    },
    {
      voice: "pizz",
      gain: 0.045,
      bars: after(
        "r:2 1+2 r:3 2+3 r",
        "A3 C4 E4 | A3 C4 F4 | G3 C4 E4 | G3 B3 D4 | A3 C4 E4 | A3 C4 F4 | G3 C4 E4 | G3 B3 D4 | A3 C4 F4 | G3 B3 D4 | G3 B3 E4 | A3 C4 E4 | A3 C4 F4 | G3 B3 D4 | G3 C4 E4 | G3 B3 D4",
      ),
    },
    {
      voice: "marimba",
      gain: 0.05,
      bars: [
        ...Array<string>(8).fill("r:8"),
        ...after(
          "1 2 3 2 1 2 3 2",
          "F4 A4 C5 | G4 B4 D5 | E4 G4 B4 | A4 C5 E5 | F4 A4 C5 | G4 B4 D5 | E4 G4 C5 | G4 B4 D5",
        ),
      ],
    },
    {
      voice: "pad",
      gain: 0.018,
      bars: [
        ...Array<string>(8).fill("r:8"),
        ...after("1+2:8", "A3 C4 | B3 D4 | B3 E4 | C4 E4 | A3 C4 | B3 D4 | C4 E4 | B3 D4"),
      ],
    },
  ],
};

export const TUNES: Readonly<Record<Level["id"], Tune>> = {
  garden,
  cellar,
  roof,
  glass,
  clock,
  harbour,
  frost,
  train,
};

/** What the kettle hums to itself, played at the goal: note, start and length in seconds. */
export const KETTLE_TUNE: readonly (readonly [number, number, number])[] = (
  [
    ["D5", 0, 0.14],
    ["G5", 0.16, 0.14],
    ["F#5", 0.32, 0.14],
    ["B5", 0.48, 0.34],
    ["A5", 0.88, 0.14],
    ["E5", 1.04, 0.14],
    ["F#5", 1.2, 0.14],
    ["G5", 1.36, 0.8],
  ] as const
).map(([name, at, long]) => [pitch(name), at, long] as const);

/** How far ahead notes are handed to the audio clock, in seconds. */
export const LOOK = 0.15;

export type Emit = (track: number, midi: number, at: number, long: number) => void;

export class Sequencer {
  /** By step of the loop: track, note and length in steps, three numbers a note. */
  private readonly steps: number[][];
  private i = 0;
  private next = -1;

  constructor(readonly tune: Tune) {
    const long = tune.tracks[0]!.bars.length * tune.stepsPerBar;
    this.steps = Array.from({ length: long }, () => []);
    tune.tracks.forEach((track, t) => {
      let step = 0;
      for (const bar of track.bars)
        for (const [names, length] of tokens(bar)) {
          for (const name of names)
            if (name !== "r") this.steps[step]!.push(t, pitch(name), length);
          step += length;
        }
    });
  }

  /** Hands out every note that begins before `now + LOOK`. Allocates nothing. */
  run(now: number, rate: number, emit: Emit): void {
    // At the start, and after the page slept, go on from now.
    if (this.next < now - LOOK) this.next = now + 0.02;
    const step = this.tune.step / rate;
    while (this.next < now + LOOK) {
      const notes = this.steps[this.i]!;
      for (let n = 0; n < notes.length; n += 3)
        emit(notes[n]!, notes[n + 1]!, this.next, notes[n + 2]! * step);
      this.next += step;
      this.i = (this.i + 1) % this.steps.length;
    }
  }
}
