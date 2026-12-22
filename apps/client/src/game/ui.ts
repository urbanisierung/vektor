import { type Bindings, DEFAULT_BINDINGS } from "./settings";

/** Shared between the menu and the frame loop. */
export const ui: { menuOpen: boolean; bindings: Readonly<Bindings> } = {
  /** A menu is up: the car gets no input, and offline the sim holds. */
  menuOpen: false,
  /** The player's keys, as last set in the menu. */
  bindings: DEFAULT_BINDINGS,
};
