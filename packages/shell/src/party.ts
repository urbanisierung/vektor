/**
 * Private rooms, the browser's side of crates/server/src/party.rs: who is in the room, the link to
 * it, and the host's commands. The packets of a room never reach the sim.
 */
import type { Transport } from "@vektor/engine";

/** The same letters as on the server: none that look alike. */
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LENGTH = 6;
const COMMAND = 0x40;
const STATE = 0x90;
/** "Full" or "other version", in every game's codec. */
const REJECT = 0x84;
const Command = { start: 1, stop: 2, mode: 3, remove: 4, leave: 5, mic: 6 } as const;

export interface PartyMember {
  place: number;
  here: boolean;
  name: string;
  /** The number of this member's voice, another one for each connection. Missing without a microphone. */
  voice?: number;
  /** 1 open, 2 muted. */
  mic?: number;
}

/** What the server says about the room. */
export interface PartyState {
  code: string;
  /** The own place, which is also the seat in the match. */
  you: number;
  host: number;
  round: number;
  playing: boolean;
  mode: number;
  /** Players a match needs. */
  least: number;
  seats: number;
  /** People in this room can talk. */
  voice?: boolean;
  members: PartyMember[];
}

/** What `createParty` needs of the sim. */
interface PartySim {
  receive(packet: Uint8Array): void;
  disconnect(): void;
}

export interface Party {
  /** The room we are in or on the way to, null for none. */
  readonly code: string | null;
  /** Null until the server has answered. */
  readonly state: PartyState | null;
  /** The host has thrown us out. */
  readonly removed: boolean;
  readonly isHost: boolean;
  /** For the others: this page with nothing but the room in its query. */
  readonly link: string;
  /** Opens a room of our own. */
  create(): void;
  /** False for what cannot be a code. */
  join(code: string): boolean;
  leave(): void;
  start(): void;
  /** Back to the room, for everybody. */
  stop(): void;
  chooseMode(mode: number): void;
  remove(place: number): void;
  /** Says what the own microphone does: 0 off, 1 open, 2 muted. */
  mic(value: number): void;
  /** Called at each change, the connection's included. Returns how to stop that. */
  onChange(listener: () => void): () => void;

  // For the loop that owns the connection.
  /** The game's socket with the room in its query. */
  address(socket: string): string;
  /** Takes each packet from the server and gives the sim what is the sim's. */
  receive(packet: Uint8Array): void;
  opened(net: Pick<Transport, "send">): void;
  /** The connection is gone, for now or for good. */
  closed(): void;
}

/** The game server that the build has written into the page (packages/hosting/scripts/page.mjs), "" for none. */
const knownServer = (): string =>
  typeof document === "undefined"
    ? ""
    : (document.querySelector<HTMLMetaElement>('meta[name="game-server"]')?.content ?? "");

/** Where to connect: the page's query first, then what the build knows, then this host. */
export function socketAddress(params: URLSearchParams, socket: string): string {
  const known = knownServer();
  return params.get("server") || (known ? known + socket.replace(/^\/ws/, "") : socket);
}

/** What was typed or pasted, a whole link included, as a code; null if it cannot be one. */
export function codeFrom(text: string): string | null {
  const inLink = /[?&]room=([^&#\s]*)/.exec(text)?.[1];
  const code = (inLink ?? text).toUpperCase().replaceAll(/[\s-]/g, "");
  return code.length === LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

function newCode(): string {
  let code = "";
  // 256 is no multiple of 31: take only bytes that leave every letter the same chance.
  const even = 256 - (256 % LETTERS.length);
  while (code.length < LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16)))
      if (byte < even && code.length < LENGTH) code += LETTERS[byte % LETTERS.length];
  }
  return code;
}

