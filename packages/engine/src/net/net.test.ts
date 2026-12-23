import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { connect, type ConnectOptions } from "./index";

class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  binaryType = "blob";
  sent: Uint8Array[] = [];
  closeCalls = 0;
  private listeners = new Map<string, ((e: unknown) => void)[]>();
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  emit(type: string, event: unknown = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
  open(): void {
    this.readyState = 1;
    this.emit("open");
  }
  receive(...bytes: number[]): void {
    this.emit("message", { data: new Uint8Array(bytes).buffer });
  }
  drop(): void {
    this.readyState = 3;
    this.emit("close");
  }
  send(data: Uint8Array): void {
    this.sent.push(data.slice());
  }
  close(): void {
    this.closeCalls++;
    this.readyState = 3;
  }
}

class FakeWebTransport {
  static all: FakeWebTransport[] = [];
  closeCalls = 0;
  sent: Uint8Array[] = [];
  stuck = false;
  ready: Promise<void>;
  closed: Promise<void>;
  datagrams: unknown;
  accept!: () => void;
  refuse!: () => void;
  die!: () => void;
  private incoming!: ReadableStreamDefaultController<Uint8Array>;
  constructor(
    readonly url: string,
    readonly options: WebTransportOptions,
  ) {
    FakeWebTransport.all.push(this);
    this.ready = new Promise((resolve, reject) => {
      this.accept = resolve;
      this.refuse = () => reject(new Error("refused"));
    });
    this.closed = new Promise((_, reject) => {
      this.die = () => reject(new Error("lost"));
    });
    const readable = new ReadableStream<Uint8Array>({
      start: (c) => {
        this.incoming = c;
      },
    });
    const writer = {
      write: (data: Uint8Array) => {
        this.sent.push(data);
        return this.stuck ? new Promise<void>(() => {}) : Promise.resolve();
      },
    };
    this.datagrams = { readable, writable: { getWriter: () => writer } };
  }
  receive(...bytes: number[]): void {
    this.incoming.enqueue(new Uint8Array(bytes));
  }
  close(): void {
    this.closeCalls++;
  }
}

const sockets = () => FakeSocket.all;
const sessions = () => FakeWebTransport.all;
const refuseFetch = () => Promise.reject(new Error("offline"));
const ignore: (v: unknown) => void = () => {};
class BlockedSocket {
  readonly url: string = "";
  constructor() {
    throw new Error("blocked");
  }
}
const socket = () => sockets().at(-1) as FakeSocket;
const session = () => sessions().at(-1) as FakeWebTransport;
const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

const offer = { webTransport: { port: 4433, hash: "AQID" } };
let info: (url: string, init: RequestInit) => Promise<unknown>;
const offering = (body: unknown) => () =>
  Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

