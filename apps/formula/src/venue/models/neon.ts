/** Words written in tubes of light. Letters are strokes on a grid of four by six, drawn for this game. */
import type { Shape, V3 } from "@vektor/shell/shape";
import type { P2 } from "@vektor/shell/shape";

/** Strokes: points as two digits, x 0 to 4 and y 0 to 6, y up. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ["00 04 26 44 40", "03 43"],
  B: ["00 06 36 45 44 33 03", "33 42 41 30 00"],
  C: ["45 36 16 05 01 10 30 41"],
  D: ["00 06 26 44 42 20 00"],
  E: ["46 06 00 40", "03 33"],
  F: ["46 06 00", "03 33"],
  G: ["45 36 16 05 01 10 30 41 43 23"],
  I: ["20 26"],
  L: ["06 00 40"],
  M: ["00 06 23 46 40"],
  N: ["00 06 40 46"],
  O: ["16 05 01 10 30 41 45 36 16"],
  R: ["00 06 36 45 44 33 03", "23 40"],
  S: ["45 36 16 05 04 13 33 42 41 30 10 01"],
  T: ["06 46", "26 20"],
  U: ["06 01 10 30 41 46"],
  V: ["06 20 46"],
  W: ["06 10 23 30 46"],
};
/** Of a letter with its gap, in units of the grid. */
const PITCH = 5.6;
const widthOf = (word: string): number => word.length * PITCH - (PITCH - 4);

/** The lines of a word around x = 0 from y = 0 up, `high` metres; `stacked`: letters one under the other, the last one at 0. */
export function strokesOf(word: string, high: number, stacked = false): P2[][] {
  const unit = high / 6;
  const left = (stacked ? 4 : widthOf(word)) / 2;
  return [...word].flatMap((letter, i) => {
    const strokes = LETTERS[letter];
    if (!strokes) throw new Error(`no letter ${letter}`);
    const [x, y] = stacked ? [0, (word.length - 1 - i) * 8] : [i * PITCH, 0];
    return strokes.map((stroke) =>
      stroke
        .split(" ")
        .map((p): P2 => [(x - left + Number(p[0])) * unit, (y + Number(p[1])) * unit]),
    );
  });
}

/**
 * Writes on a plane: `at` is the foot of the word's middle, `right` its direction as one reads it. `shape` must be of a stuff with `lines`.
 */
export function write(
  shape: Shape,
  word: string,
  high: number,
  at: V3,
  right: P2 = [-1, 0],
  { stacked = false, thick = 0.035 } = {},
): void {
  for (const stroke of strokesOf(word, high, stacked))
    shape.line(
      stroke.map(([x, y]): V3 => [at[0] + right[0] * x, at[1] + y, at[2] + right[1] * x]),
      high * thick,
    );
}