const KEY = "vektor.player";
let ownKey = "";
/** Who we are to the server. Kept for this tab, so that loading the page again keeps the seat. */
function playerKey(): string {
  if (ownKey) return ownKey;
  try {
    ownKey = sessionStorage.getItem(KEY) ?? "";
  } catch {
    // No storage: the key lives as long as the page.
  }
  if (!/^[0-9a-f]{32}$/.test(ownKey)) {
    ownKey = [...crypto.getRandomValues(new Uint8Array(16))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    try {
      sessionStorage.setItem(KEY, ownKey);
    } catch {
      // As above.
    }
  }
  return ownKey;
}

/** `page`: where the player is and how to change it, for tests. */
export function createParty(
  sim: PartySim,
  page: { href: string; show(href: string): void } = {
    get href() {
      return location.href;
    },
    show: (href) => history.replaceState(history.state, "", href),
  },
): Party {
  let code: string | null = null;
  let state: PartyState | null = null;
  let removed = false;
  let net: Pick<Transport, "send"> | undefined;
  /** The match that the sim is in; 0 for none. */
  let round = 0;
  const listeners = new Set<() => void>();
  const decoder = new TextDecoder();
  const changed = (): void => {
    for (const listener of listeners) listener();
  };
  const command = (what: number, value = 0): void =>
    net?.send(new Uint8Array([COMMAND, what, value]));
  /** Puts the room into the page's address: loading the page again leads back. */
  const showCode = (): void => {
    const url = new URL(page.href);
    if (code) url.searchParams.set("room", code);
    else url.searchParams.delete("room");
    page.show(url.href);
  };
  const enter = (next: string | null): void => {
    code = next;
    state = null;
    round = 0;
    showCode();
    changed();
  };
  /** The sim is in this match, or in none. Another match starts from nothing. */
  const play = (next: number): void => {
    if (round === next) return;
    if (round) sim.disconnect();
    round = next;
  };

  const party: Party = {
    get code() {
      return code;
    },
    get state() {
      return state;
    },
    get removed() {
      return removed;
    },
    get isHost() {
      return state !== null && state.you === state.host;
    },
    get link() {
      const url = new URL(page.href);
      const given = url.searchParams.get("server");
      const server = given?.startsWith(knownServer() || " ") ? null : given;
      url.search = "";
      url.hash = "";
      url.pathname = url.pathname.replace(/index\.html$/, "");
      if (server) url.searchParams.set("server", server);
      if (code) url.searchParams.set("room", code);
      return url.href;
    },
    create() {
      removed = false;
      enter(newCode());
    },
    join(text) {
      const found = codeFrom(text);
      if (!found) return false;
      removed = false;
      if (found !== code) {
        command(Command.leave);
        enter(found);
      }
      return true;
    },
    leave() {
      if (!code) return;
      command(Command.leave);
      play(0);
      enter(null);
    },
    start: () => command(Command.start),
    stop: () => command(Command.stop),
    chooseMode: (mode) => command(Command.mode, mode),
    remove: (place) => command(Command.remove, place),
    mic: (value) => command(Command.mic, value),
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    address(socket) {
      if (!code) return socket;
      return `${socket}${socket.includes("?") ? "&" : "?"}room=${code}&key=${playerKey()}`;
    },
    receive(packet) {
      if (packet[0] !== STATE) {
        // What is left over from a match that is over must not start it again.
        if (!code || round || packet[0] === REJECT) sim.receive(packet);
        return;
      }
      if (!code) return;
      const text = decoder.decode(packet.subarray(1));
      const news = JSON.parse(text) as PartyState | { gone: string };
      if ("gone" in news) {
        removed = true;
        play(0);
        enter(null);
        return;
      }
      if (news.code !== code) return;
      const same = JSON.stringify(news) === JSON.stringify(state);
      state = news;
      play(news.playing ? news.round : 0);
      if (!same) changed();
    },
    opened(link) {
      net = link;
    },
    closed() {
      net = undefined;
      round = 0;
      state = null;
      if (code) changed();
    },
  };
  const invited = new URL(page.href).searchParams.get("room");
  if (invited) code = codeFrom(invited);
  return party;
}
