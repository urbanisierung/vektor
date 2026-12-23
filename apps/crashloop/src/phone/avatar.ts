/** A face for everybody, drawn from the initials: no photos, the company would have to pay for them. */
import { initials } from "./model";

const SVG = "http://www.w3.org/2000/svg";
/** Hair, more or less: a tuft, a parting, curls, an antenna. */
const HAIR = [
  "M13 9c1-5 5-7 8-4-3 0-4 1-4 4",
  "M8 11c4-6 12-7 17-2-6-1-9 0-11 3",
  "M9 10c0-4 4-5 5-2 0-4 6-4 6 0 1-3 6-2 4 2",
  "M16 11V7a1.6 1.6 0 1 0-.1 0",
];

const node = (name: string, attributes: Record<string, string>): SVGElement => {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  return made;
};

export function avatar(id: string, name: string): SVGElement {
  const hash = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  const text = node("text", {
    x: "16",
    y: "25",
    "text-anchor": "middle",
    fill: "#14181b",
    "font-size": "12",
    "font-weight": "800",
  });
  text.textContent = initials(name);
  const face = node("svg", { viewBox: "0 0 32 32", class: "phone-avatar", "aria-hidden": "true" });
  face.append(
    node("rect", {
      width: "32",
      height: "32",
      rx: "9",
      fill: `hsl(${hash % 360} 62% 74%)`,
    }),
    node("path", {
      d: HAIR[hash % HAIR.length] ?? "",
      fill: "none",
      stroke: "#14181b",
      "stroke-width": "1.6",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }),
    text,
  );
  return face;
}
