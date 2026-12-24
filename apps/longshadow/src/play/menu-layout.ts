/** What the settings screen holds, on a desktop and on a phone. */
export type Section = "sound" | "view" | "controls" | "picture" | "keys";

/** A phone has no key table, and graphics and sound come first. */
export const settingsSections = (phone: boolean): readonly Section[] =>
  phone
    ? ["picture", "sound", "view", "controls"]
    : ["sound", "view", "controls", "picture", "keys"];

export const tierChoices = (phone: boolean): readonly string[] => [
  "auto",
  ...(phone ? ["phone"] : []),
  "low",
  "medium",
  "high",
  "ultra",
];
