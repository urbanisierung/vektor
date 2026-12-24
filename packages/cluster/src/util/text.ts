/** `wc` and `od -c`, for the terminals and the containers. */
const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The counts of one input, without the line end. */
export function count(text: string, flags: ReadonlySet<string>, name?: string): string {
  const counts: Record<string, number> = {
    l: text.split("\n").length - 1,
    w: text.split(/\s+/).filter(Boolean).length,
    c: bytesOf(text).length,
  };
  const wanted = ["l", "w", "c"].filter((f) => flags.size === 0 || flags.has(f));
  const numbers = wanted.map((f) => String(counts[f]).padStart(wanted.length > 1 ? 7 : 1));
  return `${numbers.join(" ")}${name ? ` ${name}` : ""}`;
}

const ESCAPES: Record<number, string> = {
  0: "\\0",
  7: "\\a",
  8: "\\b",
  9: "\\t",
  10: "\\n",
  11: "\\v",
  12: "\\f",
  13: "\\r",
};

/** As `od -c`: sixteen bytes a row behind their offset in octal. `-An` leaves the offsets out. */
export function dump(text: string, offsets = true): string {
  const bytes = [...bytesOf(text)];
  const at = (n: number): string => (offsets ? n.toString(8).padStart(7, "0") : "");
  let out = "";
  for (let i = 0; i < bytes.length; i += 16) {
    const cells = bytes
      .slice(i, i + 16)
      .map((b) =>
        (
          ESCAPES[b] ??
          (b >= 32 && b < 127 ? String.fromCharCode(b) : b.toString(8).padStart(3, "0"))
        ).padStart(4),
      );
    out += `${at(i)}${cells.join("")}\n`;
  }
  return offsets ? `${out}${at(bytes.length)}\n` : out;
}
