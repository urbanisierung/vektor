/**
 * Four neighbouring tiles in one file. The page is hosted where twenty thousand files are the limit,
 * and ten places of 1600 tiles are nearly as many. In the repository every tile stays a file of its own.
 */

/** Tiles along each side of a pack. */
export const SIDE = 2;
/** Its name, and which of its tiles a tile is. */
export const packOf = (column: number, row: number) => ({
  name: `${Math.floor(column / SIDE)}_${Math.floor(row / SIDE)}.pack`,
  part: (row % SIDE) * SIDE + (column % SIDE),
});

/** The lengths of the parts, u32 each, then the parts. */
export function packed(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const head = parts.length * 4;
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, head));
  const lengths = new DataView(out.buffer);
  let at = head;
  parts.forEach((part, i) => {
    lengths.setUint32(i * 4, part.length, true);
    out.set(part, at);
    at += part.length;
  });
  return out;
}
export function partOf(pack: Uint8Array<ArrayBuffer>, part: number): Uint8Array<ArrayBuffer> {
  const lengths = new DataView(pack.buffer, pack.byteOffset, SIDE * SIDE * 4);
  let at = SIDE * SIDE * 4;
  for (let i = 0; i < part; i++) at += lengths.getUint32(i * 4, true);
  return pack.subarray(at, at + lengths.getUint32(part * 4, true));
}

/** The packs asked for last: a neighbour often comes from the same one. */
const packs = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
export const packAt = (url: string): Promise<Uint8Array<ArrayBuffer>> => {
  const known = packs.get(url);
  if (known) return known;
  const coming = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  });
  coming.catch(() => packs.delete(url));
  packs.set(url, coming);
  if (packs.size > 4) packs.delete(packs.keys().next().value!);
  return coming;
};

/** The bytes of one tile of the city at `base`, as they lie there: each in a file, or in packs. */
export async function tileAt(
  base: string,
  column: number,
  row: number,
  inPacks: boolean,
): Promise<Response | Uint8Array<ArrayBuffer>> {
  if (!inPacks) return fetch(new URL(`tiles/${column}_${row}.bin`, base));
  const { name, part } = packOf(column, row);
  return partOf(await packAt(new URL(`tiles/${name}`, base).href), part);
}
