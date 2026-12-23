import type { ConnectOptions, Transport } from "@vektor/engine";
import { Match, Rejected, type Sim } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { ui } from "./game/ui";
import { createOnline } from "./online";

function setup(name = "") {
  ui.name = name;
  ui.playing = true;
  const log: string[] = [];
  const packet = new Uint8Array([7]);
  let queued = 0;
  const sim = {
    match: new Uint32Array(12),
    rejected: Rejected.none as number,
    setName: (n: string) => log.push(`name ${n}`),
    transmit: () => (queued-- > 0 ? packet : null),
    receive: (p: Uint8Array) => log.push(`receive ${p[0]}`),
    disconnect: () => log.push("disconnect"),
  };
  let state: Transport["state"] = "connecting";
  let options: ConnectOptions = {};
  let deliver!: (p: Uint8Array) => void;
  let url = "";
  const online = createOnline(sim as unknown as Sim, "/ws", (to, onPacket, opts = {}) => {
    url = to;
    deliver = onPacket;
    options = opts;
    return {
      get state() {
        return state;
      },
      kind: null,
      send: (p) => log.push(`send ${p[0]}`),
      close() {
        const wasOpen = state === "open";
        state = "closed";
        log.push("close");
        if (wasOpen) options.onClose?.();
      },
    };
  });
  online.pump(); // connects
  log.length = 0;
  return {
    sim,
    log,
    online,
    url: () => url,
    deliver: () => deliver(packet),
    queue: (n: number) => (queued = n),
    up() {
      state = "open";
    },
    down() {
      state = "connecting";
      options.onClose?.();
      sim.match[Match.online] = 0;
    },
    pump() {
      online.pump();
      return online.notice;
    },
  };
}

const sent = (log: string[]) => log.filter((l) => l.startsWith("send")).length;

test("packets leave only while the connection is open, and arrive in the sim", () => {
  const h = setup();
  expect(h.url()).toBe("/ws?mode=infected");
  h.queue(2);
  h.pump();
  expect(sent(h.log)).toBe(0);
  h.up();
  h.pump();
  expect(sent(h.log)).toBe(2);
  h.deliver();
  expect(h.log).toContain("receive 7");
});

test("a closed connection disconnects the sim", () => {
  const h = setup();
  h.up();
  h.down();
  expect(h.log).toContain("disconnect");
});

test("never connected: no notice", () => {
  const h = setup();
  expect(h.pump()).toBe("");
  expect(h.pump()).toBe("");
});

test("a lost connection is named until online again", () => {
  const h = setup();
  h.up();
  expect(h.pump()).toBe("");
  h.sim.match[Match.online] = 1;
  expect(h.pump()).toBe("");
  h.down();
  expect(h.pump()).toBe("Connection lost. Reconnecting.");
  h.up();
  expect(h.pump()).toBe("Connection lost. Reconnecting.");
  h.sim.match[Match.online] = 1;
  expect(h.pump()).toBe("");
});

test("a full server: a notice, and it keeps trying", () => {
  const h = setup();
  h.up();
  h.sim.rejected = Rejected.full;
  h.down();
  expect(h.pump()).toBe("Server full. Driving offline until a place is free.");
  expect(h.log).not.toContain("close");
  h.up();
  h.sim.rejected = Rejected.none;
  h.sim.match[Match.online] = 1;
  expect(h.pump()).toBe("");
});

test("another version: the transport closes and a reload is asked for", () => {
  const h = setup();
  h.up();
  h.queue(1);
  h.sim.rejected = Rejected.version;
  expect(h.pump()).toBe("New version available. Reload the page.");
  expect(h.pump()).toBe("New version available. Reload the page.");
  expect(h.log.filter((l) => l === "close")).toHaveLength(1);
  expect(h.log).toContain("disconnect");
  expect(sent(h.log)).toBe(0);
});

test("the name is set before the first packet, then only when it changes", () => {
  const h = setup("Ada");
  h.up();
  h.queue(1);
  h.pump();
  h.pump();
  expect(h.log).toEqual(["send 7"]);
  ui.name = "Zoë";
  h.pump();
  h.pump();
  expect(h.log).toEqual(["send 7", "name Zoë"]);
});

test("joining only while a connection is open and no server has answered", () => {
  const t = setup();
  expect(t.online.joining).toBe(false);
  t.up();
  expect(t.online.joining).toBe(true);
  t.sim.match[Match.online] = 1;
  expect(t.online.joining).toBe(false);
  t.sim.match[Match.online] = 0;
  t.sim.rejected = Rejected.full;
  expect(t.online.joining).toBe(false);
});

test("the title screen is not in a match: it connects on Play and leaves on quit", () => {
  ui.playing = false;
  let connections = 0;
  const log: string[] = [];
  const sim = { match: new Uint32Array(12), rejected: 0, setName() {}, transmit: () => null };
  const online = createOnline(sim as unknown as Sim, "/ws", () => {
    connections++;
    return { state: "open", kind: null, send() {}, close: () => log.push("close") };
  });
  online.pump();
  expect(connections).toBe(0);
  expect(online.joining).toBe(false);
  ui.playing = true;
  online.pump();
  online.pump();
  expect(connections).toBe(1);
  sim.match[Match.online] = 1;
  online.pump();
  ui.playing = false;
  sim.match[Match.online] = 0;
  online.pump();
  online.pump();
  expect(log).toEqual(["close"]);
  expect(online.notice).toBe("");
  ui.playing = true;
  online.pump();
  expect(connections).toBe(2);
});

test("another mode means other rooms: it reconnects without calling that a loss", () => {
  const h = setup();
  h.up();
  h.sim.match[Match.online] = 1;
  h.pump();
  ui.mode = 1;
  // The view still shows the old match in this frame.
  expect(h.pump()).toBe("");
  h.sim.match[Match.online] = 0;
  expect(h.pump()).toBe("");
  expect(h.log).toEqual(["close", "disconnect"]);
  expect(h.url()).toBe("/ws?mode=king");
  ui.mode = 0;
});
