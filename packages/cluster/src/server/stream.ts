import type { HttpReply } from "@vektor/kubectl";

/** A body that is written while somebody reads it. */
export class Pipe {
  private readonly parts: string[] = [];
  private wake: (() => void) | null = null;
  private over = false;
  get ended(): boolean {
    return this.over;
  }
  /** Called once: at the end, or when the reader goes. */
  onClose: (() => void) | undefined;

  readonly body: HttpReply["body"] = {
    next: async () => {
      while (this.parts.length === 0) {
        if (this.over) return null;
        // One reader at a time: each turn waits for the next write.
        // oxlint-disable-next-line no-await-in-loop
        await new Promise<void>((done) => {
          this.wake = done;
        });
      }
      return this.parts.splice(0).join("");
    },
    cancel: () => {
      this.parts.length = 0;
      this.end();
    },
  };

  write(text: string): void {
    if (this.over || !text) return;
    this.parts.push(text);
    this.stir();
  }

  end(): void {
    if (this.over) return;
    this.over = true;
    this.onClose?.();
    this.stir();
  }

  private stir(): void {
    const { wake } = this;
    this.wake = null;
    wake?.();
  }
}
