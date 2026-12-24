/** The worker's side: the clock of the cluster, its change feed, and the terminals. */
import type { Terminal } from "@vektor/cluster";
import type { Recorded, TerminalId } from "@vektor/incidents";
import type { MakeWorld, World } from "./make";
import { type Content, loadContent } from "../story/content";
import { Story, type StoryWorld } from "../story/story";
import type { FromWorker, Port, ToWorker } from "./protocol";

const FEED_MS = 250;
/** After a long pause of the browser the cluster does not catch up on more than this. */
const MAX_OWED = 5;

const text = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Returns the way to stop. */
export function serve(
  port: Port<FromWorker, ToWorker>,
  make: MakeWorld,
  load: (example: boolean) => Content = loadContent,
  recorded?: Recorded,
): () => void {
  const send = (message: FromWorker): void => port.postMessage(message);
  const terminals = new Map<TerminalId, Terminal>();
  const runs = new Map<number, AbortController>();
  const edits = new Map<number, (text: string | null) => void>();
  let world: World | undefined;
  let story: Story | undefined;
  let stale = false;
  let watch: (() => void) | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let sent = -1;
  let paused = false;
  let last = 0;
  let owed = 0;
  let asks = 0;

  /** The story, when something in it has changed. */
  const tell = (): void => {
    if (!story || !stale) return;
    stale = false;
    send({ type: "story", view: story.view });
  };
  const feed = (): void => {
    if (!world) return;
    const { cluster } = world;
    const { revision, now } = cluster;
    if (revision === sent) return;
    const fresh = sent < 0;
    const { changed, gone } = cluster.changes(Math.max(sent, 0));
    sent = revision;
    send({ type: "changes", now, revision, changed, gone, ...(fresh && { fresh }) });
  };
  /** Puts another cluster into the building. */
  const adopt = (next: World): void => {
    for (const abort of runs.values()) abort.abort();
    terminals.clear();
    world = next;
    for (const [id, terminal] of made.get(next) ?? []) terminals.set(id, terminal);
    made.delete(next);
    watch = world.watch?.((traffic) => send({ type: "traffic", traffic }));
    const first = sent < 0;
    sent = -1;
    feed();
    if (!first) send({ type: "rebooted" });
  };
  const tick = (): void => {
    const now = performance.now();
    if (!paused) owed = Math.min(owed + (now - last) / 1000, MAX_OWED);
    last = now;
    try {
      for (; owed >= 1; owed--) {
        world?.cluster.advance(1);
        story?.tick();
        watch?.();
      }
      feed();
      tell();
    } catch (error) {
      // Goes on: one broken controller must not stop the clock for good.
      owed = 0;
      send({ type: "failed", message: text(error) });
    }
  };
  /** Machines that were used before their cluster came into the building: earlier problems were solved at them. */
  const made = new WeakMap<World, Map<TerminalId, Terminal>>();
  const stand = (next: World): StoryWorld => {
    const own = new Map<TerminalId, Terminal>();
    made.set(next, own);
    const { cluster, user } = next;
    return {
      cluster,
      admin: next.admin(),
      stage: {
        cluster,
        user,
        terminal(at) {
          if (at === "admin") return next.admin();
          let found = own.get(at);
          if (!found) own.set(at, (found = next.terminal(at)));
          return found;
        },
      },
    };
  };
  const terminal = (id: TerminalId): Terminal => {
    if (!world) throw new Error("the cluster has not started");
    let found = terminals.get(id);
    if (!found) terminals.set(id, (found = world.terminal(id)));
    return found;
  };

  const open = (id: TerminalId): void => {
    const { prompt, motd = "", history } = terminal(id);
    send({ type: "prompt", terminal: id, prompt, motd, history: [...(history?.() ?? [])] });
  };
  const run = async (id: TerminalId, number: number, line: string): Promise<void> => {
    const abort = new AbortController();
    const { signal } = abort;
    runs.set(number, abort);
    let code = 1;
    try {
      code = await terminal(id).run(line, {
        signal,
        write: (fd, t) => send({ type: "output", run: number, fd, text: t }),
        edit: (name, t) =>
          new Promise((done) => {
            const ask = ++asks;
            const finish = (result: string | null): void => {
              edits.delete(ask);
              done(result);
            };
            edits.set(ask, finish);
            signal.addEventListener("abort", () => finish(null), { once: true });
            send({ type: "edit", run: number, ask, name, text: t });
          }),
      });
    } catch (error) {
      send({ type: "output", run: number, fd: 2, text: `${text(error)}\n` });
    }
    runs.delete(number);
    story?.typed(line);
    feed(); // what the command did shows at once
    send({
      type: "ended",
      run: number,
      terminal: id,
      code,
      prompt: terminals.get(id)?.prompt ?? "",
    });
  };

  const begin = ({ seed, save, example = false }: Extract<ToWorker, { type: "start" }>): void => {
    let loaded = false;
    const create = make(seed, (now, total) => {
      loaded = now === total;
      send({ type: "progress", loaded: now, total });
    });
    const worlds = new WeakMap<StoryWorld, World>();
    let user = "";
    story = new Story({
      content: load(example),
      save,
      recorded,
      create(apps, start) {
        const next = create(apps, start);
        ({ user } = next);
        const stood = stand(next);
        worlds.set(stood, next);
        return stood;
      },
      adopt: (stood) => adopt(worlds.get(stood)!),
      get user() {
        return user;
      },
      loaded: () => loaded,
      said: (line) => send({ type: "said", line }),
      typing: (who, on) => send({ type: "typing", who, on }),
      failed: (reason) => send({ type: "failed", message: reason }),
      changed() {
        stale = true;
      },
    });
    last = performance.now();
  };
  const handle = async (message: ToWorker): Promise<void> => {
    switch (message.type) {
      case "start":
        if (story) return;
        begin(message);
        send({ type: "ready" });
        tell();
        if (!message.later) world?.warm?.();
        timer = setInterval(tick, FEED_MS);
        return;
      case "pause":
        paused = message.paused;
        if (!paused) world?.warm?.();
        return;
      case "advance":
        for (let i = 0; i < message.seconds; i++) {
          world?.cluster.advance(1);
          story?.tick();
        }
        feed();
        return tell();
      case "deed": {
        const doing = story?.do(message.deed);
        tell();
        await doing;
        feed();
        return tell();
      }
      case "open":
        return open(message.terminal);
      case "run":
        return run(message.terminal, message.run, message.line);
      case "abort":
        return runs.get(message.run)?.abort();
      case "complete": {
        // An answer in any case: somebody waits for it.
        const words = await terminal(message.terminal)
          .complete(message.line)
          .catch(() => []);
        return send({ type: "completions", ask: message.ask, words });
      }
      case "edited":
        return edits.get(message.ask)?.(message.text);
    }
  };
  port.addEventListener("message", ({ data }) => {
    handle(data).catch((error: unknown) => send({ type: "failed", message: text(error) }));
  });
  return () => clearInterval(timer);
}
