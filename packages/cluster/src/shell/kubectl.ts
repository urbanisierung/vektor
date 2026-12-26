/** The original kubectl, wired to the simulated cluster. */
import type { Cluster } from "../api";
import type { ExecReply, Host, Kubectl } from "@vektor/kubectl";
import { CERTIFICATE } from "../controlplane/pki";
import { Random } from "../util/random";
import { START } from "../util/time";
import { attach, portForward, type Running } from "./attach";
import { computing } from "./pause";
import { enter } from "./session";
import type { Builtin } from "./types";

export const kubeconfig = (user: string): string => `apiVersion: v1
kind: Config
current-context: prod
clusters:
  - name: prod
    cluster:
      server: https://api.hyperloaf.example:6443
users:
  - name: ${user}
    user:
      token: ${user}
contexts:
  - name: prod
    context:
      cluster: prod
      user: ${user}
      namespace: default
`;

const CERTIFIED = `Bearer ${CERTIFICATE}`;
/** Who asks: the player, unless kubectl has a certificate from another kubeconfig. */
const authorization = (user: string, headers: Record<string, string>): string => {
  const given = headers["authorization"];
  return given?.startsWith(CERTIFIED) ? given : `Bearer ${user}`;
};

/** kubectl says this because there is no real terminal; here there is one. */
const NO_TTY = /^Unable to use a TTY.*\n/m;

/** Asks for the same container with a command that does nothing: may this user, and is it running? */
function knock(url: URL): string {
  const asked = new URL(url);
  asked.searchParams.delete("command");
  asked.searchParams.set("command", "true");
  return asked.pathname + asked.search;
}

function host(running: Running): Host {
  const { context } = running;
  const { cluster, user, shell, timers } = context;
  // Not `cluster.exec`: this needs the right to do it.
  const exec = async (uri: string, stdin: string): Promise<ExecReply> => {
    const asked = cluster.request("POST", uri, { authorization: `Bearer ${user}` }, stdin);
    const reply = await computing(timers, asked);
    const body = JSON.parse((await reply.body.next()) ?? "{}");
    if (reply.status < 400) return body;
    const stderr = `Error from server (${body.reason}): ${body.message}\n`;
    return { code: 1, stdout: "", stderr };
  };
  return {
    attach: attach(running),
    portForward: portForward(running),
    request: (method, uri, headers, body) =>
      computing(
        timers,
        cluster.request(
          method,
          uri,
          { ...headers, authorization: authorization(user, headers) },
          body,
        ),
      ),
    async exec(uri, stdin) {
      const url = new URL(uri, "http://cluster");
      // `exec -i` without a pipe: the player types, so stay in the container.
      if (!context.piped && url.searchParams.get("stdin") === "true") {
        const answer = await exec(knock(url), "");
        if (answer.code !== 0) return answer;
        const [, namespace, pod] = /namespaces\/([^/]+)\/pods\/([^/]+)\/exec/.exec(url.pathname)!;
        const target = {
          ref: `${namespace}/pod/${pod}`,
          container: url.searchParams.get("container") ?? undefined,
        };
        if (enter(shell, target, url.searchParams.getAll("command")))
          return { code: 0, stdout: "", stderr: "" };
      }
      return exec(uri, stdin);
    },
    async edit(path) {
      if (!context.edit) throw new Error("there is no editor on this terminal");
      const name = path.slice(path.lastIndexOf("/") + 1);
      const text = await context.edit(name, context.files.read(path) ?? "");
      if (text !== null) context.files.write(path, text);
    },
  };
}

const randoms = new WeakMap<Cluster, (bytes: Uint8Array) => void>();
/** The names that kubectl makes up are the same each time, like everything in this cluster. */
function randomOf(cluster: Cluster): (bytes: Uint8Array) => void {
  let fill = randoms.get(cluster);
  if (!fill) {
    const random = new Random(1);
    fill = (bytes) => {
      for (let i = 0; i < bytes.length; i++) bytes[i] = random.next() * 256;
    };
    randoms.set(cluster, fill);
  }
  return fill;
}

export const kubectlProgram =
  (kubectl: Kubectl): Builtin =>
  (args, context) => {
    let out = context.write;
    let entered: (code: number) => void;
    const left = new Promise<number>((resolve) => (entered = resolve));
    const write = (fd: 1 | 2, text: string): void => {
      const shown = fd === 2 ? text.replace(NO_TTY, "") : text;
      if (shown) out(fd, shown);
    };
    const running: Running = {
      context,
      write,
      retarget: (streams) => {
        out = (fd, text) => (fd === 1 ? streams.out : streams.err)(text);
      },
      entered: () => entered(0),
      done: () => done,
    };
    const done: Promise<number> = kubectl.run(args, {
      host: host(running),
      files: context.files,
      cwd: context.cwd,
      env: context.env,
      stdin: context.stdin,
      now: () => START + context.cluster.now * 1000,
      signal: context.signal,
      timers: context.timers,
      random: randomOf(context.cluster),
      write,
    });
    return Promise.race([done, left]);
  };
