/** `learn` is alone, too: the game opens in its lesson. */
export type Mode = "solo" | "online" | "learn";

/**
 * The games on this site. `scripts/game.mjs` reads this too. `dir` is the folder in apps/, `path`
 * leads to the game's `play/`, `page` to its page, `socket` is appended to the Deck 9 socket address.
 */
export const GAMES = {
  deck9: { name: "Deck 9", dir: "client", path: "", page: "deck9/", socket: "" },
  tag: { name: "Parkour Tag", dir: "tag", path: "tag/", page: "tag/", socket: "/tag" },
  heist: { name: "Drone Heist", dir: "heist", path: "heist/", page: "heist/", socket: "/heist" },
  longshadow: {
    name: "Longshadow",
    dir: "longshadow",
    path: "longshadow/",
    page: "longshadow/",
    socket: "",
    soloOnly: true,
  },
  crashloop: {
    name: "CrashLoopBackOff",
    dir: "crashloop",
    path: "crashloop/",
    page: "crashloop/",
    socket: "",
    soloOnly: true,
  },
  formula: {
    name: "Purple Sector",
    dir: "formula",
    path: "formula/",
    page: "formula/",
    socket: "",
    soloOnly: true,
  },
  hudson: {
    name: "Hudson",
    dir: "hudson",
    path: "hudson/",
    page: "hudson/",
    socket: "",
    soloOnly: true,
  },
  football: {
    name: "Floodlight",
    dir: "football",
    path: "football/",
    page: "football/",
    socket: "",
    soloOnly: true,
  },
  wayleave: {
    name: "Wayleave",
    dir: "wayleave",
    path: "wayleave/",
    page: "wayleave/",
    socket: "",
    soloOnly: true,
  },
  greenwave: {
    name: "Green Wave",
    dir: "greenwave",
    path: "greenwave/",
    page: "greenwave/",
    socket: "",
    soloOnly: true,
  },
  rugrailway: {
    name: "Rug Railway",
    dir: "rugrailway",
    path: "rugrailway/",
    page: "rugrailway/",
    socket: "",
    soloOnly: true,
  },
  happypath: {
    name: "Happy Path",
    dir: "happypath",
    path: "happypath/",
    page: "happypath/",
    socket: "",
    soloOnly: true,
  },
  keeplight: {
    name: "Keeplight",
    dir: "keeplight",
    path: "keeplight/",
    page: "keeplight/",
    socket: "",
    soloOnly: true,
  },
  kettlerun: {
    name: "Kettle Run",
    dir: "kettlerun",
    path: "kettlerun/",
    page: "kettlerun/",
    socket: "",
    soloOnly: true,
  },
  plumb: {
    name: "Plumb",
    dir: "plumb",
    path: "plumb/",
    page: "plumb/",
    socket: "",
    soloOnly: true,
  },
  secondhand: {
    name: "Second Hand",
    dir: "secondhand",
    path: "secondhand/",
    page: "secondhand/",
    socket: "",
    soloOnly: true,
  },
  tidewright: {
    name: "Tidewright",
    dir: "tidewright",
    path: "tidewright/",
    page: "tidewright/",
    socket: "",
    soloOnly: true,
  },
  knell: {
    name: "Knell",
    dir: "knell",
    path: "knell/",
    page: "knell/",
    socket: "",
    soloOnly: true,
  },
  fairshare: {
    name: "Fair Share",
    dir: "fairshare",
    path: "fairshare/",
    page: "fairshare/",
    socket: "",
    soloOnly: true,
  },
  tubthumpers: {
    name: "Tub Thumpers",
    dir: "tubthumpers",
    path: "tubthumpers/",
    page: "tubthumpers/",
    socket: "",
    soloOnly: true,
  },
  slowacre: {
    name: "Slowacre",
    dir: "slowacre",
    path: "slowacre/",
    page: "slowacre/",
    socket: "",
    soloOnly: true,
  },
  hueandcry: {
    name: "Hue and Cry",
    dir: "hueandcry",
    path: "hueandcry/",
    page: "hueandcry/",
    socket: "",
    soloOnly: true,
  },
  thaw: {
    name: "Thaw",
    dir: "thaw",
    path: "thaw/",
    page: "thaw/",
    socket: "",
    soloOnly: true,
  },
  nightcap: {
    name: "Nightcap",
    dir: "nightcap",
    path: "nightcap/",
    page: "nightcap/",
    socket: "",
    soloOnly: true,
  },
  lostproperty: {
    name: "Lost Property",
    dir: "lostproperty",
    path: "lostproperty/",
    page: "lostproperty/",
    socket: "",
    soloOnly: true,
  },
  shortcut: {
    name: "Shortcut",
    dir: "shortcut",
    path: "shortcut/",
    page: "shortcut/",
    socket: "",
    soloOnly: true,
  },
  gallery: {
    name: "After Hours",
    dir: "gallery",
    path: "gallery/",
    page: "gallery/",
    socket: "",
    soloOnly: true,
  },
};

export type Game = keyof typeof GAMES;

/** A single player game: no socket, and online play is not offered anywhere. */
export const soloOnly = (game: Game): boolean => "soloOnly" in GAMES[game];

/** `base` with one slash at its end. */
export const root = (base: string): string => base.replace(/\/?$/, "/");

export const pageUrl = (base: string, game: Game): string => root(base) + GAMES[game].page;

/** Why the game cannot run here, or null when it can. */
export type Blocker = "insecure" | "browser" | "adapter" | null;

export async function findBlocker(
  gpu: Pick<GPU, "requestAdapter"> | undefined,
  secure: boolean,
): Promise<Blocker> {
  if (!gpu) return secure ? "browser" : "insecure";
  // Same request as the engine: a browser can have the API and still offer no graphics card.
  const adapter = await gpu
    .requestAdapter({ powerPreference: "high-performance" })
    .catch(() => null);
  return adapter ? null : "adapter";
}

/**
 * The game's address. The page's own query goes along, so `?tier=low` or `?server=` work here too.
 * `server` is the Deck 9 WebSocket address of a game server on another host; "" means this host.
 */
export function gameUrl(
  base: string,
  mode: Mode,
  search = "",
  server = "",
  game: Game = "deck9",
): string {
  const entry = GAMES[game];
  const { path, socket } = entry;
  const params = new URLSearchParams(search);
  if (mode === "learn") params.set("learn", "");
  if (mode !== "online" || soloOnly(game)) params.set("offline", "");
  else {
    params.delete("offline");
    const host = params.get("server") || server;
    // An address that already names the game stays.
    if (host) params.set("server", host.endsWith("/ws") ? host + socket : host);
  }
  const query = params.toString();
  return `${root(base)}${path}play/index.html${query && `?${query}`}`;
}

/**
 * Whether online play can be offered. A server on another host sleeps while nobody plays, and a visit
 * must not wake it, so it is not asked. This host is: a static host replies to unknown paths too, so
 * the body counts.
 */
export async function serverAnswers(server = "", get: typeof fetch = fetch): Promise<boolean> {
  if (server) return true;
  const signal = AbortSignal.timeout(5000);
  try {
    const response = await get("/ws/info", { signal });
    return response.ok && "webTransport" in ((await response.json()) as object);
  } catch {
    return false;
  }
}
