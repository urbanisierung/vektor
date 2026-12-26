/** The four tools over the Model Context Protocol. */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { brief } from "./brief";
import type { Drill } from "./drill";
import { MACHINE_IDS } from "./machines";

const text = (output: string) => ({ content: [{ type: "text" as const, text: output }] });

/** `over`: called after each call that has ended the drill. */
export function createServer(drill: Drill, over: () => void): McpServer {
  const server = new McpServer(
    { name: "on-call", version: "1.0.0" },
    { instructions: brief(drill) },
  );
  const answer = async (output: Promise<string>) => {
    const said = await output;
    if (drill.result) over();
    return text(said);
  };
  server.registerTool(
    "run",
    {
      description:
        "Runs one command line at a terminal and returns what it prints. Pipes, quotes, variables, loops, redirections and here-documents work. A shell opened with `kubectl exec -it` stays open for the next calls at that terminal.",
      inputSchema: z.object({
        command: z.string().min(1).describe("The command line, for example `kubectl get pods -A`"),
        terminal: z.enum(MACHINE_IDS).default("laptop").describe("The terminal to type at"),
        edits: z
          .array(z.object({ find: z.string().min(1), replace: z.string() }))
          .optional()
          .describe(
            "For commands that open an editor (`kubectl edit`, `vi`): what to replace in it. Each `find` is replaced once.",
          ),
      }),
    },
    ({ command, terminal, edits }) => answer(drill.run(command, terminal, edits)),
  );
  server.registerTool(
    "wait",
    {
      description: "Lets time pass in the cluster.",
      inputSchema: z.object({ seconds: z.number().int().min(1).max(3600) }),
    },
    ({ seconds }) => answer(drill.wait(seconds)),
  );
  server.registerTool(
    "talk",
    {
      description:
        "Talks to colleagues. Without `say` it lists who is there and what you can say to them, with numbers.",
      inputSchema: z.object({
        say: z.number().int().min(1).optional().describe("The number of what you want to say"),
      }),
    },
    ({ say }) => answer(drill.talk(say)),
  );
  server.registerTool(
    "done",
    {
      description: "Says that the incident is repaired. This ends it.",
      inputSchema: z.object({}),
    },
    () => answer(drill.done()),
  );
  return server;
}
