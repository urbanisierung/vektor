import type { Files } from "@vektor/kubectl";
import type { Program } from "../api";
import type { Shell } from "./shell";

type ProgramIo = Parameters<Program["run"]>[1];

/** What a built-in program gets: the same as a `Program`, and the insides of the terminal. */
export interface Context extends ProgramIo {
  /** There is something on stdin: a pipe or `<`. */
  piped: boolean;
  files: Files;
  shell: Shell;
  /** Absolute. */
  path(path: string): string;
}

export type Builtin = (args: string[], context: Context) => number | Promise<number>;
