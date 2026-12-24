/** Which match the page shows. A stadium is built once per page: another fixture loads the page again, `openFixture`. */
import { Grass, type Side } from "@vektor/football-wasm";
import { kitsFor } from "./clubs/kits";
import { type Club, clubOf, type Kit } from "./clubs/list";

export type Sky = "clear" | "clouds" | "rain" | "snow" | "fog";
export interface Fixture {
  home: Club;
  away: Club;
  /** The away team changes its shirt when both look alike. */
  kits: readonly [Kit, Kit];
  /** Home and away keeper, unlike both shirts. */
  keepers: readonly [Kit, Kit];
  /** Local hour, 12..23; floodlights burn from dusk on. */
  hour: number;
  sky: Sky;
  /** Minutes a half in real time, 1..45. */
  minutes: number;
  /** 0 easy, 1 normal, 2 hard. */
  skill: number;
  pads: readonly [Side, Side];
  /** `Ends`, `Drill` and `Help` of football-wasm. */
  ends: number;
  drill: number;
  help: number;
}

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
/** 0 the same .. about 1.7 black and white. */
export const apart = (a: string, b: string): number => {
  const q = rgb(b);
  return Math.hypot(...rgb(a).map((v, i) => v - q[i]!));
};

/** What the sky has done to the pitch: a wet ball skids, a snowy one stops. */
export const grassOf = (sky: Sky): number =>
  sky === "rain" ? Grass.wet : sky === "snow" ? Grass.snow : Grass.dry;

/** From the page's query: `?home=spree&away=farol&hour=21&sky=rain&minutes=4&skill=1&pads=home,none`. */
export function fixtureOf(params: URLSearchParams): Fixture {
  const home = clubOf(params.get("home") ?? "lanterns");
  const away = clubOf(params.get("away") ?? "tramuntana");
  const n = (name: string, or: number, min: number, max: number): number =>
    Math.min(max, Math.max(min, Number(params.get(name) ?? or) || or));
  const pads = (params.get("pads") ?? "home,none").split(",") as Side[];
  const kits = kitsFor(home, away);
  return {
    home,
    away,
    kits: [kits.home, kits.away],
    keepers: [kits.homeKeeper, kits.awayKeeper],
    hour: n("hour", 17, 12, 23.5),
    sky: (params.get("sky") as Sky | null) ?? "clear",
    minutes: n("minutes", 4, 1, 45),
    skill: Math.max(0, Math.min(2, Number(params.get("skill") ?? 1))),
    pads: [pads[0] ?? "home", pads[1] ?? "none"],
    ends: n("ends", 0, 0, 3),
    drill: n("drill", 0, 0, 6),
    help: n("help", 0, 0, 2),
  };
}

export function openFixture(changes: Readonly<Record<string, string>>): void {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) url.searchParams.set(key, value);
  location.assign(url);
}
