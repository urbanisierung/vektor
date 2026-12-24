/** The voices of three advisers and the citizens: a news item in, a line that somebody says out. */
import type { Line, NewsCode, NewsItem } from "../ports";
import { ADVISERS, CITIZENS, TEXTS } from "./texts";

export interface Voices {
  /** A line about `item`, or null if quiet or every fitting sentence was said within the last hour. `now` in seconds. */
  say(item: NewsItem, now: number): Line | null;
  /** Only urgent news speaks. */
  quiet: boolean;
}

const URGENT: ReadonlySet<NewsCode> = new Set<NewsCode>([
  "noPower",
  "noWater",
  "fire",
  "broke",
  "storm",
  "flood",
]);
const AGAIN_AFTER = 3600;

export function createVoices(random: () => number = Math.random): Voices {
  const said = new Map<string, number>();
  const voices: Voices = {
    quiet: false,
    say(item, now) {
      const { code, n, x, z } = item;
      if (voices.quiet && !URGENT.has(code)) return null;
      const free: [Line["who"], string][] = [];
      for (const [who, sentences] of Object.entries(TEXTS[code]) as [Line["who"], string[]][])
        for (const s of sentences) {
          if (n <= 0 && s.includes("{n}")) continue;
          if (now - (said.get(s) ?? -Infinity) >= AGAIN_AFTER) free.push([who, s]);
        }
      const pick = free[Math.floor(random() * free.length)];
      if (!pick) return null;
      const [who, sentence] = pick;
      said.set(sentence, now);
      const name =
        who === "citizen" ? CITIZENS[Math.floor(random() * CITIZENS.length)]! : ADVISERS[who].name;
      return { who, name, text: sentence.replaceAll("{n}", n.toLocaleString("en")), code, x, z };
    },
  };
  return voices;
}
