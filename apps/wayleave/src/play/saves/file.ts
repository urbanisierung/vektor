/** A save as a file: "WAYL", version, length of the meta (both u32, little end first), meta as JSON, the city. */
import type { Slot } from "./store";

export type SaveData = Omit<Slot, "slot">;
export type Unpacked = { ok: true; save: SaveData } | { ok: false; why: string };

const MAGIC = [0x57, 0x41, 0x59, 0x4c]; // WAYL
const VERSION = 1;
const HEAD = 12;

export function pack(save: SaveData): Uint8Array<ArrayBuffer> {
  const { name, day, people, money, when, picture, bytes } = save;
  const meta = new TextEncoder().encode(
    JSON.stringify({ name, day, people, money, when, picture, size: bytes.length }),
  );
  const out = new Uint8Array(HEAD + meta.length + bytes.length);
  out.set(MAGIC);
  const view = new DataView(out.buffer);
  view.setUint32(4, VERSION, true);
  view.setUint32(8, meta.length, true);
  out.set(meta, HEAD);
  out.set(bytes, HEAD + meta.length);
  return out;
}

const no = (why: string): Unpacked => ({ ok: false, why });
const DAMAGED = "This save file is damaged, so it was left alone.";

/** Whether the city inside is sound is for `City.load` to say. */
export function unpack(data: Uint8Array): Unpacked {
  if (data.length < HEAD || MAGIC.some((b, i) => data[i] !== b)) {
    return no("This is not a Wayleave save file.");
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const version = view.getUint32(4, true);
  if (version > VERSION) return no("This save is from a newer Wayleave. Reload to get it.");
  if (version < VERSION)
    return no("This save is from an older Wayleave and can no longer be read.");
  const end = HEAD + view.getUint32(8, true);
  if (end > data.length) return no(DAMAGED);
  try {
    const meta = JSON.parse(new TextDecoder().decode(data.subarray(HEAD, end))) as Record<
      string,
      unknown
    >;
    const { name, day, people, money, when, picture, size } = meta;
    const numbers = [day, people, money, when].every((n) => Number.isFinite(n));
    if (typeof name !== "string" || !numbers || size !== data.length - end) return no(DAMAGED);
    const save = { name, day, people, money, when, bytes: new Uint8Array(data.subarray(end)) };
    if (typeof picture === "string" && picture.startsWith("data:image/")) {
      return { ok: true, save: { ...save, picture } as SaveData };
    }
    return { ok: true, save: save as SaveData };
  } catch {
    return no(DAMAGED);
  }
}

/** Letters and digits of any script, so that the name is a file name everywhere. */
const fileName = (name: string): string =>
  name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "city";

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers read the address only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadSave(save: SaveData): void {
  download(new Blob([pack(save)]), `${fileName(save.name)}.wayleave`);
}

/** Call right after a frame is drawn: a WebGPU canvas is empty later. False: there was no picture. */
export function downloadPicture(canvas: HTMLCanvasElement, name: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) download(blob, `${fileName(name)}.png`);
        resolve(blob !== null);
      }, "image/png");
    } catch {
      resolve(false);
    }
  });
}
