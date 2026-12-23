/** The small drawings of the boards: slices of toast for how hard it is, stars for how well it went. */

import "./icons.css";

const SVG = "http://www.w3.org/2000/svg";

function icon(className: string, path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(SVG, "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

function row(className: string, label: string, icons: SVGSVGElement[]): HTMLElement {
  const node = document.createElement("span");
  node.className = className;
  node.setAttribute("role", "img");
  node.setAttribute("aria-label", label);
  node.append(...icons);
  return node;
}

const TOAST =
  "M4.2 14.5h7.6a1 1 0 0 0 1-1V8c1.200-.6 1.9-1.600 1.9-2.800C14.700 2.900 11.800 1.500 8 1.500S1.300 2.900 1.300 5.200c0 1.200.7 2.200 1.900 2.800v5.500a1 1 0 0 0 1 1z";
const STAR = "M8 1l2.1 4.5 4.9.6-3.6 3.400.9 4.900L8 12l-4.300 2.400.9-4.900L1 6.100l4.900-.6z";

/** Five slices, `tier` of them toasted, each darker than the one before. */
export function toastRow(tier: number): HTMLElement {
  return row(
    "board-toast",
    `difficulty ${tier} of 5`,
    Array.from({ length: 5 }, (_, i) =>
      icon(i < tier ? `board-slice board-slice-${i + 1}` : "board-slice", TOAST),
    ),
  );
}

export function starRow(won: number, of: number): HTMLElement {
  return row(
    "board-stars",
    `${won} of ${of} stars`,
    Array.from({ length: of }, (_, i) =>
      icon(i < won ? "board-star board-star-won" : "board-star", STAR),
    ),
  );
}
