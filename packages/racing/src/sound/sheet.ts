/** What makes one car sound unlike another. No rules and no names: each game brings its own or takes one. */
export interface EngineSheet {
  cylinders: number;
  /** Per cylinder in firing order: how strong it is, and how late, as a share of the gap to the next. */
  uneven: readonly (readonly [loud: number, late: number])[];
  /** Resonances of pipes and collector: hertz, width, share. */
  pipes: readonly (readonly [hz: number, width: number, share: number])[];
  /** Revolutions for which loops are made, rising. */
  anchors: readonly number[];
  /** Where the limiter cuts. */
  limit: number;
  /** Whistle of the turbo from still to full, Hz; 0 for none. */
  turbo: number;
  /** Whine of the electric motor, Hz per revolution a minute; 0 for none. */
  electric: number;
}

/** A turbocharged V6 with an electric motor, as in crates/racing's single seater. */
export const SINGLE_SEATER: EngineSheet = {
  cylinders: 6,
  uneven: [
    [1, 0],
    [0.86, 0.02],
    [0.94, -0.015],
    [0.8, 0.01],
    [0.97, -0.01],
    [0.88, 0.025],
  ],
  pipes: [
    [260, 120, 0.9],
    [780, 260, 1],
    [1700, 500, 0.55],
    [3400, 1100, 0.3],
  ],
  anchors: [3600, 4900, 6700, 9100, 12_000],
  limit: 12_100,
  turbo: 7400,
  electric: 0.34,
};
