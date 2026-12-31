/** Shows what the rules have decided, one beat after the other. The game itself is already further on, and saved. */
import type { Beat } from "../core/parse";

export interface Crew {
  say(who: string, text: string): void;
  /** Nobody says anything any more. */
  quiet(): void;
  /** A beat that does something. Returns the seconds it takes, or a promise to wait for. */
  act(op: string, args: readonly string[]): number | Promise<void>;
  /** All has been shown. */
  done(): void;
  /** Seconds for a line, Infinity waits for a click. */
  seconds(text: string): number;
}
const count = (text: string): number => text.split(/\s+/).length;
/** 200 words a minute, and a moment to look up. `speed`: 0 slow, 1 normal, 2 fast, 3 waits. */
export const reading = (text: string, speed: number): number =>
  speed >= 3 ? Infinity : (0.9 + count(text) * 0.3) * [1.6, 1, 0.62][speed]!;

export class Director {
  private queue: Beat[] = [];
  private left = 0;
  private line = false;
  private busy = false;
  constructor(private readonly crew: Crew) {}
  get active(): boolean {
    return this.busy || this.line || this.left > 0 || this.queue.length > 0;
  }
  /** Somebody is speaking: a click goes on. */
  get speaking(): boolean {
    return this.line;
  }
  play(beats: readonly Beat[]): void {
    const idle = !this.active;
    this.queue.push(...beats);
    if (idle) this.next();
  }
  /** On to the next line. */
  skip(): void {
    if (this.busy) return;
    this.left = 0;
    if (this.line || this.queue.length > 0) this.next();
  }
  /** Everything at once, for whoever leaves in the middle. */
  drop(): void {
    this.queue = [];
    this.left = 0;
    if (this.line) this.crew.quiet();
    this.line = false;
  }
  update(dt: number): void {
    if (this.busy || this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) this.next();
  }
  private next(): void {
    const { crew } = this;
    if (this.line) crew.quiet();
    this.line = false;
    this.left = 0;
    for (;;) {
      const b = this.queue.shift();
      if (!b) {
        crew.done();
        return;
      }
      if (b.kind === "say") {
        this.line = true;
        this.left = crew.seconds(b.text);
        crew.say(b.who, b.text);
        return;
      }
      const wait = crew.act(b.op, b.args);
      if (typeof wait !== "number") {
        this.busy = true;
        void wait.then(() => {
          this.busy = false;
          this.next();
        });
        return;
      }
      if (wait > 0) {
        this.left = wait;
        return;
      }
    }
  }
}
