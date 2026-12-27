/** Sets of cards: what they are, and how they come out of text that somebody pastes. */

export interface Card {
  id: string;
  front: string;
  back: string;
  hint?: string;
  /** A data URL. It stays out of links. */
  picture?: string;
}

/** Which side is the question. */
export type Ask = "front" | "back" | "both";

export interface CardSet {
  id: string;
  name: string;
  cards: Card[];
  ask: Ask;
  /** Day of a test, YYYY-MM-DD: until then every lamp is to be bright. */
  exam?: string;
  /** Its island has sunk; what is known stays known. */
  asleep?: boolean;
}

/** Cards on one island. */
export const PER_ISLAND = 40;
/** Islands in the sea. */
export const ISLANDS = 16;
/** Cards in one set, so that one mistake does not fill the sea. */
export const MOST = 400;

export const newId = (): string => crypto.randomUUID().slice(0, 8);

/** An upper bound for a side of a card: longer ones do not fit in the air. */
export const LONGEST = 240;

export interface Pasted {
  cards: Card[];
  /** Lines that were left out, as they stood. */
  skipped: string[];
}

const HEADERS = new Set(
  [
    "front,back",
    "question,answer",
    "term,definition",
    "word,translation",
    "word,meaning",
    "frage,antwort",
    "vorderseite,rückseite",
    "begriff,definition",
    "wort,übersetzung",
  ].map((s) => s),
);

/** Text exports of Anki carry HTML. */
function plain(text: string): string {
  if (!/[<&]/.test(text)) return text.trim();
  return text
    .replaceAll(/<(br|\/div|\/p)\b[^>]*>/gi, " ")
    .replaceAll(/<\/?[a-z][^>]*>/gi, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** Rows of a table as spreadsheets write them: quotes around cells that hold a separator or a line break. */
export function rows(text: string, separator: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = (): void => {
    row.push(cell);
    cell = "";
  };
  const endRow = (): void => {
    endCell();
    if (row.some((c) => c.trim())) out.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell.trim() === "" && closes(text, i, separator)) {
      cell = "";
      quoted = true;
    } else if (c === separator) endCell();
    else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  endRow();
  return out;
}

/** Whether the quote at `i` is closed right before a separator or the end of a line. Otherwise it is only a quote. */
function closes(text: string, i: number, separator: string): boolean {
  for (let k = i + 1; k < text.length; k++) {
    if (text[k] !== '"') continue;
    if (text[k + 1] === '"') {
      k++;
      continue;
    }
    const next = text.slice(k + 1).match(/^[ \r]*/)![0].length + k + 1;
    return next >= text.length || text[next] === "\n" || text[next] === separator;
  }
  return false;
}

/** The first of these that most lines have. A dash or an equals sign counts only with spaces around it. */
const LOOSE = [" = ", " – ", " — ", " - ", " : ", ": "];

function separatorOf(lines: readonly string[]): string | null {
  const most = (s: string): boolean =>
    lines.filter((l) => l.includes(s)).length > lines.length * 0.5;
  for (const s of ["\t", ";", ...LOOSE, ","]) if (most(s)) return s;
  return null;
}

const RULE =
  /^\s*\{\s*(\d{1,4})\s*-\s*(\d{1,4})\s*\}\s*([+\-−*x×·:÷/])\s*\{\s*(\d{1,4})\s*-\s*(\d{1,4})\s*\}\s*$/;

/** `{2-12} × {2-12}`: every sum of that kind, or null when it is no rule. What is the same twice comes once. */
export function sums(line: string): [string, string][] | null {
  const m = RULE.exec(line);
  if (!m) return null;
  const [a0, a1, b0, b1] = [m[1], m[2], m[4], m[5]].map(Number) as [number, number, number, number];
  const sign = { "*": "×", x: "×", "·": "×", ":": "÷", "/": "÷", "-": "−" }[m[3]!] ?? m[3]!;
  const same = a0 === b0 && a1 === b1;
  const out: [string, string][] = [];
  for (let a = a0; a <= a1 && out.length < MOST; a++) {
    for (let b = b0; b <= b1 && out.length < MOST; b++) {
      if (sign === "×" && !(same && b < a)) out.push([`${a} × ${b}`, String(a * b)]);
      else if (sign === "+" && !(same && b < a)) out.push([`${a} + ${b}`, String(a + b)]);
      else if (sign === "−" && a >= b) out.push([`${a} − ${b}`, String(a - b)]);
      // The result comes from the range, so that nothing is left over.
      else if (sign === "÷" && b > 0) out.push([`${a * b} ÷ ${b}`, String(a)]);
    }
  }
  return out;
}

/** Two or three columns: question, answer, hint. Whatever separates them in most lines. */
export function paste(text: string): Pasted {
  const cards: Card[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  const put = (front: string, back: string, hint = ""): boolean => {
    const [f, b, h] = [plain(front), plain(back), plain(hint)].map((s) => s.slice(0, LONGEST)) as [
      string,
      string,
      string,
    ];
    if (!f || !b || cards.length >= MOST) return false;
    if (seen.has(`${f}\n${b}`)) return true;
    seen.add(`${f}\n${b}`);
    cards.push({ id: newId(), front: f, back: b, ...(h && { hint: h }) });
    return true;
  };
  const clean = text.replaceAll("\r\n", "\n").replace(/^\uFEFF/, "");
  const lines = clean.split("\n").filter((l) => l.trim() && !/^#[a-z ]+:/i.test(l));
  const rest = lines.filter((line) => {
    const made = sums(line);
    if (!made) return true;
    for (const [front, back] of made) put(front, back);
    return false;
  });
  // A table from a page or a chat: | a | b |, with a line of dashes under its head.
  const piped = rest.filter((l) => /^\s*\|.*\|\s*$/.test(l)).length > rest.length / 2;
  const separator = piped ? "|" : separatorOf(rest);
  let table: string[][];
  if (piped)
    table = rest
      .filter((l) => !/^[\s|:-]+$/.test(l))
      .map((l) =>
        l
          .trim()
          .replaceAll(/^\||\|$/g, "")
          .split("|"),
      );
  else if (separator === null) table = rest.map((l) => [l]);
  else if (separator.length === 1) table = rows(rest.join("\n"), separator);
  else
    table = rest.map((l) => {
      const at = l.indexOf(separator);
      return at < 0 ? [l] : [l.slice(0, at), l.slice(at + separator.length)];
    });
  table.forEach((row, i) => {
    const [front = "", back = "", hint] = row;
    if (i === 0 && HEADERS.has(`${plain(front)},${plain(back)}`.toLowerCase())) return;
    if (!put(front, back, hint)) skipped.push(row.join(" ").trim());
  });
  return { cards, skipped };
}

/** `next` in place of `old`: cards with the same question keep their id, and with it what is known of them. */
export function keepIds(old: readonly Card[], next: readonly Card[]): Card[] {
  const ids = new Map(old.map((c) => [c.front, c]));
  return next.map((card) => {
    const known = ids.get(card.front);
    if (!known) return card;
    ids.delete(card.front);
    const picture = card.picture ?? known.picture;
    return { ...card, id: known.id, ...(picture && { picture }) };
  });
}

/** Islands that a set takes. */
export const islandsOf = (cards: number): number => Math.max(1, Math.ceil(cards / PER_ISLAND));
