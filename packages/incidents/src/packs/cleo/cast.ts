/** Two more people in the building: one who suspects everybody, and one who has seen everything. */
import type { Character } from "../../format";

export const CAST: readonly Character[] = [
  {
    id: "rye",
    name: "R. Rye",
    title: "Root Cause Analyst (external, by the hour)",
    voice:
      "Film noir in short sentences, rain included. Accuses somebody in every message and is wrong every time, with dignity. Spells local with a k. “The logs were clean. Too clean. Somebody had wiped them, or nothing had happened. I billed for both.”",
    status: "🕵️ everybody is a suspect, also on weekends",
  },
  {
    id: "olaf",
    name: "Olaf Riegel",
    title: "Night Porter, keeper of the keys",
    voice:
      "Reads from the visitors' book: time, what he saw, full stop. Never says what he thinks, and stops just before it. Kind. “22:41. Gentleman with a hat entered the control plane. 22:44. Gentleman left. Humming.”",
    status: "🔑 on my rounds, back at the desk at :15",
  },
];
