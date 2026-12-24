export interface Line {
  at: number;
  text: string;
}

/** Lines that a container keeps; the oldest go. */
const KEPT = 2000;

/** What one run of a container has written. */
export class Log {
  lines: Line[] = [];
  closed = false;
  /** Of all lines ever written; they lie on the node's disk. */
  bytes = 0;
  private readonly listeners = new Set<(line: Line | null) => void>();

  write(at: number, text: string): void {
    for (const part of text.split("\n")) {
      const line = { at, text: part };
      this.lines.push(line);
      this.bytes += part.length + 1;
      for (const listener of this.listeners) listener(line);
    }
    if (this.lines.length > 2 * KEPT) this.lines = this.lines.slice(-KEPT);
  }

  close(): void {
    this.closed = true;
    for (const listener of this.listeners) listener(null);
    this.listeners.clear();
  }

  /** Null at the end. */
  listen(listener: (line: Line | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
