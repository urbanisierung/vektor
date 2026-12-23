/** Disks have a size. What lies on one is a record: files, and the state that programs keep there. */
import type { DiskSpace } from "../api";

export type Disk = Record<string, unknown>;

/** A file of which only the size matters, besides a few words for `cat`. */
export class File {
  bytes: number;
  at: number;
  text: string;
  constructor(bytes: number, at: number, text = "") {
    this.bytes = bytes;
    this.at = at;
    this.text = text;
  }
}

/** What a disk lies on. */
export interface Medium {
  size(): number;
  /** Of a medium that several disks share. */
  used?(): number;
  /** ext4 keeps 5 % for root. */
  reserved?: number;
}

const MEDIUM = Symbol("medium");
const OWN = Symbol("own");
type Marked = Disk & { [MEDIUM]?: Medium; [OWN]?: number };

export const attach = (disk: Disk, medium: Medium): Disk =>
  Object.assign(disk, { [MEDIUM]: medium });

export const bytesOf = (value: unknown): number =>
  value instanceof File ? value.bytes : typeof value === "string" ? value.length : 0;

/** What is on this disk alone. */
export function filled(disk: Disk): number {
  let sum = (disk as Marked)[OWN] ?? 0;
  for (const value of Object.values(disk)) sum += bytesOf(value);
  return sum;
}

export function spaceOf(disk: Disk): DiskSpace {
  const medium = (disk as Marked)[MEDIUM];
  const size = (): number => medium?.size() ?? Number.MAX_SAFE_INTEGER;
  const used = (): number => medium?.used?.() ?? filled(disk);
  return {
    get size() {
      return size();
    },
    get used() {
      return used();
    },
    get free() {
      return Math.max(0, Math.floor(size() * (1 - (medium?.reserved ?? 0))) - used());
    },
    set(bytes) {
      (disk as Marked)[OWN] = bytes;
    },
  };
}

const UNITS = "KMGTP";

/** As `df -h` and `ls -lh` write it: rounded up, one decimal below ten. */
export function human(bytes: number): string {
  if (bytes < 1024) return String(bytes);
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1023.95) {
    value /= 1024;
    unit++;
  }
  const short = Math.ceil(value * 10 - 1e-6) / 10;
  return `${short < 10 ? short.toFixed(1) : Math.ceil(value - 1e-6)}${UNITS[unit]}`;
}
