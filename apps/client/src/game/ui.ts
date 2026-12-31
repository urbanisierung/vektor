import type { Party } from "@vektor/shell";
import { type Bindings, DEFAULT_BINDINGS } from "./settings";

/** Shared between the menu and the frame loop. */
export const ui: {
  menuOpen: boolean;
  playing: boolean;
  bindings: Readonly<Bindings>;
  name: string;
  notice: string;
  party: Party | null;
  inRoom: boolean;
  mode: number;
  /** Solo match wanted, as of the last time the menu closed; `round` rises with Play on the title. */
  solo: { round: number; opponents: number; skill: number; seed?: number };
  /** The lesson runs: alone, and the match is the lesson's. */
  lesson: boolean;
  /** Rises when a solo match is started over, so that the HUD forgets the old one. */
  restarts: number;
} = {
  /** A menu is up: the car gets no input, and offline the sim holds. */
  menuOpen: false,
  /** Past the title screen. Only then the player is in an online match. */
  playing: false,
  /** The player's keys, as last set in the menu. */
  bindings: DEFAULT_BINDINGS,
  /** The name to send to the server, as of the last time the menu closed. */
  name: "",
  /** What the HUD says about the connection; "" for none. */
  notice: "",
  /** Private rooms; null without a server. Set before the menu is made. */
  party: null,
  /** Connected to a private room, also behind the menu. */
  inRoom: false,
  /** The `Mode` to play, as of the last time the menu closed. */
  mode: 0,
  solo: { round: 0, opponents: 0, skill: 1 },
  lesson: false,
  restarts: 0,
};
