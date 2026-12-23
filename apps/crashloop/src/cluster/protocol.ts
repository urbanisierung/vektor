/** What the page and the cluster's worker say to each other. */
import type { Manifest, Ref } from "@vektor/cluster";
import type { TerminalId } from "@vektor/incidents";
import type { Traffic } from "../machines/traffic";

/** `run` and `ask` are numbers the sender makes up; the answer repeats them. */
export type ToWorker =
  | { type: "start"; seed?: number }
  | { type: "pause"; paused: boolean }
  /** Skips time, on top of the worker's own clock. */
  | { type: "advance"; seconds: number }
  /** Answered by `prompt`. A terminal lives on: opening it again changes nothing. */
  | { type: "open"; terminal: TerminalId }
  | { type: "run"; terminal: TerminalId; run: number; line: string }
  | { type: "abort"; run: number }
  | { type: "complete"; terminal: TerminalId; ask: number; line: string }
  | { type: "edited"; ask: number; text: string | null };

export type FromWorker =
  /** The first `changes` have been sent before. */
  | { type: "ready" }
  | { type: "failed"; message: string }
  /** Bytes of kubectl. `total` is 0 while unknown; `loaded` is `total` when it can be used. */
  | { type: "progress"; loaded: number; total: number }
  | { type: "changes"; now: number; revision: number; changed: Manifest[]; gone: Ref[] }
  /** Once a second: what moved in the cluster, see machines/traffic.ts. */
  | { type: "traffic"; traffic: Traffic }
  | { type: "prompt"; terminal: TerminalId; prompt: string }
  | { type: "output"; run: number; fd: 1 | 2; text: string }
  | { type: "ended"; run: number; terminal: TerminalId; code: number; prompt: string }
  | { type: "completions"; ask: number; words: string[] }
  | { type: "edit"; run: number; ask: number; name: string; text: string };

/** One end: a Worker, the scope inside it, or a stand-in for tests. */
export interface Port<Out, In> {
  postMessage(message: Out): void;
  addEventListener(type: "message", listener: (event: MessageEvent<In>) => void): void;
}
