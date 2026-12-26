/**
 * The paddock behind the pit building. `right`: metres along the road from the building's middle, `back`: metres behind the garage
 * doors, of each model's origin; `turn`: radians to the left, 0 looks at the road.
 */
export interface Parked {
  model: string;
  right: number;
  back: number;
  turn: number;
}

/** The paved rectangle and the lane that stays free through it. */
export const AREA = { right: 150, back: [24, 84] } as const;
export const LANE = { from: 36.2, to: 45.2 } as const;

const TURNED = Math.PI;
const made: Parked[] = [];
const put = (model: string, right: number, back: number, turn = 0): void =>
  void made.push({ model, right, back, turn });

// Between the garages and the lane: whatever the teams fetch by hand. One group to 30 m.
for (let i = 0; i < 10; i++) {
  const x = -135 + i * 30;
  put("tyre-stack", x - 9, 25);
  if (i % 3 === 1) put("tent", x + 1, 25);
  else put("container", x + 1, 26 + (i % 2));
  if (i % 2) put("forklift", x + 11, 28, i % 4 === 1 ? 0.5 : -0.4);
  else put("scooter-row", x + 11, 30);
}
// Across the lane the team houses, their decks towards the garages, tents between them.
for (let i = 0; i < 6; i++) put(`hospitality-${[0, 1, 2, 1, 2, 0][i]}`, -125 + i * 50, 46.5);
for (let i = 0; i < 5; i++) put("tent", -100 + i * 50, 48);
// Behind them the transporters in ranks, noses out.
for (let g = 0; g < 5; g++)
  for (let i = 0; i < 6; i++) put(`truck-${g}`, -120 + g * 60 + (i - 2.5) * 4.2, 83.5, TURNED);

export const PADDOCK_LAYOUT: readonly Parked[] = made;
