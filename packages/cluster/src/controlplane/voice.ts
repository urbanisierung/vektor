/** What the programs of the control plane have in common: how they log, and how they give up. */
import type { Container } from "../api";
import type { Process } from "../kubelet/process";
import { Clock, klog, type Level, says } from "../util/klog";

export type Say = (
  level: Level,
  at: string,
  message: string,
  more?: Record<string, unknown>,
) => void;

/** `raw`: a line in the old style, without quotes. */
export const speaker = (c: Container): { say: Say; raw: Say } => {
  const line: Say = (level, at, text) => {
    const clock = (c.memory["clock"] ??= new Clock()) as Clock;
    c.log(klog(level, c.now, clock.micros(c.now, text), 1, at, text));
  };
  return { raw: line, say: (level, at, message, more) => line(level, at, says(message, more)) };
};

/** The last line of a component that cannot go on. */
export function give(c: Container, err: string): void {
  speaker(c).say("E", "run.go:72", "command failed", { err });
  c.exit(1);
}

export const lacks = (c: Container, path: string | undefined): boolean =>
  Boolean(path) && (c as Process).file(path!) === undefined;
export const unopened = (path: string): string => `open ${path}: no such file or directory`;

export function greet(c: Container, info: string, golang: string, title: string): void {
  const { say } = speaker(c);
  say("I", info, title, { version: "v1.38.0" });
  say("I", golang, "Golang settings", { GOGC: "", GOMAXPROCS: "", GOTRACEBACK: "" });
}
