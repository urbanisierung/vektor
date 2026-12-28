/** Japanese writing for signs, drawn by ourselves as strokes: x to the right and y down in squares of 10 by 10. Common words only, no names. */
export type Stroke = readonly number[];
const DOTS: readonly Stroke[] = [
  [7.6, 0.6, 8.4, 2],
  [9, 0.2, 9.8, 1.5],
];
const KA: readonly Stroke[] = [
  [1.5, 3.5, 8.3, 3.5, 7.8, 8.5, 6.3, 8.2],
  [4.8, 1.2, 4.5, 5, 2, 9],
];
const KE: readonly Stroke[] = [
  [3.5, 1.2, 1.5, 5],
  [2.8, 3.5, 8.8, 3.5],
  [6.3, 3.5, 5.8, 6.5, 3.5, 9],
];
const KU: readonly Stroke[] = [
  [3.8, 1.2, 1.5, 5],
  [3.4, 2.6, 8.2, 2.6, 7, 6.3, 3, 9],
];
const TSU: readonly Stroke[] = [
  [1.6, 3, 2.6, 5.2],
  [4.6, 2.5, 5.4, 4.7],
  [8.4, 2.8, 7, 6.5, 3, 9],
];
const HA: readonly Stroke[] = [
  [3.5, 3, 1.2, 8.5],
  [6, 2.5, 8.8, 8.5],
];
// prettier-ignore
const GLYPHS: Readonly<Record<string, readonly Stroke[]>> = {
  ラ: [[2, 2, 8, 2], [1.5, 4.5, 8.5, 4.5, 7.5, 7, 4, 9]],
  // As in lines from top to bottom.
  ー: [[5, 1, 5, 9]],
  メ: [[7.5, 1.5, 5.5, 5.5, 2, 8.8], [3, 3.5, 8, 8]],
  ン: [[2, 2.5, 4, 4], [2, 8.5, 5.5, 7, 8.5, 3]],
  カ: KA,
  ガ: [...KA, ...DOTS],
  オ: [[1.2, 3.5, 8.8, 3.5], [6, 1.2, 6, 8.8, 4.6, 8.2], [5.9, 3.6, 1.5, 8]],
  ケ: KE,
  ゲ: [...KE, ...DOTS],
  ホ: [[1.2, 3.3, 8.8, 3.3], [5, 1.2, 5, 8.8, 3.9, 8.2], [3, 5, 1.4, 7.8], [7, 5, 8.6, 7.8]],
  テ: [[2.5, 2, 7.5, 2], [1, 4.5, 9, 4.5], [5.2, 4.5, 4.8, 7, 2.8, 9]],
  ル: [[3.2, 2, 3, 6, 1, 8.8], [5.8, 1.5, 5.8, 8.5, 9, 5.8]],
  サ: [[1, 3.7, 9, 3.7], [3.2, 1.3, 3.2, 6.2], [6.8, 1.3, 6.6, 6, 4, 9]],
  ウ: [[5, 1, 5, 2.8], [1.8, 5.2, 1.8, 2.9, 8.3, 2.9, 7.5, 6.3, 4, 9]],
  ナ: [[1, 3.8, 9, 3.8], [5.2, 1.2, 5, 5.5, 2.3, 9]],
  フ: [[1.7, 2.2, 8.3, 2.2, 7.2, 6, 3, 9]],
  ェ: [[3, 5.2, 7, 5.2], [5, 5.2, 5, 8.6], [2.3, 8.6, 7.7, 8.6]],
  バ: [...HA, ...DOTS],
  ク: KU,
  ス: [[2, 2.2, 7.6, 2.2, 5.5, 6, 1.4, 9], [5.6, 5.9, 8.8, 8.8]],
  リ: [[2.8, 1.8, 2.8, 6], [7.2, 1.4, 7.2, 6, 4.5, 9]],
  シ: [[2.3, 1.8, 4.2, 3], [1.4, 4.3, 3.2, 5.5], [1.8, 8.8, 5.5, 7.2, 8.8, 3.2]],
  タ: [...KU, [3.6, 4.8, 6.8, 6.5]],
  コ: [[1.8, 2.2, 8, 2.2, 8, 8.3], [1.4, 8.3, 8.6, 8.3]],
  イ: [[7.8, 1.3, 5, 4.3, 1.3, 6.3], [5.3, 4.2, 5.3, 9]],
  ネ: [[5, 0.9, 5.6, 2.2], [1.8, 3.2, 7.8, 3.2, 4.8, 5.8, 1.2, 7.6], [5, 5.6, 5, 9.2], [6.2, 5.6, 8.8, 7.3]],
  ム: [[4.8, 1.5, 2.6, 7.9, 8.2, 7.4], [6.5, 5.2, 8.9, 8.9]],
  キ: [[1.8, 3.2, 8.2, 2.7], [1.2, 6, 8.8, 5.4], [4.5, 1, 5.6, 9.2]],
  ミ: [[2.6, 1.8, 7.8, 3], [2.3, 4.6, 7.3, 5.7], [1.8, 7.4, 8.2, 9]],
  ツ: TSU,
  ヅ: [...TSU, ...DOTS],
  ロ: [[1.8, 2.4, 8.2, 2.4, 8.2, 8.4, 1.8, 8.4, 1.8, 2.4]],
  ヤ: [[1.2, 4, 8.6, 3.1, 6.8, 5.6], [3.4, 1.4, 5.4, 9.2]],
  ヨ: [[2, 2, 8, 2, 8, 8.6], [2.4, 5.2, 8, 5.2], [1.8, 8.6, 8, 8.6]],
  酒: [[1.2, 1.8, 2.2, 2.6], [0.8, 4.2, 1.8, 5], [0.8, 9, 2.4, 6.2], [3.2, 1.8, 9.4, 1.8], [3.6, 3.8, 9, 3.8, 9, 9, 3.6, 9, 3.6, 3.8], [5.3, 1.8, 5.2, 4.5, 4.2, 6], [7.2, 1.8, 7.2, 5.5, 8.6, 5.8], [3.8, 7.3, 8.8, 7.3]],
  本: [[1, 3, 9, 3], [5, 1, 5, 9.4], [4.8, 3.2, 1, 7.8], [5.2, 3.2, 9, 7.8], [3.2, 7.2, 6.8, 7.2]],
  肉: [[1.8, 9.2, 1.8, 2.8, 8.2, 2.8, 8.2, 9, 7.2, 9], [5.2, 1, 4.6, 3.6, 2.8, 5.4], [5, 3.4, 7.2, 5.2], [4.8, 5.6, 3, 8], [5, 5.8, 7.2, 7.8]],
  花: [[1, 2.2, 9, 2.2], [3.3, 1, 3.3, 3.4], [6.7, 1, 6.7, 3.4], [3.8, 4, 1.2, 7], [2.6, 5.8, 2.6, 9.4], [8.2, 4.6, 5, 6.8], [5.2, 4, 5.2, 8.6, 9, 8.6, 9, 7.4]],
};