let packets: number[][];
let log: string[];
const start = (url = "ws://host:8080/ws", options: ConnectOptions = {}) =>
  connect(url, (p) => packets.push([...p]), {
    onOpen: () => log.push("open"),
    onClose: () => log.push("close"),
    ...options,
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  FakeSocket.all = [];
  FakeWebTransport.all = [];
  packets = [];
  log = [];
  info = offering(offer);
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.stubGlobal("WebTransport", FakeWebTransport);
  vi.stubGlobal("location", { href: "https://game.test/play" });
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => info(url, init));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("websocket", () => {
  const plain = { webTransport: false };

  test("connects, moves bytes and copies on send", async () => {
    const t = start(undefined, plain);
    expect([t.state, t.kind]).toEqual(["connecting", null]);
    const bytes = new Uint8Array([1, 2]);
    t.send(bytes);
    socket().open();
    expect([t.state, t.kind]).toEqual(["open", "websocket"]);
    t.send(bytes);
    bytes[0] = 9;
    socket().receive(3, 4);
    expect(socket().sent).toEqual([new Uint8Array([1, 2])]);
    expect(packets).toEqual([[3, 4]]);
    expect(socket().binaryType).toBe("arraybuffer");
  });

  test("resolves a path against the location", () => {
    start("/ws", plain);
    expect(socket().url).toBe("wss://game.test/ws");
  });

  test("never throws, even for a bad url or constructor", async () => {
    vi.stubGlobal("WebSocket", BlockedSocket);
    const t = start("http://[", plain);
    await wait(20_000);
    expect(t.state).toBe("connecting");
    t.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  test("reconnects with doubling backoff, reset by a connection that lasts", async () => {
    start(undefined, plain);
    for (const delay of [500, 1000, 2000, 4000, 8000, 8000]) {
      const n = sockets().length;
      socket().drop();
      await wait(delay - 1);
      expect(sockets()).toHaveLength(n);
      await wait(1);
      expect(sockets()).toHaveLength(n + 1);
    }
    // A server that answers and hangs up (it is full) is not asked more often.
    socket().open();
    socket().receive(1);
    socket().drop();
    await wait(7999);
    expect(sockets()).toHaveLength(7);
    await wait(1);
    expect(sockets()).toHaveLength(8);
    socket().open();
    await wait(2000);
    socket().receive(1);
    socket().drop();
    await wait(500);
    expect(sockets()).toHaveLength(9);
    expect(log).toEqual(["open", "close", "open", "close"]);
  });

  test.each([
    [0, 400],
    [1, 600],
  ])("jitters the backoff (random %d)", async (random, delay) => {
    vi.mocked(Math.random).mockReturnValue(random);
    start(undefined, plain);
    socket().drop();
    await wait(delay - 1);
    expect(sockets()).toHaveLength(1);
    await wait(1);
    expect(sockets()).toHaveLength(2);
  });

  test("replaces a silent connection and ignores its late events", async () => {
    start(undefined, plain);
    const first = socket();
    first.open();
    await wait(4000);
    first.receive(1);
    await wait(4999);
    expect(first.closeCalls).toBe(0);
    await wait(1);
    expect(first.closeCalls).toBe(1);
    first.drop();
    first.receive(2);
    await wait(500);
    expect(sockets()).toHaveLength(2);
    expect(packets).toEqual([[1]]);
    expect(log).toEqual(["open", "close"]);
  });

  test("gives up on a connect that hangs", async () => {
    start(undefined, plain);
    await wait(10_500);
    expect(sockets()).toHaveLength(2);
    expect(log).toEqual([]);
  });

  test.each(["connecting", "open", "waiting"])("close while %s is final", async (phase) => {
    const t = start(undefined, plain);
    const s = socket();
    if (phase === "open") s.open();
    if (phase === "waiting") s.drop();
    t.close();
    t.close();
    expect(vi.getTimerCount()).toBe(0);
    s.open();
    s.receive(1);
    s.drop();
    await wait(60_000);
    expect([t.state, t.kind]).toEqual(["closed", null]);
    expect(sockets()).toHaveLength(1);
    expect(packets).toEqual([]);
    expect(log).toEqual(phase === "open" ? ["open", "close"] : []);
  });

  test.each(["onOpen", "onClose", "onPacket"])(
    "close from %s leaves nothing behind",
    async (at) => {
      const t: ReturnType<typeof connect> = connect(
        "ws://host/ws",
        () => at === "onPacket" && t.close(),
        {
          webTransport: false,
          onOpen: () => at === "onOpen" && t.close(),
          onClose: () => at === "onClose" && t.close(),
        },
      );
      socket().open();
      socket().receive(1);
      socket().drop();
      expect(t.state).toBe("closed");
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});

describe("webtransport", () => {
  test("is preferred when offered", async () => {
    let asked = "";
    info = (url) => {
      asked = url;
      return offering(offer)();
    };
    const t = start();
    await wait();
    expect(asked).toBe("http://host:8080/ws/info");
    expect(session().url).toBe("https://host:4433/ws");
    expect(session().options).toEqual({
      requireUnreliable: true,
      congestionControl: "low-latency",
      serverCertificateHashes: [{ algorithm: "sha-256", value: new Uint8Array([1, 2, 3]) }],
    });
    session().accept();
    await wait();
    expect([t.state, t.kind]).toEqual(["open", "webtransport"]);
    const bytes = new Uint8Array([5]);
    session().stuck = true;
    // Several packets of one turn all go out; a real backlog does not grow.
    for (let i = 0; i < 20; i++) t.send(bytes);
    bytes[0] = 6;
    session().receive(7);
    await wait();
    expect(session().sent).toEqual(Array.from({ length: 8 }, () => new Uint8Array([5])));
    expect(packets).toEqual([[7]]);
    expect(sockets()).toHaveLength(0);
  });

  test("keeps the path of another game's socket", async () => {
    let asked = "";
    info = (url) => {
      asked = url;
      return offering(offer)();
    };
    start("ws://host:8080/ws/tag");
    await wait();
    expect(asked).toBe("http://host:8080/ws/tag/info");
    expect(session().url).toBe("https://host:4433/ws/tag");
  });

  test("uses public certificates without a hash", async () => {
    info = offering({ webTransport: { port: 443, hash: null } });
    start("/ws");
    await wait();
    expect(session().options.serverCertificateHashes).toBeUndefined();
  });

  test.each([
    ["network error", refuseFetch],
    ["status", () => Promise.resolve({ ok: false, json: () => Promise.resolve(offer) })],
    ["bad json", () => Promise.resolve({ ok: true, json: refuseFetch })],
    ["not offered", offering({ webTransport: null })],
    ["junk", offering({ webTransport: { port: "1" } })],
    ["null", offering(null)],
  ])("uses a websocket on info %s", async (_, response) => {
    info = response;
    start();
    await wait();
    expect(sockets()).toHaveLength(1);
    expect(sessions()).toHaveLength(0);
  });

  test("limits info to 2 s and aborts it", async () => {
    let signal: AbortSignal | null | undefined;
    let answer = ignore;
    info = (_, init) => {
      signal = init.signal;
      return new Promise((resolve) => (answer = resolve));
    };
    start();
    await wait(1999);
    expect(sockets()).toHaveLength(0);
    await wait(1);
    expect(sockets()).toHaveLength(1);
    expect(signal?.aborted).toBe(true);
    answer(await offering(offer)());
    await wait();
    expect(sessions()).toHaveLength(0);
  });

  test("uses a websocket in a browser without it", () => {
    vi.stubGlobal("WebTransport", undefined);
    start();
    expect(sockets()).toHaveLength(1);
  });

  test.each([
    ["refused", () => session().refuse()],
    ["closed early", () => session().die()],
    ["too slow", () => vi.advanceTimersByTime(2000)],
  ])("falls back for good when %s", async (_, failure) => {
    start();
    await wait();
    failure();
    await wait();
    expect(session().closeCalls).toBe(1);
    expect(sockets()).toHaveLength(1);
    socket().drop();
    await wait(500);
    expect(sockets()).toHaveLength(2);
    expect(sessions()).toHaveLength(1);
    expect(log).toEqual([]);
  });

  test("falls back when the constructor throws", async () => {
    info = offering({ webTransport: { port: 1, hash: "not base64 !" } });
    start();
    await wait();
    expect(sockets()).toHaveLength(1);
  });

  test.each([
    ["dies", () => session().die()],
    ["stays silent", () => vi.advanceTimersByTime(5000)],
  ])("falls back when an open session %s with nothing received", async (_, failure) => {
    const t = start();
    await wait();
    session().accept();
    await wait();
    t.send(new Uint8Array([1]));
    failure();
    await wait(600);
    expect(sockets()).toHaveLength(1);
    expect(sessions()).toHaveLength(1);
    expect(log).toEqual(["open", "close"]);
  });

  test("is kept when a hidden tab sent nothing", async () => {
    start();
    await wait();
    session().accept();
    await wait(5600);
    expect(sessions()).toHaveLength(2);
    expect(sockets()).toHaveLength(0);
  });

  test("is retried after a session that worked", async () => {
    start();
    await wait();
    session().accept();
    await wait();
    session().receive(1);
    await wait();
    session().die();
    await wait(500);
    expect(sessions()).toHaveLength(2);
    expect(sockets()).toHaveLength(0);
  });

  test.each(["info", "connecting", "open"])("close during %s is final", async (phase) => {
    const t = start();
    if (phase !== "info") await wait();
    if (phase === "open") {
      session().accept();
      await wait();
    }
    t.close();
    expect(vi.getTimerCount()).toBe(0);
    for (const s of sessions()) {
      s.accept();
      if (phase === "open") s.receive(1);
      s.die();
    }
    await wait(60_000);
    expect(t.state).toBe("closed");
    expect(sessions()).toHaveLength(phase === "info" ? 0 : 1);
    expect(sockets()).toHaveLength(0);
    expect(packets).toEqual([]);
    expect(log).toEqual(phase === "open" ? ["open", "close"] : []);
  });
});
