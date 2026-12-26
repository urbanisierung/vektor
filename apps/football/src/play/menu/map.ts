/** A drawn map of Europe: where each city is, and where its crest stands so that none covers another. */
import { h } from "./ui";

/** Crest and city, in a box of 100 by 80. */
export const PLACES: Readonly<Record<string, readonly [number, number, number, number]>> = {
  lanterns: [23, 25, 26, 22],
  looms: [16, 14, 21, 15],
  belvedere: [30, 36, 32, 30],
  grachten: [38, 18, 38, 19],
  havnen: [54, 8, 56, 8],
  spree: [59, 18, 58, 18],
  orloj: [69, 25, 60, 26],
  prater: [70, 36, 65, 33],
  isar: [53, 33, 54, 33],
  navigli: [46, 43, 48, 42],
  pigna: [57, 55, 56, 54],
  tramuntana: [31, 55, 31, 55],
  verbena: [18, 59, 17, 59],
  farol: [7, 66, 6, 64],
  glafka: [82, 68, 83, 67],
  bogaz: [93, 55, 95, 57],
};

/** Rough coasts as longitude, latitude. */
const COASTS: readonly string[] = [
  "-9 43,-2 43.5,-1 46,-5 48.5,0 49.5,4 52,8 54,8 57,10 57.5,10 54.5,14 54,19 54.5,21 57,24 58,31 58,31 46,28 44,28 41.5,26 41,23 40.5,24 38,22 36.5,20 40,13 45.5,16 41,18 40,16 38,15 40,10 44,6 43,3 43,0 39,-2 37,-6 36,-9 37",
  "-5 50,1 51,2 53,-2 55.5,-2 58,-6 58,-5 55,-3 54,-5 52,-3 51.5",
  "-10 52,-6 52,-6 55,-8 55.5,-10 54",
  "5 58,7 58,11 58,13 55.5,16 56,18 58",
  "26 40,31 41.5,31 36,27 37",
];

export function drawMap(): SVGSVGElement {
  const svg = h("div");
  const paths = COASTS.map((coast) => {
    const points = coast.split(",").map((p) => {
      const [lon, lat] = p.split(" ").map(Number);
      return `${(((lon! + 11) / 42) * 100).toFixed(1)} ${(((58 - lat!) / 24) * 80).toFixed(1)}`;
    });
    return `<path d="M${points.join("L")}Z"/>`;
  });
  const leads = Object.values(PLACES).map(
    ([x, y, cx, cy]) =>
      `<path class="lead" d="M${x} ${y}L${cx} ${cy}"/><circle cx="${cx}" cy="${cy}" r=".8"/>`,
  );
  svg.innerHTML = `<svg viewBox="0 0 100 80" aria-hidden="true">${paths.join("")}${leads.join("")}</svg>`;
  return svg.firstChild as SVGSVGElement;
}
