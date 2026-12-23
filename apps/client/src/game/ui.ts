import { type Bindings, DEFAULT_BINDINGS } from "./settings";

/** Shared between the menu and the frame loop. */
export const ui: {
  menuOpen: boolean;
  playing: boolean;
  bindings: Readonly<Bindings>;
  name: string;
  notice: string;
  mode: number;
  /** Solo match wanted, as of the last time the menu closed; `round` rises with Play on the title. */
  solo: { round: number; opponents: number; skill: number };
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
  /** The `Mode` to play, as of the last time the menu closed. */
  mode: 0,
  solo: { round: 0, opponents: 0, skill: 1 },
  restarts: 0,
};
