/** The Floodlight Cup: a silver bowl carried between two floodlight masts whose lamps are its crown. */
import { circle, type Drawing, poly, rect, star } from "./drawing";

const SILVER = "#cfd6e0";
const SHADE = "#8b95a6";
const DEEP = "#4d5668";
const SHINE = "#f6f9ff";
const GOLD = "#e8b84a";
const BRONZE = "#9a6d1f";
const GLOW = "#fff3b8";

const lamps = (x: number): string =>
  [0, 1]
    .flatMap((row) => [0, 1, 2].map((i) => circle(x + 3.5 + i * 5, 10.5 + row * 6, 2)))
    .join("");

export const TROPHY: Drawing = [
  /* masts, braced like the real thing */
  {
    d: "M15 22L30 70M23 22L36 66M15 22L32 46M23 22L22 45M22 45L36 66M32 46L30 70",
    stroke: SHADE,
    width: 2.2,
  },
  {
    d: "M85 22L70 70M77 22L64 66M85 22L68 46M77 22L78 45M78 45L64 66M68 46L70 70",
    stroke: SHADE,
    width: 2.2,
  },
  { d: rect(8, 6, 19, 17) + rect(73, 6, 19, 17), fill: DEEP, stroke: SILVER, width: 1.5 },
  { d: lamps(9) + lamps(74), fill: GLOW },
  /* bowl: light from the upper left */
  { d: "M27 30L73 30C73 56 63 66 50 68C37 66 27 56 27 30Z", fill: SILVER },
  { d: "M58 30L73 30C73 56 63 66 50 68C61 60 62 46 58 30Z", fill: SHADE },
  { d: "M32 35C33 50 37 58 45 63", stroke: SHINE, width: 3.5 },
  { d: "M27 30C27 24 73 24 73 30C73 36 27 36 27 30Z", fill: DEEP, stroke: SHINE, width: 2 },
  { d: star(50, 47, 10, 4.5, 8), fill: GOLD, stroke: BRONZE, width: 1 },
  { d: circle(50, 47, 3), fill: GLOW },
  /* stem and foot */
  { d: "M44 67L56 67L54 75Q60 79 54 82L57 86L43 86L46 82Q40 79 46 75Z", fill: SILVER },
  { d: "M53 68L56 67L54 75Q60 79 54 82L57 86L52 86Z", fill: SHADE },
  { d: poly([34, 86, 66, 86, 70, 97, 30, 97]), fill: DEEP },
  { d: rect(33, 84, 34, 3), fill: GOLD },
  { d: rect(40, 89.5, 20, 4.5), fill: GOLD, stroke: BRONZE, width: 0.8 },
];
