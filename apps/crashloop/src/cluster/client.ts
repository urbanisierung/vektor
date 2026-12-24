/** The page's side: starts the worker, keeps the view, and hands out its terminals. */
import type { Terminal, TerminalIo } from "@vektor/cluster";
import type { TerminalId } from "@vektor/incidents";
import type { Traffic } from "../machines/traffic";
import type { Deed, Said, Save, StoryView } from "../story/view";
import type { FromWorker, Port, ToWorker } from "./protocol";
import { type ClusterView, createView } from "./view";

/** A machine in the building. */
export type Machine = Terminal & {
  readonly opened: Promise<void>;
  /** The machine started anew, with another cluster behind it. */
  onReboot(listener: () => void): void;
};

export interface StoryListener {
  view(view: StoryView): void;
  said(line: Said): void;
  typing(who: string, on: boolean): void;
}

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
  terminal(id: TerminalId): Machine;
  deed(deed: Deed): void;
  /** Everything that happens in the story from now on, and the present state when there is one. */
  onStory(listener: StoryListener): void;
}

export interface StartOptions {
  seed?: number;
  save?: Save;
  example?: boolean;
  later?: boolean;
}

interface Remote {
  terminal: Machine;
  prompt: string;
  motd: string;
  history: readonly string[];
  opened(): void;
  reboots: (() => void)[];
  /** The worker answers with its prompt, after which the listeners hear of it. */
  rebooting: boolean;
}

export function createClient(
  port: Port<ToWorker, FromWorker>,
  options: StartOptions = {},
): ClusterClient {
  const send = (message: ToWorker): void => port.postMessage(message);
  const view = createView();
  const remotes = new Map<TerminalId, Remote>();
  const runs = new Map<number, { io: TerminalIo | undefined; done(code: number): void }>();
  const asks = new Map<number, (words: string[]) => void>();
  const ready = Promise.withResolvers<void>();
  const watchers = new Set<(traffic: Traffic) => void>();
  const listeners: StoryListener[] = [];
  let story: StoryView | undefined;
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
        if (!remote) return;
        ({ prompt: remote.prompt, motd: remote.motd, history: remote.history } = message);
        remote.opened();
        if (remote.rebooting) for (const tell of remote.reboots) tell();
        remote.rebooting = false;
        return;
      }
      case "rebooted":
        for (const [id, remote] of remotes) {
          remote.rebooting = true;
          send({ type: "open", terminal: id });
        }
        return;
      case "story":
        story = message.view;
        for (const listener of listeners) listener.view(story);
        return;
      case "said":
        for (const listener of listeners) listener.said(message.line);
        return;
      case "typing":
        for (const listener of listeners) listener.typing(message.who, message.on);
        return;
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
  send({ type: "start", ...options });

  const connect = (id: TerminalId): Remote => {
    const opened = Promise.withResolvers<void>();
    const remote: Remote = {
      prompt: "",
      motd: "",
      history: [],
      reboots: [],
      rebooting: false,
      opened: opened.resolve,
      terminal: {
        onReboot: (listener) => void remote.reboots.push(listener),
        get motd() {
          return remote.motd;
        },
        history: () => remote.history,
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
    deed: (deed) => send({ type: "deed", deed }),
    onStory(listener) {
      listeners.push(listener);
      // Not at once: whoever listens is still being made.
      if (story) queueMicrotask(() => listener.view(story!));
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
export function startCluster(options: StartOptions = {}): ClusterClient {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const client = createClient(worker, options);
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
