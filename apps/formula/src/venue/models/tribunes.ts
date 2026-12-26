import { CAST, type Model } from "../kit";
import { stepsOf } from "../places";
const stand = (kind: "main" | "roofed" | "open"): Model => ({
  levels: [
    {
      to: 3000,
      build: (kit) => {
        for (const { y, z } of stepsOf(kind))
          kit.of(CAST).box([0, y / 2 - 1, z + 0.4], [12, y + 2, 0.8]);
      },
    },
  ],
});
export const TRIBUNES: Readonly<Record<string, Model>> = {
  "tribune-main": stand("main"),
  "tribune-roofed": stand("roofed"),
  "tribune-open": stand("open"),
};
