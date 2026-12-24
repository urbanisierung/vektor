import type { Tier } from "@vektor/engine";

/** What the settings screen holds, on a desktop and on a phone. */
export type Section = "sound" | "view" | "controls" | "picture" | "keys";

/** A phone has no key table, and graphics and sound come first. */
export const settingsSections = (phone: boolean): readonly Section[] =>
  phone
    ? ["picture", "sound", "view", "controls"]
    : ["sound", "view", "controls", "picture", "keys"];

/** The valley of the other tiers is one buffer beyond what every phone can bind, and twice the memory. */
export const tierChoices = (phone: boolean): readonly string[] =>
  phone ? ["auto", "phone"] : ["auto", "low", "medium", "high", "ultra"];
/** The saved choice, if it is one here. */
export const tierFrom = (saved: Tier | null, phone: boolean): Tier | null =>
  saved && tierChoices(phone).includes(saved) ? saved : null;
