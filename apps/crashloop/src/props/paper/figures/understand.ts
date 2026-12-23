/** From a description to a scene as data. Pure: no canvas here. */
import type { Mood } from "./face";
import type { Name } from "./library";
import { COLOR_OF, COUNT_OF, MOOD_OF, NOUN_OF, PLACE_OF, type Place, POSE_OF } from "./words";

export type Layout =
  | "scene"
  | "panels"
  | "compare"
  | "distracted"
  | "pie"
  | "line"
  | "venn"
  | "enlighten"
  | "tower"
  | "buttons"
  | "wanted"
  | "evolution"
  | "org"
  | "family"
  | "map"
  | "motivation";

export interface Actor {
  name: Name;
  count: number;
  mood?: Mood;
  pose?: string;
  color?: string;
  burning?: boolean;
}
export type Kind = "on" | "under" | "front" | "behind" | "beside" | "holds" | "looks" | "chases";
export interface Relation {
  a: number;
  b: number;
  kind: Kind;
}
export interface Scene {
  layout: Layout;
  actors: Actor[];
  relations: Relation[];
  place?: Place;
  /** The place is on fire. */
  burning?: boolean;
  /** Quoted words that somebody says, or that stand below. */
  said?: string;
  caption?: string;
  /** Words that a set-up writes into itself: slices, options, stages. */
  labels: string[];
  panels: Scene[];
  trend?: "up" | "down";
}

const QUOTED = /"([^"]*)"|“([^”]*)”|(?<![A-Za-z0-9])'((?:[^']|'(?=[A-Za-z]))*)'(?![A-Za-z0-9])/g;

const RELATIONS: readonly (readonly [RegExp, Kind])[] = [
  [/\b(looks?|looking|stares?|staring|glances?|watching|watches) (at|back at)?\b/, "looks"],
  [/\b(chasing|chases|chased by|running after|follows|following)\b/, "chases"],
  [
    /\b(holding|holds|with .* in (hand|his hand|her hand)|carrying|carries|hugging|hugs)\b/,
    "holds",
  ],
  [/\bin front of\b/, "front"],
  [/\bbehind\b/, "behind"],
  [/\b(under|underneath|below|beneath|crushed by|supported? by)\b/, "under"],
  [
    /\b(on top of|sitting on|standing on|sits on|stands on|sleeping on|sleeps on|on a|on the|on|atop|riding|rides)\b/,
    "on",
  ],
  [/\b(next to|beside|and|with|near)\b/, "beside"],
];

const STOP = new Set(
  "a an the of in on at to and or is are be it its this that with while for by as from into very some his her their our your my about who which".split(
    " ",
  ),
);

