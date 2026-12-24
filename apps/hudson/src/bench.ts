/** `?bench`: over the harbour, along Lower Manhattan, up Midtown, past Central Park to Queens and high above. */
import type { Engine } from "@vektor/engine";
import { createBench as create, type Point } from "@vektor/shell/bench";

/** Along the East River, well away from the World Trade Center. Some four times as fast as the fastest aircraft. */
export const POINTS: readonly Point[] = [
  { name: "Harbour", eye: [-4300, 230, 5600], at: [-3000, 140, 2600] },
  { name: "Lower Manhattan", eye: [-2700, 200, 3000], at: [-1900, 120, 900] },
  { name: "Midtown", eye: [-1200, 260, 500], at: [-800, 220, -2300] },
  { name: "Central Park", eye: [650, 340, -3700], at: [300, 60, -6400] },
  { name: "Queens", eye: [2600, 600, -5000], at: [5600, 0, -3500] },
  { name: "High above", eye: [6500, 1500, -1200], at: [2500, 0, 200] },
  { name: "", eye: [4500, 3200, 4500], at: [-1500, 0, -800] },
];

export const createBench = (engine: Engine) =>
  create(engine, {
    title: "Hudson",
    points: POINTS,
    seconds: 60,
    runs: [
      { tier: "high", size: "2560x1440" },
      { tier: "medium", size: "1920x1080" },
    ],
  });
