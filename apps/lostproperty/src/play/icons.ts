/** What one carries, drawn small, and the signs on the buttons. */
import type { Jar } from "../core/daily";

const INK = "#3a2430";
const svg = (inside: string, box = "0 0 64 64"): string =>
  `<svg viewBox="${box}" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`;
/** A jar with a lid, and what is in it. */
const jar = (glow: string, inside = "", lid = "#d9a648"): string =>
  svg(`<path d="M17 21c-3 2-4 5-4 9v19c0 5 3 8 8 8h22c5 0 8-3 8-8V30c0-4-1-7-4-9z" fill="#e6f2f0"/><ellipse cx="32" cy="42" rx="14" ry="12" fill="${glow}" stroke="none" opacity=".9"/>${inside}<rect x="17" y="10" width="30" height="10" rx="3" fill="${lid}"/><path d="M19 29v14" stroke="#fff" stroke-width="3"/>`); // prettier-ignore
const wave = (n: number): string => Array.from({ length: n }, (_, i) => `<path d="M22 ${36 + i * 6}q5-5 10 0t10 0" stroke="#fff"/>`).join(""); // prettier-ignore
const note = (lines: string, paper = "#f8efd6"): string =>
  svg(`<path d="M15 9h27l8 8v38H15z" fill="${paper}"/><path d="M42 9v8h8"/>${lines}`);
const heart = "M32 54C14 41 10 31 14 22c4-8 14-8 18 1 4-9 14-9 18-1 4 9 0 19-18 32z";
const face = (more: string, skin = "#f0cfa8"): string =>
  svg(`<ellipse cx="32" cy="33" rx="19" ry="23" fill="${skin}"/>${more}`);
const EYES = '<path d="M24 28v3M40 28v3" stroke-width="4"/>';
const key = (head: string): string =>
  svg(`<circle cx="21" cy="21" r="11" fill="${head}"/><circle cx="21" cy="21" r="3.5" fill="#fff"/><path d="M29 29l23 23M44 44l6-6M50 50l5-5" stroke-width="5" stroke="${head}"/><path d="M29 29l23 23" stroke-width="1.6"/>`); // prettier-ignore

