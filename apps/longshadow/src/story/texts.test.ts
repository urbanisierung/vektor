import { Flag, Hour } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { check, LINE } from "./check";
import { aftermath, ending, fates, ORDER } from "./ending";
import { MINUTES } from "./minutes";
import { follow, READINGS, reading } from "./rules";
import { holds, run, spotOf, type World } from "./runner";
import { sallow } from "./talks/sallow";
import { NOTES, PAGES, TALKS, VOICES } from "./texts";
import { Told } from "./told";
import type { FlagId } from "./types";

const AFTER = [0, 1, 2, 3, 4, 5].map((i) => Told.out + i);

test("no talk is broken", () => {
  const wrong = check({ talks: TALKS, voices: VOICES, notes: NOTES, pages: PAGES });
  // The ending sets who is out, and asks what Oda was told.
  const ENDING = [
    `flag ${Told.truth} is never asked for`,
    ...AFTER.map((f) => `flag ${f} is never set`),
  ];
  expect(wrong.filter((w) => !ENDING.includes(w))).toEqual([]);
  expect(MINUTES.length).toBe(24);
});

/** All flags that the places and the wardens set, one after another in any order. */
const FROM_SIM: FlagId[] = [
  Flag.MILL_WHEEL,
  Flag.WALL_STONES,
  Flag.WALL_TIMBER,
  Flag.LENS,
  Flag.LIGHTHOUSE,
  Flag.TARN_SLUICE,
  Flag.TARN_CHANNEL,
  Flag.TARN_TO_LAKE,
  Flag.TARN_TO_BURN,
  Flag.WALL_GAP,
  Flag.ROAD_CLEAR,
  Flag.BRIDGE,
  ...[0, 1, 2, 3, 4, 5].map((i) => Flag.LAMP_POSTS + i),
  ...[0, 1, 2].map((i) => Flag.LANDINGS + i),
  ...[1, 2, 3, 4, 5].flatMap((h) => [Flag.BELLS + h, Flag.HOURS + h]),
];

/** Somebody who talks to everybody, picks at random and turns the light at random. */
function play(seed: number, seen: Set<string>, lazy: number): Set<FlagId> {
  let r = seed * 7919 + 1;
  const random = (n: number) => {
    r = (Math.imul(r, 1103515245) + 12345) >>> 0;
    return (r >>> 8) % n;
  };
  const flags = new Set<FlagId>([Flag.HOURS]);
  const world = { has: (f: number) => flags.has(f), hour: 0, lamp: false };
  const set = (f: FlagId) => void flags.add(f);
  const waiting = FROM_SIM.filter(() => random(100) >= lazy);
  if (random(2)) waiting.splice(waiting.indexOf(Flag.TARN_TO_LAKE), 1);
  const round = (length = 400) => {
    for (let i = 0; i < length; i++) {
      world.hour = random(6);
      if (!flags.has(Flag.HOURS + world.hour)) world.hour = Hour.held;
      world.lamp = random(2) === 0;
      const talk = TALKS[random(TALKS.length)]!;
      if (spotOf(talk, world)) {
        const running = run(talk, world, (f) => f !== Flag.HOUR_STRUCK && set(f));
        for (let steps = 0; running.line; steps++) {
          expect(steps).toBeLessThan(3000);
          const { who, text, choices } = running.line;
          seen.add(`${talk.person}|${who}|${text}`);
          running.next(choices.length ? random(choices.length) : undefined);
        }
      }
      const note = NOTES[random(NOTES.length)]!;
      if (holds(note.when, world)) {
        note.sets?.forEach(set);
        seen.add(note.id);
      }
      for (const v of VOICES)
        if (!flags.has(v.sets[0]!) && holds(v.when, world)) {
          v.sets.forEach(set);
          seen.add(v.say[0]!);
        }
      if (flags.has(Flag.TOOLS) && waiting.length && random(5) === 0)
        set(waiting.splice(random(waiting.length), 1)[0]!);
      follow(world, set);
    }
  };
  // Some hurry to the top and meet hardly anybody.
  round(seed % 4 ? 400 : 40);
  set(Flag.BELL_WARDENS);
  round(seed % 4 ? 400 : 20);
  if (seed % 8 === 4) READINGS.forEach((name) => set(reading(name)));
  set(Flag.HOUR_STRUCK);
  aftermath(world).forEach(set);
  set(Flag.EVENING);
  round();
  return flags;
}

test("everything that is written can be read, and nobody is locked out", () => {
  const seen = new Set<string>();
  const all = new Set<FlagId>();
  for (let seed = 0; seed < 240; seed++)
    play(seed, seen, [0, 0, 5, 12, 30, 100][seed % 6]!).forEach((f) => all.add(f));
  const unread = [
    ...TALKS.flatMap((t) =>
      Object.values(t.nodes).flatMap((n) =>
        n.say.map((s) => `${t.person}|${n.who ?? t.person}|${s}`),
      ),
    ),
    ...NOTES.map((n) => n.id),
    ...VOICES.map((v) => v.say[0]!),
  ].filter((k) => !seen.has(k));
  expect(unread).toEqual([]);
  for (const r of READINGS) expect(all.has(reading(r))).toBe(true);
});

const world = (flags: FlagId[]): World => ({
  has: (f) => flags.includes(f),
  hour: 0,
  lamp: false,
});

test("32 endings, each true to what was done", () => {
  const texts = new Set<string>();
  for (let bits = 0; bits < 32; bits++) {
    const done = READINGS.filter((_, i) => bits & (1 << i));
    const w = world(done.map(reading));
    const fate = fates(w);
    const lost = READINGS.filter((r) => fate[r] === "lost");
    const fetched = READINGS.filter((r) => fate[r] === "ines");
    for (const r of READINGS) expect(fate[r] === "safe").toBe(done.includes(r));
    expect(fetched.length).toBe(done.length === 5 ? 0 : 1);
    expect(aftermath(w).includes(Told.inesHome)).toBe(done.length === 5);
    const beats = ending(w);
    expect(beats.map((b) => b.id).filter((id, i, a) => a[i - 1] !== id)).toEqual([
      "strike",
      "sun",
      "slope",
      ...ORDER,
      "ines",
      "dusk",
    ]);
    for (const b of beats) for (const s of b.say) expect(s.length, s).toBeLessThanOrEqual(LINE);
    const text = JSON.stringify(beats);
    texts.add(text);
    const number = ["Nobody", "Four", "Eight", "Twelve", "Sixteen", "Twenty"][5 - lost.length]!;
    if (done.length > 0)
      expect(text).toContain(`${number}${done.length === 5 ? "-one" : ""} people`);
  }
  expect(texts.size).toBe(32);
});

test("on the road nobody stands in another", () => {
  const out = sallow.map((t) => t.spots[0]!.at);
  for (const [i, a] of out.entries())
    for (const b of out.slice(0, i))
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.6);
});
