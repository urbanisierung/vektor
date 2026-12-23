/** Which drawing a prop of the packs gets. */
import type { Page, Prop } from "@vektor/incidents";
import { artFor } from "./paper/art";
import { letter, type LetterKind, postit, sign, whiteboard } from "./paper/papers";
import { mugPrint, poster, sticker } from "./paper/posters";
import { screen } from "./paper/screens";
import { seeded } from "./random";
import type { Drawing } from "./types";

const kinds: readonly (readonly [RegExp, LetterKind])[] = [
  [/^(from|to|subject|re):/im, "mail"],
  [/postmortem/i, "postmortem"],
  [/\bfax\b/i, "fax"],
  [/ticket|INC-\d/i, "ticket"],
];
const letterKind = (text: string): LetterKind =>
  kinds.find(([pattern]) => pattern.test(text))?.[1] ?? "letter";

/** Null for things: they are models, see `modelOf`. */
export function drawingOf({ id, kind, text = "", picture }: Prop): Drawing | null {
  const random = seeded(id);
  switch (kind) {
    case "postit":
      return postit(text, random);
    case "letter":
      return letter(text, random, { kind: letterKind(text) });
    case "sign":
      return sign(text, random);
    case "whiteboard":
      return whiteboard(text, picture, random);
    case "poster":
      return poster(text, picture, random, artFor(id));
    case "sticker":
      return sticker(text, picture, random, artFor(id));
    case "mug":
      return mugPrint(text, picture, random, artFor(id));
    case "screen":
      return screen(text, picture, random);
    default:
      return null;
  }
}

export const pageDrawing = ({ id, book, title, text }: Page): Drawing =>
  letter(`# ${title}\n\n${text}`, seeded(id), { kind: "page", title: book });