export const ICONS: Readonly<Record<string, string>> = {
  jar: jar("#f8fbf8"),
  temper: jar("#ff5a2a", '<path d="M32 51c-9-2-9-11-3-16 0 4 3 4 3 0 0-3 0-5 2-7 1 6 8 9 6 17-1 4-4 6-8 6z" fill="#ffd040" stroke="#c8322a"/>', "#c8322a"), // prettier-ignore
  patience: svg('<rect x="12" y="22" width="40" height="32" rx="5" fill="#9ab8c8"/><path d="M12 31h40" /><ellipse cx="32" cy="21" rx="20" ry="6" fill="#c8dce4"/><path d="M24 41h16M32 36v11" stroke-width="3"/>'), // prettier-ignore
  count: svg('<path d="M12 50h40" stroke-width="4"/><path d="M17 45V16M25 45V16M33 45V16M41 45V16" stroke-width="4" stroke="#7a3a2a"/><path d="M10 38L48 20" stroke-width="4" stroke="#c8322a"/>'), // prettier-ignore
  bun: svg('<path d="M10 42c0-15 9-23 22-23s22 8 22 23c0 6-4 9-9 9H19c-5 0-9-3-9-9z" fill="#d8893a"/><path d="M15 32c5-11 29-11 34 0-4 5-8-1-12 3s-8-2-12 1-7 1-10-4z" fill="#fffaf0"/><circle cx="32" cy="18" r="5" fill="#d83a3a"/>'), // prettier-ignore
  crumbs: svg('<path d="M10 44l10-24h24l10 24-6 9H16z" fill="#f4e8cc"/><circle cx="24" cy="40" r="3" fill="#d8893a"/><circle cx="33" cy="36" r="4" fill="#d8893a"/><circle cx="41" cy="42" r="3" fill="#c87a34"/><circle cx="31" cy="46" r="2.5" fill="#c87a34"/>'), // prettier-ignore
  appetite: jar("#ffb04a", '<path d="M24 34v7c0 3 6 3 6 0v-7M27 34v17M39 34c-4 3-4 9 0 10v7" stroke="#7a3a12" stroke-width="3"/>'), // prettier-ignore
  direction: svg('<circle cx="32" cy="32" r="22" fill="#f8efd6"/><path d="M32 14v4M32 46v4M14 32h4M46 32h4"/><path d="M41 21l-5 15-13 7 5-15z" fill="#d83a3a"/><circle cx="32" cy="32" r="2" fill="#3a2430"/>'), // prettier-ignore
  head: svg('<ellipse cx="32" cy="24" rx="12" ry="14" fill="#f0cfa8"/><path d="M27 23v2M37 23v2" stroke-width="4"/><path d="M12 55l8-12 6 6 7-11 8 10 5-5 8 12z" fill="#a8c0d8"/><path d="M20 17c2-10 22-10 24 0" fill="#7a4a2c"/>'), // prettier-ignore
  voice: jar("#4a5ae0", wave(3), "#3a4a8a"),
  vacancy: svg('<path d="M10 24l22-10 22 10v26L32 58 10 50z" fill="#fbf7ec"/><path d="M10 24l22 9 22-9M32 33v25"/><path d="M20 19l22 9" stroke="#c8b890"/>'), // prettier-ignore
  sign: svg('<path d="M20 20L32 9l12 11"/><rect x="8" y="20" width="48" height="28" rx="3" fill="#f8efd6"/><path d="M15 29h34M20 38h24" stroke-width="4"/>'), // prettier-ignore
  joke: jar(
    "#ff5a8a",
    '<path d="M24 38v2M40 38v2" stroke-width="4"/><path d="M23 44c4 8 14 8 18 0z" fill="#fff"/>',
  ),
  straight: face(`${EYES}<path d="M23 44h18"/>`, "#e0e0d8"),
  balance: svg('<path d="M32 12v40M22 54h20M12 20h40" stroke-width="3.4"/><path d="M5 38l7-18 7 18zM45 38l7-18 7 18z" fill="#e8c060"/>'), // prettier-ignore
  interest: note('<text x="32" y="42" font-size="21" font-weight="700" text-anchor="middle" fill="#2f6a4a" stroke="none" font-family="Georgia,serif">3%</text>'), // prettier-ignore
  track: svg('<path d="M20 56L28 8M44 56L36 8" stroke-width="4" stroke="#6a7a88"/><path d="M18 46h28M21 34h22M24 22h16" stroke-width="4" stroke="#7a4a2c"/><circle cx="46" cy="18" r="10" fill="#f8efd6"/><path d="M46 12v6l4 2"/>'), // prettier-ignore
  soprano: jar("#ff9ac8", '<path d="M28 48V33l12-3v15" stroke="#7a1f4a" stroke-width="3"/><circle cx="25" cy="48" r="3.5" fill="#7a1f4a"/><circle cx="37" cy="45" r="3.5" fill="#7a1f4a"/>', "#c85a8a"), // prettier-ignore
  spareface: svg('<circle cx="32" cy="32" r="23" fill="#f8efd6"/><circle cx="32" cy="32" r="23" stroke="#c89038" stroke-width="5"/><path d="M32 15v4M32 45v4M15 32h4M45 32h4"/>'), // prettier-ignore
  key32: key("#e0ac48"),
  ticket: svg('<path d="M8 20h48v8a5 5 0 000 9v8H8v-8a5 5 0 000-9z" fill="#e89a8a"/><path d="M42 20v25" stroke-dasharray="3 5"/><text x="26" y="39" font-size="17" font-weight="700" text-anchor="middle" fill="#3a2430" stroke="none" font-family="Georgia,serif">44</text>'), // prettier-ignore
  argument: svg('<path d="M8 14h28v20H22l-8 8v-8H8z" fill="#ff9a5a"/><path d="M28 28h28v20h-6v8l-8-8H28z" fill="#ffd05a"/><path d="M22 19v7M22 30v0M42 33v7M42 44v0" stroke-width="4"/>'), // prettier-ignore
  feet: svg('<path d="M14 12h12v24c0 4 9 5 9 11 0 5-21 6-21 0z" fill="#a8d8f8"/><path d="M34 12h12v24c0 4 9 5 9 11 0 5-21 6-21 0z" fill="#c8e8ff"/><path d="M18 20v6M38 20v6" stroke="#fff" stroke-width="3"/>'), // prettier-ignore
  spirits: svg('<path d="M26 8h12v12c8 4 9 9 9 15v16c0 4-2 6-6 6H23c-4 0-6-2-6-6V35c0-6 1-11 9-15z" fill="#8ad0a8"/><path d="M18 38h28v11H18z" fill="#f8efd6"/><circle cx="28" cy="29" r="2" fill="#fff"/><circle cx="36" cy="25" r="2" fill="#fff"/><circle cx="33" cy="32" r="1.6" fill="#fff"/>'), // prettier-ignore
  nerve: svg('<path d="M32 8c-8 8 8 12 0 20s8 12 0 28" stroke="#d83a5a" stroke-width="6"/><path d="M32 20l-14-6M32 28l15-5M31 40l-15 5M33 46l14 6" stroke="#d83a5a" stroke-width="4"/>'), // prettier-ignore
  countface: face(`${EYES}<path d="M31 41c-5-3-10-2-15 3 6 1 11 1 15-2 4 3 9 3 15 2-5-5-10-6-15-3z" fill="${INK}"/><path d="M27 50h10"/>`), // prettier-ignore
  whistle: svg('<path d="M10 24h32v8c8-3 14 3 14 11s-6 12-13 12-13-5-13-12v-9H10z" fill="#d9a648"/><circle cx="43" cy="42" r="5" fill="#7a4a12"/><path d="M20 24v-6h8v6"/>'), // prettier-ignore
  thread: svg('<rect x="16" y="8" width="32" height="8" rx="3" fill="#c89a5a"/><rect x="16" y="48" width="32" height="8" rx="3" fill="#c89a5a"/><rect x="20" y="16" width="24" height="32" fill="#ffd040"/><path d="M20 23l24-4M20 30l24-4M20 37l24-4M20 44l24-4" stroke="#c88a1a"/><path d="M44 42c12 2 2 12 14 14" stroke="#e8b020"/>'), // prettier-ignore
  rope: svg('<ellipse cx="32" cy="34" rx="22" ry="18" stroke="#c8a060" stroke-width="7"/><ellipse cx="32" cy="34" rx="12" ry="9" stroke="#b08848" stroke-width="6"/><path d="M50 44l8 12" stroke="#c8a060" stroke-width="6"/>'), // prettier-ignore
  benefit: svg('<path d="M22 24c0-16 21-16 21-2 0 10-11 9-11 20" stroke="#3f8a5a" stroke-width="7"/><circle cx="32" cy="54" r="4.5" fill="#3f8a5a" stroke="none"/>'), // prettier-ignore
  alarm: svg('<circle cx="32" cy="37" r="19" fill="#f8efd6"/><path d="M12 22c0-8 8-12 13-8zM52 22c0-8-8-12-13-8z" fill="#d83a3a"/><path d="M32 26v11l7 4M19 53l-5 5M45 53l5 5"/>'), // prettier-ignore
  tired: jar("#c8a060", '<path d="M22 39q3 3 6 0M36 39q3 3 6 0M27 47q5 3 10 0"/><path d="M42 28h6l-6 6h6" stroke-width="2"/>'), // prettier-ignore
  openmind: svg('<path d="M14 40c0-14 8-20 18-20s18 6 18 20l-6 14H22z" fill="#f0cfa8"/><path d="M12 22c4-14 36-14 40 0" fill="#7a4a2c"/><path d="M26 16l-4-9M32 14V4M38 16l4-9" stroke="#e8b020" stroke-width="3"/><path d="M26 38v3M38 38v3" stroke-width="4"/>'), // prettier-ignore
  heart: svg(`<path d="${heart}" fill="#d83a4a"/><path d="M20 25c1-3 4-4 6-3" stroke="#fff"/>`),
  penny: svg('<circle cx="32" cy="32" r="21" fill="#d8894a"/><circle cx="32" cy="32" r="15" stroke-width="1.6"/><path d="M32 23v18M28 27l4-4"/>'), // prettier-ignore
  place: svg('<circle cx="14" cy="22" r="6" fill="#c8b890"/><path d="M6 50c0-14 16-14 16 0z" fill="#c8b890"/><circle cx="50" cy="22" r="6" fill="#c8b890"/><path d="M42 50c0-14 16-14 16 0z" fill="#c8b890"/><path d="M32 12v24M25 30l7 8 7-8" stroke="#d83a3a" stroke-width="4"/><path d="M25 50h14" stroke-width="4" stroke="#d83a3a"/>'), // prettier-ignore
  form: note('<path d="M22 24h12M22 32h20M22 40h20M22 48h14" stroke-width="2"/><circle cx="43" cy="49" r="6" fill="#d83a3a"/>'), // prettier-ignore
  hint: jar("#9af0d8", '<circle cx="32" cy="42" r="5" fill="#fff" stroke="none"/>', "#c8433a"),
  journal: svg('<path d="M14 9h32c3 0 5 2 5 5v36c0 3-2 5-5 5H14z" fill="#8a3a2a"/><path d="M14 9v46M21 9v46" /><rect x="27" y="18" width="17" height="11" rx="2" fill="#f8efd6"/>'), // prettier-ignore
  show: svg('<path d="M6 32c12-20 40-20 52 0-12 20-40 20-52 0z" fill="#f8efd6"/><circle cx="32" cy="32" r="9" fill="#3f7a80"/><circle cx="35" cy="29" r="2.4" fill="#fff" stroke="none"/>'), // prettier-ignore
  menu: svg('<path d="M14 20h36M14 32h36M14 44h36" stroke-width="5"/>'),
  look: svg('<path d="M6 32c12-20 40-20 52 0-12 20-40 20-52 0z" fill="#f8efd6"/><circle cx="32" cy="32" r="9" fill="#3f7a80"/><circle cx="35" cy="29" r="2.4" fill="#fff" stroke="none"/>'), // prettier-ignore
  use: svg('<path d="M22 56c-6-8-12-14-10-18s7-1 10 3V14c0-6 8-6 8 0v16c2-4 8-3 8 1 2-3 8-2 8 2 3-2 7 0 7 4 0 10-1 14-5 19z" fill="#f0cfa8"/>'), // prettier-ignore
  talk: svg(
    '<path d="M8 12h48v32H32L18 56V44H8z" fill="#f8efd6"/><path d="M18 24h28M18 33h18" stroke-width="4"/>',
  ),
  take: svg('<path d="M12 26h40l-4 30H16z" fill="#8a5a34"/><path d="M22 26c0-20 20-20 20 0" stroke-width="4"/><path d="M12 36h40"/>'), // prettier-ignore
  give: svg('<path d="M8 28l12-14h30v28H20z" fill="#f4dca8"/><circle cx="20" cy="28" r="3" fill="#fff"/><path d="M28 24h14M28 32h10"/><path d="M20 28C6 34 8 50 14 58"/>'), // prettier-ignore
  go: svg('<path d="M12 32h38M36 16l16 16-16 16" stroke-width="7"/>'),
  marble: svg('<circle cx="32" cy="32" r="20" fill="#7ad0e8"/><path d="M18 40c8-16 20-18 28-18-4 14-14 22-28 18z" fill="#e85a7a" stroke="none"/><circle cx="25" cy="24" r="3.5" fill="#fff" stroke="none"/>'), // prettier-ignore
};
export const icon = (name: string): HTMLElement => {
  const out = document.createElement("span");
  out.className = "icon";
  out.innerHTML = ICONS[name] ?? ICONS["jar"]!;
  return out;
};
/** The logo: a luggage tag that somebody has lost its case from. */
export const TAG = `<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M30 6h80q5 0 5 5v58q0 5-5 5H30L6 40z" fill="#e0b050" stroke="#3a2430" stroke-width="3" stroke-linejoin="round"/><path d="M44 28h50M44 42h36" stroke="#3a2430" stroke-width="4" opacity=".55"/><circle cx="25" cy="40" r="6" fill="#c8433a" stroke="#3a2430" stroke-width="3"/><path d="M25 40C8 52-2 50 2 72" fill="none" stroke="#3a2430" stroke-width="2.5"/></svg>`; // prettier-ignore

