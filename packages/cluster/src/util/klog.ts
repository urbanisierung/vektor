/** Lines as klog writes them: `I0313 08:00:01.123456     812 server.go:42] "Started" node="node-1"`. */
import { hash } from "./random";
import { iso } from "./time";

export type Level = "I" | "W" | "E" | "F";

/** The parts of a second for what one program writes: one line comes after the other. */
export class Clock {
  private second = -1;
  private at = 0;

  micros(now: number, text: string): string {
    const step = hash(`${now}${text}`);
    this.at =
      now === this.second ? Math.min(999_999, this.at + 60 + (step % 3000)) : step % 400_000;
    this.second = now;
    return String(this.at).padStart(6, "0");
  }
}

export const pairs = (more: Record<string, unknown>): string =>
  Object.entries(more)
    .map(([key, value]) => ` ${key}=${JSON.stringify(value)}`)
    .join("");

/** `at`: file and line in the source of the program. */
export function klog(
  level: Level,
  now: number,
  micros: string,
  pid: number,
  at: string,
  text: string,
): string {
  const [, month, day, time] = /-(\d\d)-(\d\d)T([\d:]+)/.exec(iso(now))!;
  return `${level}${month}${day} ${time}.${micros} ${String(pid).padStart(7)} ${at}] ${text}`;
}

/** A structured message: quoted, with its pairs behind it. */
export const says = (message: string, more: Record<string, unknown> = {}): string =>
  JSON.stringify(message) + pairs(more);
