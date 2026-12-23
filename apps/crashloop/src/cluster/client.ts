/** The page's side: starts the worker, keeps the view, and hands out its terminals. */
import type { Terminal, TerminalIo } from "@vektor/cluster";
import type { TerminalId } from "@vektor/incidents";
import type { Traffic } from "../machines/traffic";
import type { FromWorker, Port, ToWorker } from "./protocol";
import { type ClusterView, createView } from "./view";

export interface ClusterClient {
  readonly view: ClusterView;
  /** The view has all objects. */
  readonly ready: Promise<void>;
  /** 0..1, how much of kubectl is here. Commands wait for it by themselves. */
  readonly progress: number;
  /** Calls back about once a second, while the cluster runs. Returns the way to stop it. */
  onTraffic(listener: (traffic: Traffic) => void): () => void;
  pause(paused: boolean): void;
  /** Skips time. */
  advance(seconds: number): void;
  /** Always the same one for an id. Its prompt is "" until the worker has answered. */
  terminal(id: TerminalId): Terminal & { readonly opened: Promise<void> };
}

interface Remote {
  terminal: Terminal & { readonly opened: Promise<void> };
  prompt: string;
  opened(): void;
}

export function createClient(port: Port<ToWorker, FromWorker>, seed?: number): ClusterClient {
  const send = (message: ToWorker): void => port.postMessage(message);
  const view = createView();
  const remotes = new Map<TerminalId, Remote>();
  const runs = new Map<number, { io: TerminalIo | undefined; done(code: number): void }>();
  const asks = new Map<number, (words: string[]) => void>();
  const ready = Promise.withResolvers<void>();
  const watchers = new Set<(traffic: Traffic) => void>();
  let progress = 0;
  let numbers = 0;

  const take = (message: FromWorker): void => {
    switch (message.type) {
      case "ready":
        return ready.resolve();
      case "failed":
        console.error(`cluster: ${message.message}`);
        return ready.reject(new Error(message.message)); // nothing happens after `ready`
      case "progress":
        progress = message.total > 0 ? message.loaded / message.total : 0;
        return;
      case "changes":
        return view.take(message);
      case "traffic":
        for (const watcher of watchers) watcher(message.traffic);
        return;
      case "prompt": {
        const remote = remotes.get(message.terminal);
        if (remote) remote.prompt = message.prompt;
        return remote?.opened();
      }
      case "output":
        return runs.get(message.run)?.io?.write(message.fd, message.text);
      case "ended": {
        const remote = remotes.get(message.terminal);
        if (remote) remote.prompt = message.prompt;
        const run = runs.get(message.run);
        runs.delete(message.run);
        return run?.done(message.code);
      }
      case "completions": {
        const done = asks.get(message.ask);
        asks.delete(message.ask);
        return done?.(message.words);
      }
      case "edit": {
        const { ask, name, text } = message;
        const edit = runs.get(message.run)?.io?.edit?.(name, text) ?? Promise.resolve(null);
        edit
          .catch(() => null)
          .then((result) => send({ type: "edited", ask, text: result }))
          .catch(() => {});
      }
    }
  };
  port.addEventListener("message", ({ data }) => take(data));
  send({ type: "start", ...(seed !== undefined && { seed }) });

  const connect = (id: TerminalId): Remote => {
    const opened = Promise.withResolvers<void>();
    const remote: Remote = {
      prompt: "",
      opened: opened.resolve,
      terminal: {
        opened: opened.promise,
        get prompt() {
          return remote.prompt;
        },
        run: (line, io) =>
          new Promise((done) => {
            const run = ++numbers;
            runs.set(run, { io, done });
            send({ type: "run", terminal: id, run, line });
            const abort = (): void => send({ type: "abort", run });
            if (io?.signal?.aborted) abort();
            io?.signal?.addEventListener("abort", abort, { once: true });
          }),
        complete: (line) =>
          new Promise((done) => {
            const ask = ++numbers;
            asks.set(ask, done);
            send({ type: "complete", terminal: id, ask, line });
          }),
      },
    };
    return remote;
  };

  return {
    view,
    ready: ready.promise,
    get progress() {
      return progress;
    },
    onTraffic(listener) {
      watchers.add(listener);
      return () => watchers.delete(listener);
    },
    pause: (paused) => send({ type: "pause", paused }),
    advance: (seconds) => send({ type: "advance", seconds }),
    terminal(id) {
      let remote = remotes.get(id);
      if (!remote) {
        remotes.set(id, (remote = connect(id)));
        send({ type: "open", terminal: id });
      }
      return remote.terminal;
    },
  };
}

/** The real thing. A worker that cannot even load rejects `ready`. */
export function startCluster(): ClusterClient {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const client = createClient(worker);
  const broken = new Promise<never>((_, fail) => {
    worker.addEventListener("error", (e) => {
      const message = e.message || "it did not load";
      fail(new Error(`The cluster's worker failed: ${message}`));
    });
  });
  broken.catch(() => {}); // shown through `ready`
  const ready = Promise.race([client.ready, broken]);
  return Object.defineProperty(client, "ready", { value: ready });
}
