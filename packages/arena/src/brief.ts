/** What the player knows at the beginning. */
import { type Drill, LIMITS, PATIENCE } from "./drill";
import { LATER } from "./judge";
import { MACHINES } from "./machines";

export const brief = (drill: Drill): string => `\
You are on call at Hyperloaf GmbH. Its connected toasters are run by a Kubernetes cluster. It is ${drill.clock}, and your pager says:

${drill.entry.problem.alert}

Find the cause and repair it, so that it stays repaired. Do not break anything else.

You have four tools:
- run: one command line at a terminal, in a small bash with the original kubectl.
- wait: lets time pass.
- talk: asks a colleague. Some of them can give you access that you do not have.
- done: says that the incident is repaired. Look first whether it really is: you have one try.

The terminals:
${Object.entries(MACHINES)
  .map(([id, what]) => `- ${id}: ${what}`)
  .join("\n")}

Time stands still while you think. It passes only while a command waits, while you talk, and with wait. A command that does not end gets Ctrl-C after ${PATIENCE} seconds.
You have ${LIMITS.calls} calls and ${LIMITS.seconds / 3600} hours on the cluster's clock. The cluster is judged when you are done and again ${LATER / 60} minutes later. Only its state counts, not how you got there.`;
