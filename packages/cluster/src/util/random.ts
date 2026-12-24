/** Kubernetes leaves out vowels and look-alikes, so no name becomes a word. */
const SAFE = "bcdfghjklmnpqrstvwxz2456789";
const HEX = "0123456789abcdef";

/** FNV-1a. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** The end of a ReplicaSet's name: the same template gives the same text. */
export function safeHash(text: string, length = 10): string {
  let out = "";
  for (let i = 0; i < length; i++) out += SAFE[hash(`${i}${text}`) % SAFE.length];
  return out;
}

export class Random {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  /** 0 up to, but not, 1. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }
  private text(from: string, length: number): string {
    let out = "";
    for (let i = 0; i < length; i++) out += from[Math.floor(this.next() * from.length)];
    return out;
  }
  /** The five letters at the end of a pod's name. */
  suffix(): string {
    return this.text(SAFE, 5);
  }
  hex(length: number): string {
    return this.text(HEX, length);
  }
  uid(): string {
    return `${this.hex(8)}-${this.hex(4)}-4${this.hex(3)}-${"89ab"[Math.floor(this.next() * 4)]}${this.hex(3)}-${this.hex(12)}`;
  }
}
