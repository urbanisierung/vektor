/** The original kubectl, compiled for the browser, against any API server written in JavaScript. */
import { diffDirectories } from "./diff";
import { Files, goFs, resolvePath } from "./files";

export { Files, resolvePath } from "./files";

export interface HttpReply {
  status: number;
  /** Content type. */
  type: string;
  /** The body in pieces, null at its end. A watch or a followed log goes on until `cancel`. */
  body: { next(): Promise<string | null>; cancel(): void };
  /** More headers, lower case: `warning`. */
  headers?: Record<string, string>;
}

export interface ExecReply {
  code: number;
  stdout: string;
  stderr: string;
}

/** What kubectl reaches outside itself. */
export interface Host {
  /** `uri` is path and query. Header names are in lower case. */
  request(
    method: string,
    uri: string,
    headers: Record<string, string>,
    body: string,
  ): Promise<HttpReply>;
  /**
   * `kubectl exec`: `uri` is /api/v1/namespaces/…/pods/…/exec?command=…&container=….
   * With `tty`, reply with nothing and open the shell in the container after kubectl has ended.
   */
  exec(uri: string, stdin: string, tty: boolean): Promise<ExecReply>;
  /** `kubectl edit`: let the user change this file, then return. */
  edit(path: string): Promise<void>;
  /**
   * `kubectl attach` and `run -i`: `uri` is …/pods/…/attach?container=…&stdin=…. Resolves when the
   * session is over, which for a shell is when the user leaves it.
   */
  attach?(uri: string, stdin: string, tty: boolean): Promise<ExecReply>;
  /**
   * `kubectl port-forward`: `uri` is …/pods/…/portforward. A `local` of 0 asks for any free port.
   * Call `on.listening` with the ports in use, then `on.connection` for each connection. Resolves or
   * rejects when the forwarding ends by itself; Ctrl-C ends kubectl without it.
   */
  portForward?(uri: string, ports: ForwardedPort[], on: Forwarding): Promise<void>;
}

export interface ForwardedPort {
  local: number;
  remote: number;
}

export interface Forwarding {
  listening(ports: readonly ForwardedPort[]): void;
  connection(local: number): void;
}

export interface Run {
  host: Host;
  files: Files;
  cwd: string;
  /** KUBECONFIG and HOME matter most. */
  env: Record<string, string>;
  stdin?: string;
  write(fd: 1 | 2, text: string): void;
  /** Milliseconds since 1970, for the ages that kubectl prints. Default: the real time. */
  now?(): number;
  /** Ctrl-C. */
  signal?: AbortSignal;
}

export interface Kubectl {
  /** `args` without the word kubectl. Returns the exit code, 130 when aborted. */
  run(args: readonly string[], run: Run): Promise<number>;
}

interface Go {
  argv: string[];
  env: Record<string, string>;
  importObject: WebAssembly.Imports;
  exit(code: number): void;
  run(instance: WebAssembly.Instance): Promise<void>;
  mem: DataView;
  _resume(): void;
  _scheduledTimeouts: Map<number, ReturnType<typeof setTimeout>>;
}

/** Pages of 64 KB that the module asks for at least. */
const PAGES = 1024;

/** The host as the Go side calls it. Kept as methods: a host may be an object of a class. */
function outside(host: Host, diff: (from: string, to: string) => string): object {
  return {
    request: host.request.bind(host),
    exec: host.exec.bind(host),
    edit: host.edit.bind(host),
    attach: host.attach?.bind(host),
    portForward: host.portForward?.bind(host),
    diff,
  };
}

/** The program's wall clock: seconds as int64, then nanoseconds, at the stack pointer. */
function setClock(go: Go, now: () => number): void {
  go.importObject["gojs"]!["runtime.walltime"] = (stack: number) => {
    const at = stack >>> 0;
    const ms = now();
    const seconds = Math.floor(ms / 1000);
    go.mem.setUint32(at + 8, seconds, true);
    go.mem.setUint32(at + 12, Math.floor(seconds / 2 ** 32), true);
    go.mem.setInt32(at + 16, Math.floor(ms % 1000) * 1_000_000, true);
  };
}

/** Timers and promises outlive the program, for instance after a watch, and would throw. */
function silence(go: Go): void {
  // Go's own names.
  // oxlint-disable-next-line no-underscore-dangle
  for (const timer of go._scheduledTimeouts.values()) clearTimeout(timer);
  // oxlint-disable-next-line no-underscore-dangle
  go._resume = () => {};
}

/**
 * `wasm`: the unpacked module, see `unpack`. Compiling takes about a second, a command then 0.2 to
 * 0.5 s of processor time, so run it in a worker.
 */
export async function createKubectl(wasm: BufferSource | Response): Promise<Kubectl> {
  // @ts-expect-error: Go's own loader, a script that sets `globalThis.Go`
  await import("../dist/wasm_exec.js");
  const module = await (wasm instanceof Response
    ? WebAssembly.compileStreaming(wasm)
    : WebAssembly.compile(wasm));
  const scope = globalThis as unknown as Record<string, unknown> & { Go: new () => Go };
  /** Memories of commands that have ended. */
  const spare: WebAssembly.Memory[] = [];
  const memory = (): WebAssembly.Memory => {
    const used = spare.pop();
    if (!used) return new WebAssembly.Memory({ initial: PAGES });
    // Go expects zeros.
    new Uint8Array(used.buffer).fill(0);
    return used;
  };
  return {
    async run(args, { host, files, cwd, env, stdin = "", write, now, signal }) {
      const go = new scope.Go();
      let code = 0;
      let over = false;
      go.argv = ["kubectl", ...args];
      go.env = env;
      go.exit = (c) => {
        code = c;
        // At once: a promise that is already settled would still call into the ended program.
        silence(go);
        // At once: an answer may still come in before `run` below goes on.
        silence(go);
      };
      if (now) setClock(go, now);
      const room = memory();
      go.importObject["gojs"]!["memory"] = room;
      const instance = await WebAssembly.instantiate(module, go.importObject);
      const own: Record<string, unknown> = {
        kubectlHost: outside(host, (from, to) =>
          diffDirectories(files, from, to, (p) => resolvePath(cwd, p), (now ?? Date.now)()),
        ),
        fs: goFs(files, cwd, stdin, (fd, text) => {
          if (!over) write(fd as 1 | 2, text);
        }),
        path: { resolve: (path: string) => resolvePath(cwd, path) },
        process: { cwd: () => cwd, pid: 1, ppid: 0, getuid: () => 0, getgid: () => 0 },
      };
      // The program takes these once, before `run` first gives way, so runs do not get in each other's way.
      const before = Object.fromEntries(Object.keys(own).map((name) => [name, scope[name]]));
      Object.assign(scope, own);
      let ended: Promise<void>;
      try {
        ended = go.run(instance);
      } finally {
        Object.assign(scope, before);
      }
      const aborted = new Promise<"aborted">((done) => {
        if (signal?.aborted) done("aborted");
        signal?.addEventListener("abort", () => done("aborted"), { once: true });
      });
      if ((await Promise.race([ended, aborted])) === "aborted") {
        over = true;
        code = 130;
      }
      // One that was given up may still be written to.
      else spare.push(room);
      silence(go);
      return code;
    },
  };
}

/** For `createKubectl`: unpacks kubectl.wasm.gz while it loads. */
export function unpack(response: Response): Response {
  if (!response.ok || !response.body) throw new Error(`kubectl: ${response.status}`);
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip")), {
    headers: { "content-type": "application/wasm" },
  });
}
