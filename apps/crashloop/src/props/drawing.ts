/** Which drawing a prop of the packs gets. */
import type { Page, Prop } from "@vektor/incidents";
import { artFor } from "./paper/art";
import { boardFor } from "./paper/boards";
import { letterFor } from "./paper/forms";
import { letter, postitFor } from "./paper/papers";
import { mugPrint, poster, sticker } from "./paper/posters";
import { screen } from "./paper/screens";
import { signFor } from "./paper/signs";
import { seeded } from "./random";
import type { Drawing } from "./types";

/** Null for things: they are models, see `modelFor`. */
export function drawingOf({ id, kind, text = "", picture, inspect }: Prop): Drawing | null {
  const random = seeded(id);
  // A prop that nobody drew yet still shows figures that fit what is said about it.
  const figures = picture || inspect || text;
  switch (kind) {
    case "postit":
      return postitFor(id, text, random);
    case "letter":
      return letterFor(id, text, random);
    case "sign":
      return signFor(id, text, random);
    case "whiteboard":
      return boardFor(id, text, picture, random);
    case "poster":
      return poster(text, figures, random, artFor(id));
    case "sticker":
      return sticker(text, figures, random, artFor(id));
    case "mug":
      return mugPrint(text, figures, random, artFor(id));
    case "screen":
      return screen(text, picture, random);
    default:
      return null;
  }
}

export const pageDrawing = ({ id, book, title, text }: Page): Drawing =>
  letter(`# ${title}\n\n${text}`, seeded(id), { kind: "page", title: book });
