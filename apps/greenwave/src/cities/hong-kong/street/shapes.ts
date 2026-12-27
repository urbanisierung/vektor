/** Which signs there are, without imports of the engine: `make-signs.ts` reads it, too. */

/** One word on one kind of board: how it is written, and its colours in `STYLES` of signs.ts. */
export interface SignShape {
  word: string;
  kind: "blade" | "board" | "coin" | "round";
  style: number;
}
/** Metres between the arm it hangs from and its upper edge. */
export const HANG = 0.7;
// prettier-ignore
export const SHAPES: readonly SignShape[] = [
  { word: "酒家", kind: "board", style: 0 }, { word: "冰室", kind: "blade", style: 1 }, { word: "大押", kind: "coin", style: 2 },
  { word: "金行", kind: "board", style: 3 }, { word: "茶室", kind: "blade", style: 4 }, { word: "牛肉", kind: "round", style: 0 },
  { word: "麻雀", kind: "blade", style: 5 }, { word: "酒店", kind: "board", style: 6 }, { word: "大酒家", kind: "blade", style: 0 },
  { word: "花店", kind: "round", style: 5 }, { word: "玉石", kind: "blade", style: 7 }, { word: "食店", kind: "board", style: 1 },
  { word: "金玉", kind: "blade", style: 3 }, { word: "海天", kind: "board", style: 4 }, { word: "米行", kind: "blade", style: 6 },
  { word: "月星", kind: "round", style: 4 }, { word: "金月", kind: "board", style: 5 }, { word: "日日", kind: "blade", style: 2 },
];
/** How wide, along the arm, and how high, in letters. */
export function sizeOf(shape: number): readonly [number, number] {
  const { word, kind } = SHAPES[shape]!;
  const n = word.length;
  return kind === "blade"
    ? [1.5, n + 0.9]
    : kind === "board"
      ? [n + 1, 2.1]
      : kind === "coin"
        ? [2.5, 4]
        : [3, 3];
}
