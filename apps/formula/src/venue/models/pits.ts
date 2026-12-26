import { CAST, type Model } from "../kit";
const garage: Model = {
  levels: [{ to: 3000, build: (kit) => void kit.of(CAST).box([0, 4, 9], [17.9, 8, 18]) }],
};
export const PITS: Readonly<Record<string, Model>> = Object.fromEntries(
  Array.from({ length: 10 }, (_, i) => [`garage-${i}`, garage]),
);