/** One straight piece of a stroke: its middle, half its length, the direction it runs in. Metres on the sign: x right, y up. */
export type Piece = readonly [x: number, y: number, half: number, dx: number, dy: number];
/** The strokes of a word; the first square's upper left corner at 0, `size` metres a square, the next below it or (`flat`) beside it. */
export function strokes(
  word: string,
  size: number,
  flat = false,
  glyphs: Readonly<Record<string, readonly Stroke[]>> = GLYPHS,
): Piece[] {
  const out: Piece[] = [];
  [...word].forEach((letter, n) => {
    const glyph = glyphs[letter];
    if (!glyph) throw new Error(`no strokes for ${letter}`);
    const [left, top] = flat ? [n * size, 0] : [0, -n * size];
    for (const stroke of glyph)
      for (let i = 0; i + 3 < stroke.length; i += 2) {
        let [ax, ay, bx, by] = stroke.slice(i, i + 4) as [number, number, number, number];
        // Lying down the long sound lies down, too.
        if (flat && letter === "ー") [ax, ay, bx, by] = [ay, ax, by, bx];
        const k = size / 10;
        const [dx, dy] = [(bx - ax) * k, -(by - ay) * k];
        const long = Math.hypot(dx, dy) || 1;
        out.push([
          left + ((ax + bx) / 2) * k,
          top - ((ay + by) / 2) * k,
          long / 2,
          dx / long,
          dy / long,
        ]);
      }
  });
  return out;
}
/** From top to bottom on the fronts. Trades and common words. */
export const WORDS = [
  "ラーメン",
  "カラオケ",
  "ホテル",
  "サウナ",
  "カフェ",
  "クスリ",
  "スシ",
  "ミカヅキ",
  "ゲーム",
  "酒",
  "コイン",
  "メガネ",
  "肉",
  "ステーキ",
  "タコヤキ",
  "花",
  "バー",
  "本",
  "ネコカフェ",
  "ヨルナカ",
] as const;
