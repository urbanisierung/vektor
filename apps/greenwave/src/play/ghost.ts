/**
 * A drive as a link: where the car was four times a second. Not the hands: a path plays the same in every browser and after every
 * change to the physics. A byte each for the way made good, the distance from the middle and the nose against the course.
 */
export const EVERY = 0.25;
/** The first byte: this, and 16 times the number of the city. Raise it when a course changes: old links are refused then. */
const VERSION = 1;
const CITY = 16;
const WAY = 0.1;
/** Steps of `WAY` that a sample can go back. */
const BACK = 127;
const SIDE = 0.1;
const NOSE = Math.PI / 128;
/** Ten minutes. */
const MOST = 2400;
const HEAD = 11;

export interface Ghost {
  /** Its place in `CITIES`. */
  city: number;
  /** Seconds. */
  time: number;
  greens: number;
  name: string;
  /** Per sample: s, d, and the angle of the nose to the course. */
  path: Float32Array;
}
export interface Recorder {
  begin(): void;
  /** Every frame of the race, `time` since the start. */
  add(time: number, s: number, d: number, nose: number): void;
  done(city: number, time: number, greens: number, name: string): Ghost;
}

export function createRecorder(): Recorder {
  const path = new Float32Array(MOST * 3);
  let count = 0;
  return {
    begin: () => void (count = 0),
    add(time, s, d, nose) {
      while (count < MOST && time >= count * EVERY) path.set([s, d, nose], 3 * count++);
    },
    done: (city, time, greens, name) => ({
      city,
      time,
      greens,
      name,
      path: path.slice(0, count * 3),
    }),
  };
}

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
const sum = (bytes: Uint8Array): number => {
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return (h ^ (h >>> 16)) & 0xffff;
};
/** Letters, digits, spaces: what a name may have, and no more of it. */
export const cleanName = (name: string): string =>
  name
    .normalize("NFKD")
    .replace(/[^\w \-.]/g, "")
    .trim()
    .slice(0, 16);

/** For the part of a link after `#ghost=`. */
export function packGhost({ city, time, greens, name, path }: Ghost): string {
  const count = path.length / 3;
  const text = new TextEncoder().encode(cleanName(name));
  const out = new Uint8Array(HEAD + text.length + count * 3 + 2);
  const view = new DataView(out.buffer);
  out[0] = VERSION + CITY * city;
  view.setUint32(1, Math.round(time * 1000));
  out[5] = greens;
  view.setUint16(6, count);
  out[8] = text.length;
  view.setUint16(9, Math.round((path[0] ?? 0) / WAY));
  out.set(text, HEAD);
  let o = HEAD + text.length;
  // What was rounded off comes back with the next step: nothing adds up.
  let at = view.getUint16(9) * WAY;
  for (let i = 0; i < count; i++) {
    const step = clamp(Math.round(((path[i * 3]! - at) / WAY + BACK) / 2), 0, 255);
    at += (step * 2 - BACK) * WAY;
    out[o++] = step;
    out[o++] = clamp(Math.round(path[i * 3 + 1]! / SIDE), -127, 127) + 128;
    out[o++] = Math.round(path[i * 3 + 2]! / NOSE) & 255;
  }
  view.setUint16(o, sum(out.subarray(0, o)));
  let raw = "";
  for (const b of out) raw += String.fromCharCode(b);
  return btoa(raw).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Null for anything that is not one of ours. */
export function readGhost(text: string): Ghost | null {
  if (text.length > 12_000 || !/^[\w-]+$/.test(text)) return null;
  let raw: string;
  try {
    raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    return null;
  }
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (bytes.length < HEAD + 2 || bytes[0]! % CITY !== VERSION) return null;
  const view = new DataView(bytes.buffer);
  const [count, letters] = [view.getUint16(6), bytes[8]!];
  const end = HEAD + letters + count * 3;
  if (count < 2 || count > MOST || letters > 16 || bytes.length !== end + 2) return null;
  if (view.getUint16(end) !== sum(bytes.subarray(0, end))) return null;
  const path = new Float32Array(count * 3);
  let at = view.getUint16(9) * WAY;
  for (let i = 0; i < count; i++) {
    const o = HEAD + letters + i * 3;
    at += (bytes[o]! * 2 - BACK) * WAY;
    path[i * 3] = at;
    path[i * 3 + 1] = (bytes[o + 1]! - 128) * SIDE;
    path[i * 3 + 2] = ((bytes[o + 2]! << 24) >> 24) * NOSE;
  }
  return {
    city: Math.floor(bytes[0]! / CITY),
    time: view.getUint32(1) / 1000,
    greens: bytes[5]!,
    name: cleanName(new TextDecoder().decode(bytes.subarray(HEAD, HEAD + letters))),
    path,
  };
}

/** Where it is after `time` seconds. Writes s, d, nose; false when it is over the line. */
export function ghostAt({ path }: Ghost, time: number, out: Float64Array): boolean {
  const last = path.length / 3 - 1;
  const u = clamp(time / EVERY, 0, last - 0.0001);
  const i = Math.floor(u);
  for (let k = 0; k < 2; k++)
    out[k] = path[i * 3 + k]! + (path[i * 3 + 3 + k]! - path[i * 3 + k]!) * (u - i);
  const turn = path[i * 3 + 5]! - path[i * 3 + 2]!;
  out[2] = path[i * 3 + 2]! + Math.atan2(Math.sin(turn), Math.cos(turn)) * (u - i);
  return time / EVERY <= last;
}
/** The time at which it was at `s`: for the gap on the display. */
export function ghostTime({ path }: Ghost, s: number): number {
  let [low, high] = [0, path.length / 3 - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (path[middle * 3]! <= s) low = middle;
    else high = middle;
  }
  const [a, b] = [path[low * 3]!, path[high * 3]!];
  return (low + clamp((s - a) / Math.max(0.01, b - a), 0, 1)) * EVERY;
}

/** Of the link one came by. */
export const ghostOfLink = (): Ghost | null =>
  readGhost(new URLSearchParams(location.hash.slice(1)).get("ghost") ?? "");
