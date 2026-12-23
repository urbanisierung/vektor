/** Containers that run a command of the pod: `kubectl run look --image=busybox -- sleep 600`. */
import type { App } from "../api";
import { type Image, TOOLS } from "../kubelet/images";
import type { Process } from "../kubelet/process";
import { runIn } from "./programs";
import { split, words } from "./programs/words";

export const isToolbox = (image: Image): boolean => TOOLS.includes(image.full);

/** Program that the image starts when there are only args. */
const ENTRY: Record<string, string> = { "curlimages/curl": "curl" };

interface State {
  steps: string[][];
  /** Starts again at the end: `while true; do …; done`. */
  forever: boolean;
  at: number;
  until: number;
}

function plan(
  argv: readonly string[],
  env: Readonly<Record<string, string>>,
): Pick<State, "steps" | "forever"> {
  const [program = "", flag = "", script = ""] = argv;
  if (!/(^|\/)(ba|a)?sh$/.test(program) || !/^-\w*c$/.test(flag))
    return { steps: argv.length ? [[...argv]] : [], forever: false };
  const [, loop] = /while (?:true|:|sleep \d+)\s*;\s*do\s+(.*?);?\s*done/s.exec(script) ?? [];
  const lines = split(loop ?? script, /^(?:;|&&|\n)/);
  return {
    forever: loop !== undefined,
    // Only `sleep` is a step of its own; all else goes to the shell as it is.
    steps: lines.map((l) =>
      /^(exec\s+)?sleep\s/.test(l) ? words(l.replace(/^exec\s+/, ""), env) : ["sh", "-c", l],
    ),
  };
}

const UNITS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
function sleepOf(text = ""): number {
  const [, number, unit = "s"] = /^(\d+\.?\d*)([smhd])?$/.exec(text) ?? [];
  return number === undefined ? Infinity : Number(number) * UNITS[unit]!;
}

function work(c: Process): void {
  const state = c.memory["steps"] as State;
  while (c.exitCode === undefined && c.now >= state.until) {
    const step = state.steps[state.at++];
    if (!step) {
      if (!state.forever) c.exit((c.memory["code"] as number | undefined) ?? 0);
      state.at = 0;
      // One round a second at most.
      state.until = c.now + 1;
      return;
    }
    if (step[0] === "sleep") state.until = c.now + sleepOf(step[1]);
    else if (/^exit\b/.test(step[2] ?? ""))
      c.exit(Number(step[2]!.split(/\s+/)[1] ?? c.memory["code"] ?? 0));
    else if (/^tail$/.test(step[0]!) && step.includes("-f")) state.until = Infinity;
    else {
      const { code, stdout, stderr } = runIn(c, step, "");
      const text = (stdout + stderr).replace(/\n$/, "");
      if (text) c.log(text);
      c.memory["code"] = code;
    }
  }
}

export function toolbox(image: string): App {
  return {
    image,
    start(c) {
      const entry = ENTRY[image];
      const command = (c as Process).command ?? (entry ? [entry] : []);
      const argv = [...command, ...c.args];
      c.memory["steps"] = { ...plan(argv, c.env), at: 0, until: 0 } satisfies State;
      work(c as Process);
    },
    tick: (c) => work(c as Process),
  };
}
