/** Sticky notes. */
import { between, pick, seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { fit, type Hand, type Placed, write } from "./hand";
import { coffeeRing, paper, scribble, shade } from "./stock";

const COLOURS = ["#f7e16d", "#f6a5c1", "#a9e6bd", "#a8d5f4"] as const;
const DOODLES = ["arrow", "toaster", "sad", "coffee"] as const;

/** A trailing "- M." goes to the bottom right. */
export function signed(text: string): { body: string; signature: string } {
  const found = /\s+([-–—]\s?\p{Lu}[^-–—\n!?]{0,18})$/u.exec(text);
  return found
    ? { body: text.slice(0, found.index).trimEnd(), signature: found[1]! }
    : { body: text, signature: "" };
}

/** Shouting picks capitals; everything else gets the same hand for the same words. */
export function handFor(text: string): Hand {
  const { body } = signed(text);
  if (/\p{Lu}{2}/u.test(body) && !/\p{Ll}/u.test(body)) return "capitals";
  if (/^dear\b/i.test(body)) return "grandma";
  return pick(seeded(body), ["marker", "marker", "ballpoint", "hurried", "neat", "grandma"]);
}

function emphasise(c: Ctx, words: readonly Placed[], size: number, random: Random) {
  const loud = words.filter((w) => /^\p{Lu}{3,}|!$/u.test(w.text));
  const long = words.filter((w) => w.text.length > 4);
  const word = loud.length
    ? pick(random, loud)
    : random() < 0.3 && long.length && pick(random, long);
  if (!word) return;
  const colour = random() < 0.6 ? "#c0271c" : "#1b1c20";
  const { x, baseline: y, width: w } = word;
  const o = { colour, width: size * 0.09, random };
  if (random() < 0.65) {
    scribble(
      c,
      [
        [x, y + size * 0.3],
        [x + w / 2, y + size * 0.4],
        [x + w, y + size * 0.2],
      ],
      o,
    );
  } else {
    const [mx, my, rx, ry] = [x + w / 2, y - size * 0.4, w / 2 + size * 0.35, size * 0.85];
    const ring = Array.from({ length: 11 }, (_, i): [number, number] => {
      const a = -2.4 + i * 0.68;
      return [mx + Math.cos(a) * rx, my + Math.sin(a) * ry * (1 + i * 0.012)];
    });
    scribble(c, ring, { ...o, wobble: size * 0.05 });
  }
}

function doodle(c: Ctx, x: number, y: number, s: number, random: Random) {
  const o = { colour: "#2a2b31", width: s * 0.045, wobble: s * 0.02, random };
  const line = (...p: [number, number][]) =>
    scribble(
      c,
      p.map(([a, b]): [number, number] => [x + a * s, y + b * s]),
      o,
    );
  const ring = (cx: number, cy: number, r: number) =>
    line(
      ...Array.from({ length: 10 }, (_, i): [number, number] => [
        cx + Math.cos(i * 0.72) * r,
        cy + Math.sin(i * 0.72) * r,
      ]),
    );
  const kind = pick(random, DOODLES);
  if (kind === "coffee") coffeeRing(c, x + s * 0.5, y + s * 0.5, s * 0.55, random);
  else if (kind === "arrow") {
    line([0, 0.8], [0.3, 0.3], [0.7, 0.3], [1, 0.6]);
    line([0.72, 0.62], [1, 0.6]);
    line([1.02, 0.6], [0.98, 0.3]);
  } else if (kind === "sad") {
    ring(0.5, 0.5, 0.45);
    for (const ex of [0.36, 0.64]) line([ex, 0.32], [ex, 0.43]);
    line([0.3, 0.74], [0.5, 0.63], [0.7, 0.74]);
  } else {
    // A toaster with one slice on its way out.
    for (const p of [
      [0.1, 0.45],
      [1.1, 0.45],
    ] as [number, number][])
      line(p, [p[0], 0.95]);
    line([0.1, 0.45], [1.1, 0.45]);
    line([0.1, 0.95], [1.1, 0.95]);
    line([0.3, 0.44], [0.3, 0.14]);
    line([0.3, 0.14], [0.45, 0], [0.75, 0], [0.9, 0.14]);
    line([0.9, 0.14], [0.9, 0.44]);
    line([1.1, 0.55], [1.24, 0.55]);
  }
}

export function postit(text: string, random: Random): Drawing {
  const { body, signature } = signed(text);
  const hand = handFor(text);
  const width = body.length > 62 || body.split("\n").length > 4 ? 127 : 76;
  const height = 76;
  // Yellow stays the usual one.
  const colour = pick(random, [COLOURS[0], COLOURS[0], ...COLOURS]);
  return {
    width,
    height,
    paint(c, r) {
      paper(c, width, height, colour, r);
      // The glued strip stuck flat; below it the sheet curls towards the light and away again.
      shade(c, [0, 0, width, 14], "90,60,0,0.09", "90,60,0,0.05");
      shade(c, [0, 14, width, 4], "90,60,0,0.07", "255,255,255,0");
      shade(c, [0, height * 0.5, width, height * 0.35], "255,255,255,0", "255,255,255,0.14");
      shade(c, [0, height * 0.85, width, height * 0.15], "255,255,255,0.14", "70,45,0,0.14");
      const room = height - 11 - (signature ? 11 : 0);
      const size = fit(body, hand, width - 9, room, 10);
      // Measure by writing off the paper, then set it in the middle of the free room.
      const at = { hand, x: 4.5, size, width: width - 9 };
      const probe = write(c, body, { ...at, random: seeded(body), y: -1000 });
      const spare = room - probe.height;
      const top = 6 + Math.min(spare * 0.35, 8);
      const made = write(c, body, { ...at, random: r, y: top });
      emphasise(c, made.words, size, r);
      if (signature) {
        const s = Math.min(6.5, size);
        const y = height - s * 1.6 - 3;
        write(c, signature, { hand, random: r, x: width - 5, y, size: s, align: "right" });
      }
      const below = height - (top + made.height) - 4;
      const left = signature ? 6 : between(r, 6, width - 26);
      if (below > 12) doodle(c, left, height - 3 - Math.min(below, 16), Math.min(below, 16), r);
    },
  };
}
