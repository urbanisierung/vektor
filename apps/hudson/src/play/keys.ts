/** All keys on one page. Who reads them: `controls.ts`, `flow.ts`, `aircraft/camera/bind.ts`, `school/coach.ts`. */
import type { KeyGroup } from "@vektor/shell";

export const KEYS: readonly KeyGroup[] = [
  {
    title: "Flying",
    rows: [
      { what: "Nose down and up", keys: ["↑", "↓"], pad: "Left stick", touch: "Left thumb" },
      { what: "Bank left and right", keys: ["←", "→"], pad: "Left stick", touch: "Left thumb" },
      { what: "Rudder left and right", keys: ["Q", "E"], pad: "Right stick" },
      { what: "More power", keys: "Shift", pad: "RT", touch: "Lever up" },
      { what: "Less power", keys: "Ctrl", pad: "LT", touch: "Lever down" },
      { what: "Flaps out and in", keys: ["F", "R"], pad: ["RB", "LB"] },
      { what: "Brakes", keys: "Space", pad: "A" },
    ],
  },
  {
    title: "Looking",
    rows: [
      { what: "Next view", keys: "V" },
      { what: "Cockpit: ahead, everything, dials", keys: ["1", "2", "3"] },
      { what: "Look around, zoom", keys: ["Drag", "Wheel"], touch: "Drag" },
      { what: "Map", keys: "M", touch: "Map" },
      { what: "Hide the display", keys: "H" },
      { what: "Photograph a sight", keys: "C", pad: "Y" },
      { what: "Photo mode, and back", keys: "X" },
      { what: "In photo mode: save it", keys: "Enter" },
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
      { what: "Ask the instructor: what now?", keys: "G", touch: "More, Ask" },
      { what: "In a lesson: go on", keys: "Enter" },
      { what: "In a lesson: show me", keys: "T" },
      { what: "In a lesson: take a control, give it back", keys: "J" },
      { what: "In a lesson: marks in the picture", keys: "O" },
      { what: "Menu, a break", keys: ["Esc", "P"], pad: "Start", touch: "Menu" },
      { what: "These keys", keys: ["?", "F1"] },
    ],
  },
];
