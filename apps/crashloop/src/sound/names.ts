/** Sounds that happen once. The page asks for them by name. */
export const SOUNDS = [
  /** The pager: two rising beeps, repeated by the caller. */
  "pager",
  "message",
  /** The player's own message goes out. */
  "sent",
  "typing",
  /** A phone call: rings, somebody picks up, hangs up. */
  "ring",
  "pickup",
  "hangup",
  /** The gong before an announcement through the building. */
  "speaker",
  "page-taken",
  "page-turn",
  "button",
  /** Sits down at a terminal, stands up. */
  "terminal-on",
  "terminal-off",
  "key",
  /** Bad news: something breaks. */
  "breaks",
  /** The jingle of a green cluster. */
  "solved",
  /** The big one, at the end of an incident. */
  "victory",
  "printer",
  "stamp",
  "errand",
  "denied",
] as const;
export type SoundName = (typeof SOUNDS)[number];