const words = (text: string): string[] => text.match(/[a-z0-9'-]+|[,.;:]/g) ?? [];
const singular = (w: string): string[] => [
  w,
  w.replace(/ies$/, "y"),
  w.replace(/es$/, ""),
  w.replace(/s$/, ""),
];

const describes = (w: string): boolean =>
  MOOD_OF.has(w) ||
  COLOR_OF.has(w) ||
  COUNT_OF.has(w) ||
  /^(a|an|the|very|old|new|burning)$/.test(w);

/** The figures named, with where their words begin and end. */
function nouns(
  tokens: readonly string[],
): { name: Name; from: number; to: number; plural: boolean }[] {
  const found = [];
  for (let i = 0; i < tokens.length;) {
    let hit;
    for (let n = 5; n > 0 && !hit; n--) {
      if (i + n > tokens.length) continue;
      const head = tokens.slice(i, i + n - 1);
      const last = tokens[i + n - 1]!.replace(/'s$/, "");
      for (const form of singular(last)) {
        const name = NOUN_OF.get([...head, form].join(" "));
        if (name) {
          hit = { name, from: i, to: i + n, plural: form !== last };
          break;
        }
      }
    }
    if (hit) found.push(hit);
    i = hit ? hit.to : i + 1;
  }
  return found;
}

/** "A, B and C" as a list. */
export function list(text: string): string[] {
  return text
    .split(/\s*(?:,|;|\/|\band\b|\bvs\.?\b|\bversus\b)\s*/i)
    .map((s) => s.replace(/^[\s:.'"-]+|[\s.'"]+$/g, ""))
    .filter(Boolean)
    .slice(0, 6);
}

function setup(text: string): Layout | undefined {
  const is = (r: RegExp) => r.test(text);
  if (is(/\bvenn\b/)) return "venn";
  if (is(/\bpie ?chart\b|\bpie of\b/)) return "pie";
  if (is(/\b(line|graph|chart|curve)\b.*\b(up|down|rising|falling|drops?|climbs?|exploding)\b/))
    return "line";
  if (is(/\bdistracted\b|looks? (back )?at .* while .* (upset|angry|offended)/))
    return "distracted";
  if (is(/\btwo (red )?buttons\b/)) return "buttons";
  if (is(/\bwanted\b.*poster|^wanted\b|\bwanted:/)) return "wanted";
  if (is(/\bevolution\b/)) return "evolution";
  if (
    is(
      /\b(enlightenment|galaxy brain|expanding brain)\b|brain.*\b(growing|glowing|in (steps|stages))\b/,
    )
  )
    return "enlighten";
  if (
    is(
      /\b(tower|stack|jenga)\b.*\b(tiny|small|single|one)\b|\brests? on (one|a) (tiny|small|single)\b/,
    )
  )
    return "tower";
  if (is(/\borg(anisation|anization)? ?chart\b|\borg chart\b/)) return "org";
  if (is(/\bfamily tree\b/)) return "family";
  if (is(/\b(map of|roadmap|treasure map)\b/)) return "map";
  if (
    is(
      /\b(rejects?|refuses?|says? no to|no to)\b.*\b(likes?|prefers?|yes to|approves?|loves?|chooses?)\b/,
    )
  )
    return "compare";
  if (is(/\b(versus|vs\.?)\s/)) return "compare";
  if (is(/\bmotivational\b|\binspirational\b/)) return "motivation";
  return undefined;
}

/** The words a set-up writes, taken from the sentence. */
function labels(layout: Layout, text: string, quoted: readonly string[]): string[] {
  if (quoted.length >= 2) return quoted.slice(0, 6);
  const after = (r: RegExp) => {
    const m = r.exec(text);
    return m ? list(text.slice(m.index + m[0].length)) : [];
  };
  if (layout === "compare") {
    const two =
      /(?:rejects?|refuses?|says? no to|no to)\s+(.+?)[,;]?\s+(?:but |and )?(?:likes?|prefers?|yes to|approves?|loves?|chooses?)\s+(.+)/i.exec(
        text,
      );
    if (two) return [two[1]!, two[2]!];
    return text.split(/\s+(?:versus|vs\.?)\s+/i).slice(0, 2);
  }
  if (layout === "pie" || layout === "venn") return after(/(?:\bof\b|:|\bshowing\b|\bwith\b)/i);
  // "from fish to toaster: a, b, c" names the stages after the colon.
  if (layout === "evolution" && text.includes(":")) return list(text.slice(text.indexOf(":") + 1));
  if (["buttons", "enlighten", "evolution", "org", "family", "map", "tower"].includes(layout))
    return after(/(?::|\blabell?ed\b|\breading\b|\bfrom\b)/i).flatMap((l) => l.split(/\s+to\s+/));
  if (layout === "line") return after(/(?::|\blabell?ed\b|\bof\b)/i);
  return [...quoted];
}

function panelsOf(text: string): { parts: string[]; titles: string[] } | undefined {
  const marked = text.split(/\bpanel\s*\d\s*[:.-]?\s*/i);
  if (marked.length > 2) return { parts: marked.slice(1, 5), titles: [] };
  const two = /\bbefore\b\s*[:,-]?\s*(.+?)[.;,|]?\s*\bafter\b\s*[:,-]?\s*(.+)/i.exec(text);
  if (two) return { parts: [two[1]!, two[2]!], titles: ["before", "after"] };
  const then = /^\s*first[,:]?\s+(.+)/i.exec(text);
  if (then) {
    const parts = then[1]!
      .split(/[,;.]?\s*\b(?:and then|then|finally|later)\b[,:]?\s*/i)
      .filter((p) => p.trim());
    if (parts.length > 1) return { parts: parts.slice(0, 4), titles: [] };
  }
  return undefined;
}

function cast(tokens: readonly string[]): Pick<Scene, "actors" | "relations"> {
  const found = nouns(tokens);
  const actors: Actor[] = [];
  const relations: Relation[] = [];
  found.forEach((noun, i) => {
    const before = tokens.slice(Math.max(found[i - 1]?.to ?? 0, noun.from - 4), noun.from);
    const after = tokens.slice(noun.to, found[i + 1]?.from ?? tokens.length);
    // A mood or colour right before the next noun belongs to that noun, not to this one.
    let end = after.length;
    while (found[i + 1] && end > 0 && describes(after[end - 1]!)) end--;
    const trailing = after.slice(0, end);
    const actor: Actor = { name: noun.name, count: noun.plural ? 3 : 1 };
    for (const w of before) {
      const n = COUNT_OF.get(w) ?? (/^[2-9]$/.test(w) ? Number(w) : undefined);
      if (n) actor.count = Math.min(n, 6);
    }
    for (const w of [...trailing, ...before]) {
      const mood = MOOD_OF.get(w);
      if (mood) actor.mood ??= mood;
      const pose = POSE_OF.get(w);
      if (pose) actor.pose ??= pose;
      if (w === "burning") actor.burning = true;
    }
    for (const w of before) {
      const color = COLOR_OF.get(w);
      if (color) actor.color = color;
    }
    if (/^on (a |the |his |her )?keyboard\b/.test(tokens.slice(noun.to, noun.to + 3).join(" ")))
      actor.pose = "keyboard";
    actors.push(actor);
    if (i > 0) {
      const between = tokens.slice(found[i - 1]!.to, noun.from).join(" ");
      const kind = RELATIONS.find(([r]) => r.test(between))?.[1];
      if (kind) relations.push({ a: i - 1, b: i, kind });
    }
  });
  // "coffee in hand" and "with a mug" are things held, not things standing around.
  actors.forEach((held, i) => {
    if (i === 0 || held.name !== "mug") return;
    const near = tokens.slice(found[i]!.to, found[i]!.to + 3).join(" ");
    const lead = tokens.slice(found[i - 1]!.to, found[i]!.from).join(" ");
    if (!/^in (his |her |its )?hand/.test(near) && !/\bwith\b/.test(lead)) return;
    const old = relations.findIndex((r) => r.b === i);
    if (old >= 0) relations.splice(old, 1);
    relations.push({ a: i - 1, b: i, kind: "holds" });
  });
  // "keyboard" and "fire" are part of the figure that has them already.
  const gone = new Set<number>();
  actors.forEach((a, i) => {
    const owner = actors[i - 1];
    if (!owner) return;
    if (a.name === "laptop" && owner.pose === "keyboard") gone.add(i);
    if (a.name === "fire" && owner.burning) gone.add(i);
    if (a.name === "calendar" && owner.name === "calendar") gone.add(i);
  });
  const index = actors.map((_, i) => i - [...gone].filter((g) => g < i).length);
  return {
    actors: actors.filter((_, i) => !gone.has(i)),
    relations: relations
      .filter((r) => !gone.has(r.a) && !gone.has(r.b))
      .map((r) => ({ ...r, a: index[r.a]!, b: index[r.b]! })),
  };
}

/** The words worth keeping when nothing else is understood. */
export function keywords(text: string): string {
  const kept = text.split(/\s+/).filter((w) => !STOP.has(w.toLowerCase().replace(/\W/g, "")));
  return kept
    .slice(0, 8)
    .join(" ")
    .replace(/[.,;:]+$/, "");
}

export function understand(description: string, deeper = true): Scene {
  const text = String(description ?? "")
    .slice(0, 600)
    .trim();
  const panels = deeper ? panelsOf(text) : undefined;
  if (panels) {
    return {
      layout: "panels",
      actors: [],
      relations: [],
      labels: panels.titles,
      panels: panels.parts.map((p) => understand(p, false)),
    };
  }
  const quoted = [...text.matchAll(QUOTED)]
    .map((m) => (m[1] ?? m[2] ?? m[3] ?? "").trim())
    .filter(Boolean);
  const plain = text.replace(QUOTED, " ");
  let lower = plain.toLowerCase();
  const layout = setup(text.toLowerCase()) ?? "scene";

  let place: Place | undefined;
  for (const [pattern, name] of PLACE_OF) {
    if (!pattern.test(lower)) continue;
    place = name;
    break;
  }
  const burning =
    place !== undefined &&
    /\b(burning|flaming)\b|\bon fire\b/.test(lower) &&
    /\b(burning|flaming) (kitchen|office|server|room|data|meeting)|\b(kitchen|office|room|cent(er|re)) (is )?on fire/.test(
      lower,
    );
  if (burning) lower = lower.replace(/\b(burning|flaming|on fire)\b/g, " ");
  // The words of the place must not draw things as well.
  for (const [pattern] of PLACE_OF) lower = lower.replace(new RegExp(pattern, "g"), " ");

  // "on fire" says how something is, it does not put it on a fire.
  if (layout === "evolution") lower = lower.split(":")[0]!;
  const { actors, relations } = cast(words(lower.replace(/\bon fire\b/g, "burning")));
  const scene: Scene = {
    layout,
    actors,
    relations,
    labels:
      layout === "scene" || layout === "wanted" || layout === "motivation"
        ? []
        : labels(layout, text, quoted),
    panels: [],
  };
  if (place) scene.place = place;
  if (burning) scene.burning = true;
  if (layout === "line")
    scene.trend = /\b(down|falling|drops?|falls?)\b/i.test(plain) ? "down" : "up";
  if (quoted.length > 0 && scene.labels.length === 0) scene.said = quoted.join(" ");
  if (layout === "scene" && actors.length === 0) {
    const mood = words(lower)
      .map((w) => MOOD_OF.get(w))
      .find(Boolean);
    const pose = words(lower)
      .map((w) => POSE_OF.get(w))
      .find(Boolean);
    actors.push({ name: "toaster", count: 1, mood: mood ?? "surprised", ...(pose && { pose }) });
    const rest = keywords(plain);
    if (rest) scene.caption = rest;
  }
  return scene;
}
