/** Flags of the story alone (320 to 479, docs/plan/longshadow/README.md). Those the sim reads are in `Flag`. Never reuse a number. */
export const Told = {
  /** Who knows what the lighthouse means: Bram, Nettie, Jory, Corvin, Halla, Dov. Four are enough. */
  signal: 340,
  /** What each believes was their fault: Bram, Corvin, the Linds, Emmet, Jory, Aune, Nettie. */
  owned: 350,
  /** Keepers' signs: hold, let go, I see you, say it again. */
  signs: 360,
  /** Quests that somebody asked for: tarn, wall, road, lamps, warning. */
  asked: 364,
} as const;
