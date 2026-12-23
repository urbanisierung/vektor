/** The worker's side: the clock of the cluster, its change feed, and the terminals. */
import type { Terminal } from "@vektor/cluster";
import type { TerminalId } from "@vektor/incidents";
import type { MakeWorld, World } from "./make";
import type { FromWorker, Port, ToWorker } from "./protocol";

const FEED_MS = 250;
/** After a long pause of the browser the cluster does not catch up on more than this. */
const MAX_OWED = 5;

const text = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Returns the way to stop. */
export function serve(port: Port<FromWorker, ToWorker>, make: MakeWorld): () => void {
  const send = (message: FromWorker): void => port.postMessage(message);
  const terminals = new Map<TerminalId, Terminal>();
  const runs = new Map<number, AbortController>();
  const edits = new Map<number, (text: string | null) => void>();
  let world: World | undefined;
  let watch: (() => void) | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let sent = -1;
  let paused = false;
  let last = 0;
  let owed = 0;
  let asks = 0;

  const feed = (): void => {
    if (!world) return;
    const { cluster } = world;
    const { revision, now } = cluster;
    if (revision === sent) return;
    const { changed, gone } = cluster.changes(Math.max(sent, 0));
    sent = revision;
    send({ type: "changes", now, revision, changed, gone });
  };
  const tick = (): void => {
    const now = performance.now();
    if (!paused) owed = Math.min(owed + (now - last) / 1000, MAX_OWED);
    last = now;
    try {
      for (; owed >= 1; owed--) {
        world?.cluster.advance(1);
        watch?.();
      }
      feed();
    } catch (error) {
      // Goes on: one broken controller must not stop the clock for good.
      owed = 0;
      send({ type: "failed", message: text(error) });
    }
  };
  const terminal = (id: TerminalId): Terminal => {
    if (!world) throw new Error("the cluster has not started");
    let found = terminals.get(id);
    if (!found) terminals.set(id, (found = world.terminal(id)));
    return found;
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
    feed(); // what the command did shows at once
    send({
      type: "ended",
      run: number,
      terminal: id,
      code,
      prompt: terminals.get(id)?.prompt ?? "",
    });
  };

  const handle = async (message: ToWorker): Promise<void> => {
    switch (message.type) {
      case "start":
        if (world) return;
        world = make(message.seed, (loaded, total) => send({ type: "progress", loaded, total }));
        last = performance.now();
        watch = world.watch?.((traffic) => send({ type: "traffic", traffic }));
        feed();
        send({ type: "ready" });
        timer = setInterval(tick, FEED_MS);
        return;
      case "pause":
        paused = message.paused;
        return;
      case "advance":
        world?.cluster.advance(message.seconds);
        return feed();
      case "open":
        return send({
          type: "prompt",
          terminal: message.terminal,
          prompt: terminal(message.terminal).prompt,
        });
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
