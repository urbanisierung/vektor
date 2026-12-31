/** Small pictures of everything one can carry: hexagonal pieces for what one builds with, simple shapes for the rest. */
import type { Item, Tool } from "../core/blocks";

const poly = (points: string, fill: string, more = ""): string =>
  `<path d="M${points}Z" fill="${fill}" ${more}/>`;
const line = (d: string, colour: string, wide = 3): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A hexagonal piece in the light from the upper left: top, left side, front, right side. */
const piece = (top: string, side: string, more = ""): string =>
  poly("4 17 14 10 34 10 44 17 34 24 14 24", top) +
  poly("4 17 14 24 14 39 4 32", side) +
  poly("14 24 34 24 34 39 14 39", side) +
  poly("14 24 34 24 34 39 14 39", "#0002") +
  poly("34 24 44 17 44 32 34 39", side) +
  poly("34 24 44 17 44 32 34 39", "#0005") +
  more;
const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`; // prettier-ignore
const WOOD = "#b98350";
const DARK = "#6e4527";
const RED = "#c9503c";
const CREAM = "#f3e8d0";
const COPPER = "#d08148";
const IRON = "#4a5560";
const REED = "#c8b160";

const PICTURES: Record<Item | Tool, string> = {
  soil: piece("#8a5a3a", "#6f452b"),
  sand: piece("#ecd29b", "#cda968"),
  shingle: piece("#a9a597", "#858176", dot(18, 16, 2.4, "#d6d1c2") + dot(28, 19, 2.8, "#7d796d") + dot(29, 13, 2, "#d6d1c2")), // prettier-ignore
  clay: piece("#c47a56", "#9d5b3d"),
  palestone: piece("#e5dcc6", "#bdb29a"),
  slate: piece("#74879a", "#54677a"),
  blackstone: piece("#4a4a58", "#33333f"),
  reef: piece("#e29a86", "#bf7563", dot(20, 17, 2, "#8d4a3e") + dot(29, 15, 2, "#8d4a3e")),
  oldtile: piece("#7fb0a8", "#5a8780", line("M14 17h20M24 10v14", "#cfe3d8", 1.5)),
  timber: line("M9 32 35 14", DARK, 11) + dot(36, 13, 5.4, "#dba96f") + dot(36, 13, 2.4, WOOD) + line("M14 38 38 27", "#875735", 8) + dot(39, 26, 4, "#dba96f"), // prettier-ignore
  reed: [10, 17, 24, 31, 38].map((x) => line(`M24 42Q24 26 ${x} 8`, "#8a9a45", 2.6)).join("") + line("M17 8v8M31 8v8", "#7a4c2a", 5) + line("M18 33h12", REED, 4), // prettier-ignore
  shell: `<path d="M24 40C6 34 5 14 24 9c19 5 18 25 0 31Z" fill="#f2d3c0"/>` + [12, 18, 24, 30, 36].map((x) => line(`M24 38 ${x} 13`, "#cf917c", 1.8)).join(""), // prettier-ignore
  copper: poly("10 30 16 14 30 10 40 22 36 36 20 40", COPPER) + poly("16 14 30 10 27 22 18 24", "#eeb07c") + poly("27 22 40 22 36 36 24 34", "#a55c2d") + dot(30, 30, 2.6, "#5fa893"), // prettier-ignore
  amber: poly("24 6 36 18 33 36 24 42 14 35 12 18", "#f2a024") + poly("24 6 36 18 25 22 12 18", "#ffcf62") + dot(24, 31, 2, "#8a4c0c"), // prettier-ignore
  jelly: `<path d="M8 26C8 6 40 6 40 26c0 4-32 4-32 0Z" fill="#7fe6e8"/>` + line("M14 30v9M24 30v12M34 30v9", "#4fbcc8", 3) + dot(24, 20, 5, "#e8ffff"), // prettier-ignore
  berry: line("M24 14V7M16 24 24 12l9 12", "#54783a", 2.6) + dot(16, 29, 7.5, RED) + dot(32, 28, 7.5, "#b23c34") + dot(24, 36, 7.5, "#dc6350") + dot(22, 33, 2, "#ffc7b5"), // prettier-ignore
  sapling: line("M24 42V20", DARK, 3) + `<path d="M24 24C10 26 8 14 9 11c10-1 15 4 15 13Z" fill="#7fa84a"/><path d="M24 20c0-11 8-14 15-13 0 9-5 14-15 13Z" fill="#97bf59"/>`, // prettier-ignore
  plank: piece("#d9a870", "#ac7a46", line("M14 24 20 10M24 24l3-14M8 28v0M14 31h20", "#8a5c31", 1.4)), // prettier-ignore
  dike: piece("#a8794f", "#8a5e3c", line("M14 29h20M14 34h20M19 24v15M27 24v15", REED, 2) + line("M10 17h28", REED, 2)), // prettier-ignore
  brick: piece("#c9654a", "#a84a34", line("M14 31h20M24 24v7M19 31v8M29 31v8", "#e2b29d", 1.4)),
  glass: piece("#d6f4f299", "#9cd8da88") + line("M4 17 14 10h20l10 7-10 7H14ZM4 17v15l10 7h20l10-7V17M14 24v15M34 24v15", "#e9ffff", 1.6), // prettier-ignore
  thatch: piece("#e4c260", "#c39d44", line("M17 25v13M22 25v14M27 25v13M31 25v14", "#8f6f2b", 1.4)),
  rooftile: piece(
    "#3f6f9f",
    "#2c5480",
    line("M14 31q3.500 4 7 0 3.500 4 7 0 3 4 6 0", "#8db5d8", 1.6),
  ),
  limewash: piece("#fbf6ea", "#dcd5c4"),
  lamp: line("M24 42V28", DARK, 4) + poly("15 14 33 14 31 28 17 28", "#ffc95a") + poly("11 14 24 5 37 14", IRON) + line("M15 28h18", IRON, 3) + dot(24, 21, 4, "#fff4c8"), // prettier-ignore
  sluice: piece("#8d9aa0", "#66757c", `<rect x="17" y="26" width="14" height="13" fill="#3f8a6c"/>`) + dot(24, 10, 6, COPPER) + dot(24, 10, 2.4, "#7a4320"), // prettier-ignore
  pump: line("M22 40V16h12v8", COPPER, 7) + line("M22 16 7 10", WOOD, 4) + line("M12 41h20", IRON, 5) + dot(34, 31, 2.6, "#7fd0dc"), // prettier-ignore
  windmill: poly("18 42 20 22 28 22 30 42", CREAM) + poly("17 22 24 14 31 22", "#3f6f9f") + line("M24 20 9 8M24 20 40 9M24 20 9 33M24 20 40 32", RED, 4) + dot(24, 20, 3, COPPER), // prettier-ignore
  bell: `<path d="M24 8c9 0 9 12 10 19 0 4 4 5 4 8H10c0-3 4-4 4-8C15 20 15 8 24 8Z" fill="${COPPER}"/><path d="M20 12c-3 5-3 14-5 20h4c1-8 1-14 3-20Z" fill="#f0b98a"/>` + dot(24, 38, 3.4, IRON), // prettier-ignore
  bridge: line("M4 24q20-12 40 0", WOOD, 6) + line("M4 36q20-12 40 0", DARK, 3) + line("M12 21v12M24 18v12M36 21v12", DARK, 2), // prettier-ignore
  ladder: line("M16 42V6M32 42V6", WOOD, 4) + line("M16 13h16M16 21h16M16 29h16M16 37h16", "#8a5c31", 3), // prettier-ignore
  bed: line("M7 38V20M41 38V27M7 33h34", DARK, 4) + `<rect x="9" y="22" width="32" height="9" rx="3" fill="${RED}"/><rect x="9" y="19" width="11" height="8" rx="3" fill="${CREAM}"/>`, // prettier-ignore
  bench: line("M12 26v15M36 26v15", DARK, 5) + poly("5 22 12 17 36 17 43 22 36 27 12 27", "#d9a870") + line("M16 14 28 8", WOOD, 3) + line("M27 5l5 6", IRON, 5), // prettier-ignore
  kiln: `<path d="M8 40c0-22 8-26 16-26s16 4 16 26Z" fill="#b9553c"/><path d="M17 40c0-9 3-12 7-12s7 3 7 12Z" fill="#3a1a10"/><path d="M20 40c0-6 4-5 4-10 4 4 4 6 4 10Z" fill="#ff9c3a"/>` + line("M24 14V6", "#93402b", 8), // prettier-ignore
  pole: [0, 1, 2, 3, 4].map((i) => `<rect x="20" y="${6 + i * 7}" width="8" height="7" fill="${i % 2 ? CREAM : RED}"/>`).join("") + line("M10 41h28", "#5aa3b4", 3), // prettier-ignore
  door: `<rect x="13" y="6" width="22" height="36" rx="2" fill="${DARK}"/><rect x="16" y="9" width="16" height="33" fill="${WOOD}"/>` + line("M21 9v33M27 9v33", DARK, 1.4) + dot(29, 26, 2, COPPER), // prettier-ignore
  flag: line("M13 43V6", WOOD, 3.4) + `<path d="M14 8q8-4 13 0t13 0v15q-8 4-13 0t-13 0Z" fill="${RED}"/><path d="M14 13q8-4 13 0t13 0v5q-8 4-13 0t-13 0Z" fill="${CREAM}"/>`, // prettier-ignore
  fence: line("M10 41V14M24 41V14M38 41V14", WOOD, 5) + line("M5 21h38M5 32h38", "#8a5c31", 4),
  pot: poly("13 26 35 26 32 42 16 42", "#b9603f") + line("M24 26V14M24 26l-8-9M24 26l9-8", "#5e8a3c", 2.4) + dot(24, 12, 4.4, "#f0c04a") + dot(15, 16, 3.8, RED) + dot(34, 17, 3.8, "#8fa8e0"), // prettier-ignore
  supper: `<path d="M7 24h34c0 10-7 16-17 16S7 34 7 24Z" fill="#3f6f9f"/><ellipse cx="24" cy="24" rx="17" ry="4.500" fill="#d9793f"/>` + line("M17 17q-3-4 0-8M25 16q-3-4 0-8M33 17q-3-4 0-8", "#e9eef2", 2), // prettier-ignore
  spade: line("M37 8 22 27", WOOD, 4) + `<path d="M25 24C28 34 20 41 9 40 9 29 14 21 25 24Z" fill="#f2d3c0"/>` + line("M12 37 22 27M14 30l5 5", "#cf917c", 1.6), // prettier-ignore
  pick: line("M36 40 18 14", WOOD, 4.5) + `<path d="M7 24C9 13 17 8 31 7 21 13 14 17 7 24Z" fill="#8a9bab"/>`, // prettier-ignore
  copperpick: line("M36 40 18 14", WOOD, 4.5) + `<path d="M7 24C9 13 17 8 31 7 21 13 14 17 7 24Z" fill="${COPPER}"/>`, // prettier-ignore
  gaff: line("M9 41 32 15", WOOD, 4) + line("M32 15 38 7M35 11q8 0 6 9", IRON, 3.4),
};
export function icon(of: Item | Tool): SVGSVGElement {
  const box = document.createElement("template");
  box.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true" class="icon">${PICTURES[of]}</svg>`;
  return box.content.firstElementChild as SVGSVGElement;
}
