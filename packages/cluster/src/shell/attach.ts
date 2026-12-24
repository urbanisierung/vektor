/** The long-running halves of kubectl on a terminal: `attach`, `run -i` and `port-forward`. */
import type { ExecReply, Host } from "@vektor/kubectl";
import type { Json } from "../util/json";
import type { Message, Reply } from "../api";
import { computing } from "./pause";
import { enter } from "./session";
import type { Shell, Streams } from "./shell";
import type { Context } from "./types";

/** A connection to a forwarded port of this machine. */
export type Forwarded = (message: Message) => Reply;

/** What the commands of one kubectl need from the terminal. */
export interface Running {
  context: Context;
  /** Where kubectl prints: the streams of the latest line. */
  write(fd: 1 | 2, text: string): void;
  retarget(streams: Streams): void;
  /** The terminal is in a container now; the line is done although kubectl is not. */
  entered(): void;
  /** Settles with the exit code of kubectl. */
  done(): Promise<number>;
}

const SHELLS = /(^|\/)(ba|a|z)?sh$/;

async function call(context: Context, method: string, uri: string, body = "") {
  const { cluster, user, timers } = context;
  const asked = cluster.request(method, uri, { authorization: `Bearer ${user}` }, body);
  const reply = await computing(timers, asked);
  const answer: Json = JSON.parse((await reply.body.next()) ?? "{}");
  return { ok: reply.status < 400, answer };
}

const podOf = (url: URL): { namespace: string; pod: string } => {
  const [, namespace = "", pod = ""] = /namespaces\/([^/]+)\/pods\/([^/]+)/.exec(url.pathname)!;
  return { namespace, pod };
};

const result = (stdout = "", stderr = "", code = 0): ExecReply => ({ code, stdout, stderr });

/** `kubectl attach deploy/x`: what the container prints from now on, until Ctrl-C. */
async function follow(running: Running, path: string, container: string): Promise<ExecReply> {
  const { context } = running;
  const asked = context.cluster.request(
    "GET",
    `${path}/log?follow=true&tailLines=0&container=${container}`,
    { authorization: `Bearer ${context.user}` },
    "",
  );
  const reply = await computing(context.timers, asked);
  context.signal?.addEventListener("abort", () => reply.body.cancel(), { once: true });
  for (let text = await reply.body.next(); text !== null; text = await reply.body.next())
    running.write(1, text);
  return result();
}

export const attach =
  (running: Running): NonNullable<Host["attach"]> =>
  async (uri, stdin) => {
    const { context } = running;
    const url = new URL(uri, "http://cluster");
    const { namespace, pod } = podOf(url);
    const path = url.pathname.replace(/\/attach$/, "");
    const container = url.searchParams.get("container")!;
    const { ok, answer } = await call(context, "POST", uri);
    if (!ok) return result("", `Error from server (${answer.reason}): ${answer.message}\n`, 1);
    const argv: string[] = answer.argv;
    const leave = (code: number) => call(context, "POST", `${uri}&exit=${code}`);
    const typing = url.searchParams.get("stdin") === "true";
    if (typing && !context.piped) {
      let ended: ((reply: ExecReply) => void) | undefined;
      const session = new Promise<ExecReply>((resolve) => (ended = resolve));
      const target = { ref: `${namespace}/pod/${pod}`, container };
      const entered = enter(context.shell, target, argv, async (code, streams) => {
        running.retarget(streams);
        await leave(code);
        running.write(
          1,
          `Session ended, resume using 'kubectl attach ${pod} -c ${container} -i -t' command\n`,
        );
        ended!(result());
        return running.done();
      });
      if (entered) {
        running.entered();
        return session;
      }
    }
    if (typing && SHELLS.test(argv[0] ?? "") && argv.length === 1) {
      const query = `command=${argv[0]}&container=${container}`;
      const run = await call(context, "POST", `${path}/exec?${query}`, stdin);
      await leave(run.answer.code ?? 0);
      return result(run.answer.stdout, run.answer.stderr);
    }
    return follow(running, path, container);
  };

const inUse = (port: number): string =>
  `Unable to listen on port ${port}: Listeners failed to create with the following errors: [unable to create listener: Error listen tcp4 127.0.0.1:${port}: bind: address already in use unable to create listener: Error listen tcp6 [::1]:${port}: bind: address already in use]\n`;

const refused = (port: number): string =>
  `IPv4: dial tcp4 127.0.0.1:${port}: connect: connection refused IPv6 dial tcp6 [::1]:${port}: connect: connection refused `;

const all = new WeakMap<object, Map<string, Map<number, Forwarded>>>();

/** The ports of one machine: terminals on it see the same. */
export function forwardsOf(shell: Shell): Map<number, Forwarded> {
  let hosts = all.get(shell.cluster);
  if (!hosts) all.set(shell.cluster, (hosts = new Map()));
  let ports = hosts.get(shell.host);
  if (!ports) hosts.set(shell.host, (ports = new Map()));
  return ports;
}

/** For `:80`. */
function freePort(taken: ReadonlyMap<number, unknown>): number {
  let port = 40_001;
  while (taken.has(port)) port++;
  return port;
}

export const portForward =
  (running: Running): NonNullable<Host["portForward"]> =>
  async (uri, wanted, on) => {
    const { context } = running;
    const { cluster, shell, signal } = context;
    const { namespace, pod } = podOf(new URL(uri, "http://cluster"));
    const { ok, answer } = await call(context, "POST", uri);
    if (!ok) throw new Error(`error upgrading connection: ${answer.message}`);
    const forwards = shell.forwards;
    const open: { local: number; remote: number }[] = [];
    const close = () => {
      for (const { local } of open) forwards.delete(local);
    };
    return new Promise<void>((_, reject) => {
      const lose = (): void => {
        close();
        reject(new Error("lost connection to pod"));
      };
      for (const { local, remote } of wanted) {
        const port = local || freePort(forwards);
        if (forwards.has(port)) {
          running.write(2, inUse(port));
          continue;
        }
        open.push({ local: port, remote });
        forwards.set(port, (message) => {
          on.connection(port);
          const ref = `${namespace}/pod/${pod}`;
          const reply = cluster.get(ref)
            ? cluster.dial(ref, "localhost", remote, message)
            : ({ error: "refused" } as const);
          if (reply.error !== "refused") return reply;
          running.write(
            2,
            `E portforward.go] "Unhandled Error" err="an error occurred forwarding ${port} -> ${remote}: error forwarding port ${remote} to pod ${pod}, uid : failed to connect to localhost:${remote} inside namespace, ${refused(remote)}"\n`,
          );
          lose();
          return { error: "reset" };
        });
      }
      if (open.length === 0) {
        const list = wanted.map((p) => `{${p.local} ${p.remote}}`).join(" ");
        reject(new Error(`unable to listen on any of the requested ports: [${list}]`));
        return;
      }
      signal?.addEventListener("abort", close, { once: true });
      on.listening(open);
    });
  };