const GLOW = ["#ff5a3a", "#ffb840", "#54c86a", "#5a8aff"];
const LID = ["#c8925a", "#e8b848", "#b03038"];
/** A jar of a case: everything that can be said about it can be seen. */
export function drawJar(j: Jar): string {
  const k = [0.72, 0.87, 1][j.size]!;
  const lid = [
    `<path d="M38 26l3-13h18l3 13z" fill="${LID[0]}"/>`,
    `<rect x="28" y="16" width="44" height="13" rx="3" fill="${LID[1]}"/><path d="M36 17v11M44 17v11M52 17v11M60 17v11" stroke-width="1.4"/>`,
    `<path d="M29 29c-2-9 5-13 21-13s23 4 21 13c-2 9-4 1-7 5s-5-4-9 0-7-3-10 0-7 1-9-1-5 3-7-4z" fill="${LID[2]}"/>`,
  ][j.lid]!;
  const body = `<path d="M31 29c-8 4-10 10-10 17v43c0 9 5 14 13 14h32c8 0 13-5 13-14V46c0-7-2-13-10-17z" fill="#e8f2f0"/><ellipse cx="50" cy="70" rx="22" ry="25" fill="${GLOW[j.colour]}" stroke="none"/><ellipse cx="50" cy="72" rx="11" ry="14" fill="#fff" opacity=".35" stroke="none"/><path d="M29 45v26" stroke="#fff" stroke-width="5"/>`; // prettier-ignore
  const sound = ["", '<g class="hum" stroke-width="3.4"><path d="M85 52q6 7 0 14M94 46q10 13 0 26M15 52q-6 7 0 14M6 46q-10 13 0 26"/></g>', '<g stroke-width="3.4"><path d="M86 42l7-7M88 56h10M86 70l7 7M14 42l-7-7M12 56H2M14 70l-7 7"/></g>', '<g fill="#3a2430" stroke="none"><circle cx="87" cy="47" r="3"/><circle cx="94" cy="39" r="2.4"/><circle cx="100" cy="32" r="1.8"/><circle cx="90" cy="60" r="3"/><circle cx="98" cy="58" r="2.4"/></g>'][j.sound]!; // prettier-ignore
  const warmth = ['<g stroke="#5aa8e8" stroke-width="3.6"><path d="M38 106v9M50 106v14M62 106v8"/></g><path d="M22 80l8 6-9 8zM78 84l-8 5 9 6z" fill="#c8ecff" stroke="#5aa8e8" stroke-width="2"/>', "", '<g stroke="#e8753a" stroke-width="3.4"><path d="M38 10q-5-6 0-11M50 9q-5-6 0-11M62 10q-5-6 0-11"/></g>'][j.warmth]!; // prettier-ignore
  return `<svg viewBox="-6 -6 112 130" aria-hidden="true" class="${["", "hums", "rattles", "whispers"][j.sound]}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(${50 - 50 * k} ${104 - 104 * k}) scale(${k})">${body}${lid}${sound}${warmth}</g></svg>`; // prettier-ignore
}
