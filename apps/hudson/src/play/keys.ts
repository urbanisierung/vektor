/** All keys on one page. Who reads them: `controls.ts`, `flow.ts`, `aircraft/camera/bind.ts`, `school/coach.ts`. */
import type { KeyGroup } from "@vektor/shell";
import { type Action, keyFor, type Keys } from "./bindings";

const of = (keys: Keys, a: Action, b: Action): string[] => [keyFor(keys, a), keyFor(keys, b)];

export const keysFor = (keys: Keys): readonly KeyGroup[] => [
  {
    title: "Flying",
    rows: [
      {
        what: "Nose down and up",
        keys: of(keys, "down", "up"),
        pad: "Left stick",
        touch: "Right thumb",
      },
      {
        what: "Bank left and right",
        keys: of(keys, "left", "right"),
        pad: "Left stick",
        touch: "Right thumb",
      },
      {
        what: "Rudder left and right",
        keys: of(keys, "rudderLeft", "rudderRight"),
        pad: "Right stick",
      },
      { what: "More power", keys: keyFor(keys, "more"), pad: "RT", touch: "Lever up" },
      { what: "Less power", keys: keyFor(keys, "less"), pad: "LT", touch: "Lever down" },
      { what: "Flaps out and in", keys: of(keys, "flapsOut", "flapsIn"), pad: ["RB", "LB"] },
      { what: "Brakes", keys: keyFor(keys, "brakes"), pad: "A" },
    ],
  },
  {
    title: "Looking",
    rows: [
      { what: "Next view", keys: "V", pad: "X", touch: "View" },
      { what: "Cockpit: ahead, everything, dials", keys: ["1", "2", "3"] },
      { what: "Look around, zoom", keys: ["Drag", "Wheel"], touch: "Drag" },
      { what: "Map", keys: "M", touch: "Map" },
      { what: "Hide the display", keys: "H" },
      { what: "Photograph a sight", keys: keyFor(keys, "picture"), pad: "Y" },
      { what: "Photo mode, and back", keys: "X", pad: "View", touch: ["More", "Camera"] },
      { what: "In photo mode: save it", keys: "Enter", pad: "A" },
    ],
  },
  {
    title: "In the cockpit",
    rows: [
      { what: "Engine on and off", keys: "I" },
      { what: "Parking brake", keys: "B" },
      { what: "Lights", keys: "L" },
      { what: "Names of all controls", keys: "N" },
    ],
  },
  {
    title: "Always",
    rows: [
      { what: "Ask the instructor: what now?", keys: "G", pad: "D-pad up", touch: "More, Ask" },
      { what: "In a lesson: go on", keys: "Enter", pad: "D-pad right" },
      { what: "In a lesson: show me", keys: "T", pad: "D-pad left" },
      { what: "In a lesson: take a control, give it back", keys: "J", pad: "D-pad down" },
      { what: "In a lesson: marks in the picture", keys: "O" },
      { what: "Menu, a break", keys: ["Esc", "P"], pad: "Start", touch: "Menu" },
      { what: "These keys", keys: ["?", "F1"] },
    ],
  },
];
