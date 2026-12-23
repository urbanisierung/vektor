/** Each machine has a screen of its own kind. */
import type { TerminalId } from "@vektor/incidents";

export interface Theme {
  background: string;
  foreground: string;
  cursor: string;
}

const THEMES: Readonly<Record<TerminalId, Theme>> = {
  laptop: { background: "#0a0e12", foreground: "#d5e2da", cursor: "#6df2a0" },
  bastion: { background: "#101018", foreground: "#dcdcea", cursor: "#a99bff" },
  noc: { background: "#04101c", foreground: "#bfe0ff", cursor: "#47b0ff" },
  database: { background: "#0d1420", foreground: "#dbe4f2", cursor: "#6ea8ff" },
  vault: { background: "#15110a", foreground: "#f1dcae", cursor: "#ffc24b" },
  node: { background: "#0c0c0c", foreground: "#cfcfcf", cursor: "#ffffff" },
  // A tube from before the reorganisation.
  legacy: { background: "#041007", foreground: "#58f07a", cursor: "#58f07a" },
};
export const themeOf = (id: TerminalId): Theme => THEMES[id];
