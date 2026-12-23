/** Three save slots. Each keeps a copy of the last good save beside it; nothing here throws. */
import type { SaveMeta } from "./api";
import { safeStorage } from "./settings";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export interface Save {
  bytes: Uint8Array<ArrayBuffer>;
  meta: SaveMeta;
}

const SLOTS = 3;
const VERSION = 1;

/** FNV-1a: finds damage, not tampering. */
function checksum(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const whole = (v: unknown, min: number, max: number): boolean =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function isMeta(v: unknown): v is SaveMeta {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    Number.isFinite(m["at"]) &&
    whole(m["place"], 0, 7) &&
    whole(m["hour"], 0, 5) &&
    whole(m["bells"], 0, 5) &&
    Number.isFinite(m["played"]) &&
    (m["played"] as number) >= 0
  );
}

function parse(text: string | null): Save | null {
  try {
    const raw = JSON.parse(text ?? "null") as Record<string, unknown> | null;
    const meta = raw?.["meta"];
    const data = raw?.["data"];
    if (raw?.["v"] !== VERSION || !isMeta(meta) || typeof data !== "string") return null;
    if (raw["checksum"] !== checksum(JSON.stringify(meta) + data)) return null;
    return { bytes: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), meta };
  } catch {
    return null;
  }
}

const key = (slot: number): string | null =>
  whole(slot, 0, SLOTS - 1) ? `longshadow.save.${slot}` : null;

export function createSaves(storage: Store | null = safeStorage()) {
  const get = (k: string): string | null => {
    try {
      return storage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  };
  const set = (k: string, v: string): boolean => {
    try {
      if (!storage) return false;
      storage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  };
  const read = (slot: number): Save | null => {
    const k = key(slot);
    return k === null ? null : (parse(get(k)) ?? parse(get(`${k}.backup`)));
  };
  const list = (): (SaveMeta | null)[] =>
    Array.from({ length: SLOTS }, (_, i) => read(i)?.meta ?? null);
  return {
    write(slot: number, bytes: Uint8Array, meta: SaveMeta): boolean {
      const k = key(slot);
      if (k === null) return false;
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const data = btoa(binary);
      const sum = checksum(JSON.stringify(meta) + data);
      const old = get(k);
      if (old !== null && parse(old)) set(`${k}.backup`, old);
      return set(k, JSON.stringify({ v: VERSION, meta, data, checksum: sum }));
    },
    read,
    list,
    /** The slot written last, or -1. */
    latest(): number {
      let best = -1;
      let at = -Infinity;
      list().forEach((meta, i) => {
        if (meta && meta.at > at) {
          at = meta.at;
          best = i;
        }
      });
      return best;
    },
    erase(slot: number): void {
      const k = key(slot);
      if (k === null) return;
      for (const name of [k, `${k}.backup`]) {
        try {
          storage?.removeItem(name);
        } catch {
          // Nothing to do about a storage that refuses.
        }
      }
    },
  };
}
