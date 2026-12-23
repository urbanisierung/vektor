/** Flags of the story alone (320 to 479, docs/plan/longshadow/README.md). Those the sim reads are in `Flag`. Never reuse a number. */
export const Told = {
  /** Who knows what the lighthouse means: Bram, Nettie, Jory, Corvin, Halla, Dov. Four are enough. */
  signal: 340,
  /** What each believes was their fault: Bram, Corvin, the Linds, Emmet, Jory, Aune, Nettie. */
  owned: 350,
  /** Keepers' signs: hold, let go, I see you, say it again. */
  signs: 360,
  /** Preparations somebody asked for, in the order of `READINGS`. */
  asked: 364,
  /** Has met: Bram, Nettie, Corvin, Halla, Emmet, Jory, Marit, Dov, Pim, Aune, Ines. */
  met: 370,
  /** Read the warning that Oda never opened. */
  warningRead: 385,
  /** The note that lay in Tam's basket. */
  basketRead: 384,
  /** At the top, somebody told Oda what the raised arm means. */
  truth: 386,
  proposalRead: 387,
  proposalTold: 388,
  jokeHeard: 390,
  jokeEnd: 391,
  jokeTold: 392,
  tableAsked: 394,
  tableAnswer: 395,
  tableTold: 396,
  schoolAsked: 398,
  schoolSong: 399,
  schoolDark: 400,
  schoolYawn: 401,
  schoolDone: 402,
  olderAsked: 404,
  olderWord: 405,
  olderTold: 406,
  slightlyTold: 408,
  gretaAsked: 411,
  gretaWord: 412,
  gretaTold: 413,
  clothAsked: 415,
  clothTold: 416,
  /** Voices heard: `voice` + index, 40 of them. */
  voice: 420,
  /** After the hour: which four are out, in the order of `READINGS`, and Ines. */
  out: 470,
  inesHome: 475,
} as const;
