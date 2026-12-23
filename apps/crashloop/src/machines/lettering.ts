/** Names on things: one part per letter, so any text can change at any time and stays sharp from close by. */
import type { Material, MeshData } from "@vektor/engine";
import { Flat, glyphs, textWidth } from "@vektor/shell";
import type { Piece, Pose, Stage } from "./stage";

const DEPTH = 0.012;
const letters = new Map<string, MeshData | null>();

/** Flat letters of height 1 with their front at z = 0, or null for a letter without a shape. */
function shape(letter: string): MeshData | null {
  let mesh = letters.get(letter);
  if (mesh === undefined) {
    const flat = new Flat();
    for (const outline of glyphs(letter, 1))
      flat.face(
        outline.map(([x, y]) => [x, y, DEPTH]),
        [0, 0, 1],
      );
    letters.set(letter, (mesh = flat.triangles > 0 ? flat.build() : null));
  }
  return mesh;
}

/** The font has capitals only. */
export const printable = (text: string): string => text.toUpperCase().replaceAll("_", "-");

/** Shortens in the middle, where names of pods have the least to say. */
export function fit(text: string, size: number, width: number): string {
  if (textWidth(printable(text), size) <= width) return text;
  for (let keep = text.length - 1; keep > 1; keep--) {
    const front = Math.ceil(keep * 0.6);
    const short = `${text.slice(0, front)}..${text.slice(text.length - (keep - front))}`;
    if (textWidth(printable(short), size) <= width) return short;
  }
  return text.slice(0, 1);
}

export class Label {
  private pieces: Piece[] = [];
  private shown = "";
  constructor(
    private readonly stage: Stage,
    private readonly room: number,
    private readonly look: Material,
    private readonly at: Pose,
    /** Where the baseline starts, or its middle. */
    private readonly place: readonly [x: number, y: number, z: number],
    private readonly size: number,
    private readonly options: { width?: number; middle?: boolean } = {},
  ) {}

  write(text: string): void {
    if (text === this.shown) return;
    this.shown = text;
    for (const piece of this.pieces) piece.remove();
    this.pieces = [];
    const { size } = this;
    const { width, middle } = this.options;
    const line = printable(width === undefined ? text : fit(text, size, width));
    const [x, y, z] = this.place;
    const start = middle ? x - textWidth(line, size) / 2 : x;
    // The width of what comes before, plus the gap that `textWidth` leaves out at the end.
    let before = "";
    for (const letter of line) {
      const mesh = shape(letter);
      if (mesh) {
        const left = before ? textWidth(`${before}.`, size) - textWidth(".", size) : 0;
        const piece = this.stage.part(mesh, this.look, { castsShadow: false }).add(this.room);
        piece.set(this.at, start + left, y, z, size, size, 1);
        this.pieces.push(piece);
      }
      before += letter;
    }
  }

  remove(): void {
    this.write("");
  }
}
