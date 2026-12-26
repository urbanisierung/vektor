/** A whole set inside a link: nothing of it ever reaches a server, because browsers keep what follows # to themselves. */
import { type Ask, type Card, type CardSet, LONGEST, MOST, newId } from "./set";

export const HASH = "#set=";
/** Longer links get cut by some messengers. */
export const LONG_LINK = 6000;
/** No honest set unpacks to more. */
const MOST_BYTES = MOST * (LONGEST * 3 + 8) * 4;

async function through(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  most = Infinity,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    if (size > most) {
      void reader.cancel();
      throw new Error("too large");
    }
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const toBase64 = (bytes: Uint8Array): string => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

/** Tabs and line breaks separate the cells here. */
const cell = (text: string): string => text.replaceAll(/\s+/g, " ");

/** What follows the page's address. Pictures are left out. */
export async function toHash(set: CardSet): Promise<string> {
  const text = [
    ["1", set.id, set.ask, set.exam ?? "", cell(set.name)].join("\t"),
    ...set.cards.map((c) =>
      [cell(c.front), cell(c.back), ...(c.hint ? [cell(c.hint)] : [])].join("\t"),
    ),
  ].join("\n");
  const packed = await through(
    new TextEncoder().encode(text),
    new CompressionStream("deflate-raw"),
  );
  return HASH + toBase64(packed);
}

const ASKS: readonly string[] = ["front", "back", "both"] satisfies Ask[];
export const isDay = (text: string): boolean =>
  /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));

/** Null for whatever is not a set: links get cut, and anybody can write one. */
export async function fromHash(hash: string): Promise<CardSet | null> {
  if (!hash.startsWith(HASH)) return null;
  try {
    const bytes = await through(
      fromBase64(decodeURIComponent(hash.slice(HASH.length)).trim()),
      new DecompressionStream("deflate-raw"),
      MOST_BYTES,
    );
    const [head = "", ...lines] = new TextDecoder("utf-8", { fatal: true })
      .decode(bytes)
      .split("\n");
    const [version, id = "", ask = "", exam = "", name = ""] = head.split("\t");
    if (version !== "1" || !/^[\w-]{1,16}$/.test(id) || !ASKS.includes(ask)) return null;
    const cards = lines.slice(0, MOST).flatMap((line): Card[] => {
      const [front = "", back = "", hint = ""] = line.split("\t").map((s) => s.slice(0, LONGEST));
      return front && back ? [{ id: newId(), front, back, ...(hint && { hint }) }] : [];
    });
    if (cards.length === 0) return null;
    return {
      id,
      name: name.slice(0, 60) || "Cards",
      ask: ask as Ask,
      cards,
      ...(isDay(exam) && { exam }),
    };
  } catch {
    return null;
  }
}
