/** What fingers and keys do. Only grown-ups read it: children are shown (`show.ts`). */
import type { KeyGroup } from "@vektor/shell";

export const GAME = "rugrailway";

export const keyGroups = (): KeyGroup[] => [
  {
    title: "On the rug",
    rows: [
      { keys: "Drag", touch: "Draw a line", what: "It becomes track. Each finger may draw one" },
      {
        keys: "Click",
        touch: "Tap the train",
        what: "The train whistles, or turns round at an end",
      },
      { keys: "Click", touch: "Tap a switch", what: "The switch points the other way" },
      { keys: "Click", touch: "Tap a wish", what: "Shows where that passenger wants to go" },
      {
        keys: "Drag",
        touch: "Drag a block",
        what: "Carries it. Blocks stack, and trains push them over",
      },
    ],
  },
  {
    title: "Buttons",
    rows: [
      {
        keys: "Space",
        touch: "Train",
        what: "Get in, and out again. On board, drag to look around",
      },
      { keys: "N", touch: "Moon", what: "Night and day" },
      { touch: "Toy box", keys: "Toy box", what: "A second train, or tidy up track" },
      {
        touch: "Ring at the top left",
        keys: "Ring at the top left",
        what: "Hold for three seconds: for grown-ups",
      },
      { keys: ["?", "F1"], what: "This page" },
    ],
  },
];
