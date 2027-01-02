/** Small pictures for the page: each thing in a few lines. */
import type { Item } from "../core/goods";

const svg = (body: string, box = "0 0 32 32"): SVGSVGElement => {
  const holder = document.createElement("div");
  holder.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
  return holder.firstElementChild as SVGSVGElement;
};
const INK = 'stroke="#3a2a1c" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
const leafs = (c: string): string => `<path d="M16 13C15 7 11 4 7 4c0 5 4 8 9 9Zm0 0c0-6 3-10 8-11 1 5-3 9-8 11Z" fill="${c}" ${INK}/>`; // prettier-ignore
/** A shape for each kind of thing, `a` its colour, `b` a second one. */
const SHAPES = {
  root: (a: string, b: string) => `${leafs(b)}<path d="M8 17c0-5 16-5 16 0 0 6-5 9-8 13-3-4-8-7-8-13Z" fill="${a}" ${INK}/><path d="M11 18c3 1 5 1 8 0" fill="none" ${INK}/>`, // prettier-ignore
  leaf: (a: string, b: string) => `<path d="M16 29C5 25 4 12 7 4c5 1 8 4 9 8 1-4 4-7 9-8 3 8 2 21-9 25Z" fill="${a}" ${INK}/><path d="M16 28V12M16 19l-5-5M16 19l5-5M16 24l-6-5M16 24l6-5" stroke="${b}" stroke-width="1.5" fill="none"/>`, // prettier-ignore
  pod: (a: string, b: string) => `<path d="M6 7c2 12 9 19 20 19C27 14 18 6 6 7Z" fill="${a}" ${INK}/><circle cx="13" cy="13" r="3" fill="${b}"/><circle cx="18" cy="17" r="3" fill="${b}"/><circle cx="22.500" cy="22" r="2.400" fill="${b}"/>`, // prettier-ignore
  ear: (a: string, b: string) => `<path d="M16 30V14" ${INK}/><path d="M16 3c4 3 4 6 0 9-4-3-4-6 0-9ZM16 14c1-5 4-6 7-5 0 4-3 6-7 5ZM16 14c-1-5-4-6-7-5 0 4 3 6 7 5ZM16 21c1-5 4-6 7-5 0 4-3 6-7 5ZM16 21c-1-5-4-6-7-5 0 4 3 6 7 5Z" fill="${a}" ${INK}/><path d="M16 27c4 0 6-1 8-4" stroke="${b}" stroke-width="2" fill="none"/>`, // prettier-ignore
  stalk: (a: string, b: string) => `<path d="M12 13C9 9 8 6 5 4M16 12V3M20 13c3-4 4-7 7-9" stroke="${b}" stroke-width="4" stroke-linecap="round"/><path d="M12 12h8l1 14c0 4-10 4-10 0Z" fill="${a}" ${INK}/>`, // prettier-ignore
  gourd: (a: string, b: string) => `<path d="M16 8c1-3 3-4 5-4" fill="none" ${INK}/><path d="M16 8c-12-3-15 6-12 13 3 9 21 9 24 0C31 14 28 5 16 8Z" fill="${a}" ${INK}/><path d="M16 9c-5 5-5 13 0 18 5-5 5-13 0-18Z" fill="${b}" opacity=".6"/>`, // prettier-ignore
  lamp: (a: string, b: string) => `<path d="M16 3v4c-4 2-2 5-4 8-6 3-7 14 4 14s10-11 4-14c-2-3 0-6-4-8" fill="${a}" ${INK}/><circle cx="16" cy="21" r="3.500" fill="${b}"/>`, // prettier-ignore
  berry: (a: string, b: string) => `${leafs(b)}<circle cx="11" cy="20" r="7" fill="${a}" ${INK}/><circle cx="21" cy="21" r="7" fill="${a}" ${INK}/><path d="M8 18c0-1 1-2 2-2" stroke="#fff" stroke-width="1.500" opacity=".7"/>`, // prettier-ignore
  apple: (a: string, b: string) => `<path d="M16 10c0-3 1-5 3-7" fill="none" ${INK}/><path d="M16 10c-9-4-13 4-10 12 2 6 6 8 10 6 4 2 8 0 10-6 3-8-1-16-10-12Z" fill="${a}" ${INK}/><path d="M19 7c2-3 5-3 7-2-1 3-4 4-7 2Z" fill="${b}" ${INK}/>`, // prettier-ignore
  fish: (a: string, b: string) => `<path d="M3 16C8 6 19 7 24 15l6-5v13l-6-5C19 26 8 26 3 16Z" fill="${a}" ${INK}/><path d="M13 9c-2 5-2 9 0 14" stroke="${b}" stroke-width="2" fill="none"/><circle cx="8.500" cy="14.500" r="1.500" fill="#3a2a1c"/>`, // prettier-ignore
  eel: (a: string, b: string) => `<path d="M4 22c4-9 8 3 12-5S26 6 28 9" stroke="#3a2a1c" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M4 22c4-9 8 3 12-5S26 6 28 9" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="27.500" cy="8.500" r="1.200" fill="${b}"/>`, // prettier-ignore
  box: (a: string, b: string) => `<path d="M5 12h22l-2 15H7Z" fill="${a}" ${INK}/><path d="M9 12c0-10 14-10 14 0" fill="none" ${INK}/><path d="M6 18h20" stroke="${b}" stroke-width="3"/>`, // prettier-ignore
  boot: (a: string, b: string) => `<path d="M10 4h9v14c7 1 10 3 10 9H10Z" fill="${a}" ${INK}/><path d="M10 9h9M10 24h19" stroke="${b}" stroke-width="2"/>`, // prettier-ignore
  hat: (a: string, b: string) => `<path d="M9 20C9 6 23 6 23 20c5 0 7 2 7 4 0 3-28 3-28 0 0-2 2-4 7-4Z" fill="${a}" ${INK}/><path d="M9 18c4 2 10 2 14 0" stroke="${b}" stroke-width="3" fill="none"/>`, // prettier-ignore
  kite: (a: string, b: string) => `<path d="M17 2 27 12 15 22 7 9Z" fill="${a}" ${INK}/><path d="M17 2 15 22M7 9l20 3" stroke="${b}" stroke-width="1.500"/><path d="M15 22c-6 1 0 5-5 8" fill="none" ${INK}/>`, // prettier-ignore
  stone: (a: string, b: string) => `<path d="M5 20 9 9l9-4 9 7 1 9-8 6H9Z" fill="${a}" ${INK}/><path d="m9 9 6 6 12-3M15 15l-1 12" stroke="${b}" stroke-width="1.500" fill="none"/>`, // prettier-ignore
  round: (a: string, b: string) => `<circle cx="16" cy="16" r="11.500" fill="${a}" ${INK}/><path d="M10 14c1-3 3-5 6-5" stroke="${b}" stroke-width="2.500" fill="none" stroke-linecap="round"/>`, // prettier-ignore
  flower: (a: string, b: string) => `<g fill="${a}" ${INK}><circle cx="16" cy="8" r="5"/><circle cx="24" cy="14" r="5"/><circle cx="21" cy="23" r="5"/><circle cx="11" cy="23" r="5"/><circle cx="8" cy="14" r="5"/></g><circle cx="16" cy="17" r="4" fill="${b}"/>`, // prettier-ignore
  feather: (a: string, b: string) => `<path d="M5 28C6 14 14 4 28 4c0 13-8 20-18 19Z" fill="${a}" ${INK}/><path d="M4 29 21 11" stroke="${b}" stroke-width="1.500"/>`, // prettier-ignore
  mushroom: (a: string, b: string) => `<path d="M12 17h8l1 10c0 3-10 3-10 0Z" fill="#f2e6cc" ${INK}/><path d="M3 18C4 2 28 2 29 18c-7 3-19 3-26 0Z" fill="${a}" ${INK}/><circle cx="12" cy="11" r="2" fill="${b}"/><circle cx="20" cy="13" r="2.500" fill="${b}"/>`, // prettier-ignore
  flute: (a: string, b: string) => `<path d="M4 24 25 4l4 4L8 28Z" fill="${a}" ${INK}/><path d="m12 20 .1.100M16 16l.1.100M20 12l.1.100" stroke="${b}" stroke-width="3" stroke-linecap="round"/>`, // prettier-ignore
  jar: (a: string, b: string) => `<path d="M9 9h14c3 3 3 5 3 9 0 9-2 11-10 11S6 27 6 18c0-4 0-6 3-9Z" fill="${a}" ${INK}/><path d="M9 4h14v5H9Z" fill="${b}" ${INK}/>`, // prettier-ignore
  egg: (a: string, b: string) => `<path d="M16 4c6 0 10 9 10 15 0 5-4 9-10 9S6 24 6 19C6 13 10 4 16 4Z" fill="${a}" ${INK}/><path d="M11 13c1-2 2-3 3-3" stroke="${b}" stroke-width="2" stroke-linecap="round"/>`, // prettier-ignore
  bowl: (a: string, b: string) => `<path d="M11 9c-2-3 2-3 0-6M17 9c-2-3 2-3 0-6M23 9c-2-3 2-3 0-6" fill="none" stroke="#a08a6a" stroke-width="1.500"/><ellipse cx="16" cy="15" rx="13" ry="4" fill="${a}" ${INK}/><path d="M3 15c0 8 5 14 13 14s13-6 13-14c-5 5-21 5-26 0Z" fill="${b}" ${INK}/>`, // prettier-ignore
  pie: (a: string, b: string) => `<path d="M4 16C5 5 27 5 28 16Z" fill="${a}" ${INK}/><path d="M3 16h26l-3 11H6Z" fill="${b}" ${INK}/><path d="m11 12 2-3M16 12V8M21 12l-2-3" ${INK}/>`, // prettier-ignore
  loaf: (a: string, b: string) => `<path d="M4 25C1 10 9 7 16 7s15 3 12 18Z" fill="${a}" ${INK}/><path d="m10 11 3 5M15 10l3 5M20 11l3 5" stroke="${b}" stroke-width="2.200" stroke-linecap="round"/>`, // prettier-ignore
} as const;
const LOOKS: Readonly<Record<Item, readonly [keyof typeof SHAPES, string, string]>> = {
  marshbeet: ["root", "#8d2550", "#6a8f45"],
  paperleaf: ["leaf", "#dfe0a4", "#9aa860"],
  frostick: ["root", "#e4eef5", "#7fb8bc"],
  tumblepea: ["pod", "#a5b84f", "#e3cd55"],
  bellroot: ["root", "#cf9d43", "#5c8a5c"],
  grannybean: ["pod", "#c23b3b", "#f0c9a0"],
  hushwheat: ["ear", "#e6bd58", "#8da04c"],
  moonleek: ["stalk", "#f3f5ee", "#6b92b4"],
  embersquash: ["gourd", "#e0591f", "#f79a3c"],
  lampgourd: ["lamp", "#e9a83a", "#fff0b0"],
  saltmelon: ["gourd", "#bfe0d2", "#8cc4b0"],
  thornplum: ["berry", "#6a3590", "#4d7a50"],
  goosequill: ["feather", "#f7f3e6", "#a89a80"],
  samphire: ["ear", "#6bb077", "#4d8a5a"],
  boglight: ["jar", "#a9f0b4", "#7a8a6a"],
  hatcap: ["mushroom", "#a5603a", "#f6ead0"],
  birchbark: ["loaf", "#f3ecdc", "#5b4a3a"],
  amberdrop: ["round", "#e0902a", "#ffe0a0"],
  redclay: ["stone", "#b8512f", "#8a3520"],
  sunstone: ["stone", "#f0b040", "#c77f1c"],
  bonewhistle: ["flute", "#ebe1cb", "#5a4636"],
  snowrose: ["flower", "#f6f6ff", "#e8c550"],
  pinecone: ["lamp", "#96653c", "#6a4326"],
  icelens: ["round", "#c2e4f6", "#ffffff"],
  reedflute: ["flute", "#cdb068", "#5a4636"],
  mothwing: ["feather", "#d6c4ee", "#8a76b0"],
  stillwater: ["jar", "#5a9fb4", "#b08a5a"],
  windfall: ["apple", "#cf4632", "#6f9a48"],
  blossom: ["flower", "#f7cad9", "#f0dc90"],
  seaglass: ["stone", "#74cdb0", "#4a9c86"],
  mudperch: ["fish", "#9a8a5c", "#6f6240"],
  gentleel: ["eel", "#6a7a5a", "#1c1510"],
  ferrybell: ["boot", "#7a5a3c", "#4d3826"],
  hat: ["hat", "#5a6a7a", "#c9a24a"],
  leaffish: ["fish", "#dba53a", "#b07a24"],
  kettle: ["box", "#8a5f4a", "#c9a24a"],
  tumbleweed: ["round", "#c4a266", "#8a6c3c"],
  sandskate: ["kite", "#d9b483", "#a5794a"],
  kite: ["kite", "#d9532e", "#f4e2b8"],
  mitten: ["boot", "#b5404a", "#f4ead6"],
  snowchar: ["fish", "#c4dbe8", "#7fa3ba"],
  sledge: ["box", "#a8744a", "#c23b3b"],
  lampfish: ["fish", "#f2c04e", "#fff0b0"],
  mirrorcarp: ["fish", "#a8bcc6", "#eef6fa"],
  moonlet: ["round", "#eef0dc", "#ffffff"],
  mackerel: ["fish", "#5f8ca6", "#2f5268"],
  appleray: ["kite", "#d46a5a", "#8fae5a"],
  bottle: ["jar", "#7fb594", "#b08a5a"],
  honey: ["jar", "#eba52e", "#f6e6be"],
  egg: ["egg", "#bcd9dc", "#ffffff"],
  quince: ["apple", "#e8c545", "#7a9a48"],
  beetsoup: ["bowl", "#a32a50", "#e6dcc4"],
  leafrolls: ["loaf", "#cdd58a", "#8a9a50"],
  peapot: ["bowl", "#c4c050", "#6a8a94"],
  frostsalad: ["bowl", "#d9e8d4", "#9ab8c4"],
  beanstew: ["bowl", "#b04a32", "#d9b27a"],
  hushbread: ["loaf", "#d9a052", "#a86f2c"],
  fishpie: ["pie", "#e3b568", "#8aa0a8"],
  bellglaze: ["bowl", "#e0a540", "#b0663a"],
  leektart: ["pie", "#cfd9a8", "#d0a060"],
  squashpan: ["bowl", "#e8702a", "#4a4440"],
  gourdsoup: ["bowl", "#f2c04e", "#5a7a8a"],
  quincejam: ["jar", "#e3a83a", "#c9564a"],
  meloncup: ["bowl", "#d2eadd", "#c98a9a"],
  plumcake: ["pie", "#7a4696", "#e0b878"],
};
export const icon = (item: Item): SVGSVGElement => {
  const [shape, a, b] = LOOKS[item];
  const it = svg(SHAPES[shape](a, b));
  it.classList.add("icon");
  return it;
};
const OTHERS = {
  button: `<circle cx="16" cy="16" r="12" fill="#d98a3a" ${INK}/><circle cx="16" cy="16" r="8" fill="none" stroke="#a5622a" stroke-width="1.500"/><g fill="#5a3418"><circle cx="13" cy="13" r="1.700"/><circle cx="19" cy="13" r="1.700"/><circle cx="13" cy="19" r="1.700"/><circle cx="19" cy="19" r="1.700"/></g>`, // prettier-ignore
  board: `<path d="M3 20 24 7l5 5L8 26Z" fill="#c99a5e" ${INK}/><path d="m9 20 14-9" stroke="#8a6236" stroke-width="1.500"/>`, // prettier-ignore
  can: `<path d="M8 12h13v14H8Z" fill="#5f9a9a" ${INK}/><path d="M21 21 28 9M26 7l5 3" fill="none" ${INK}/><path d="M9 12c0-8 11-8 11 0" fill="none" ${INK}/>`, // prettier-ignore
  sun: `<circle cx="16" cy="16" r="6" fill="#f2b83a" ${INK}/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M7 25l3-3" ${INK}/>`, // prettier-ignore
  moon: `<path d="M21 4C9 4 5 14 10 21c4 6 13 7 17 1-9 1-13-9-6-18Z" fill="#f0e6c0" ${INK}/>`,
  rain: `<path d="M8 18c-6 0-6-8 0-8 1-7 13-7 14 0 7 0 7 8 1 8Z" fill="#cfd9de" ${INK}/><path d="m10 22-2 5M16 22l-2 5M22 22l-2 5" stroke="#4f86a8" stroke-width="2.200" stroke-linecap="round"/>`, // prettier-ignore
  mist: `<path d="M4 10h20M8 16h20M4 22h20" stroke="#8a97a0" stroke-width="3.200" stroke-linecap="round"/>`, // prettier-ignore
  heart: `<path d="M16 28C2 18 4 6 11 6c3 0 4 2 5 4 1-2 2-4 5-4 7 0 9 12-5 22Z" fill="#c9503c" ${INK}/>`, // prettier-ignore
  pause: `<path d="M10 6v20M22 6v20" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`, // prettier-ignore
  book: `<path d="M4 6c5-2 9-1 12 2 3-3 7-4 12-2v19c-5-2-9-1-12 2-3-3-7-4-12-2Z" fill="#f6ecd4" ${INK}/><path d="M16 8v19" ${INK}/>`, // prettier-ignore
  camera: `<path d="M4 10h6l2-4h8l2 4h6v16H4Z" fill="#c9a26a" ${INK}/><circle cx="16" cy="17" r="5" fill="#46606a" ${INK}/>`, // prettier-ignore
} as const;
export const sign = (name: keyof typeof OTHERS): SVGSVGElement => {
  const it = svg(OTHERS[name]);
  it.classList.add("icon");
  return it;
};
/** Marrow from behind, for what she leans to. */
export function balance(): SVGSVGElement {
  const it = svg(
    `<path d="M14 40v-9M66 40v-9" stroke="#6a6248" stroke-width="9" stroke-linecap="round"/><g class="tilt"><path d="M4 31C6 6 74 6 76 31c-10 6-62 6-72 0Z" fill="#7a6038" ${INK}/><path d="M12 24C20 9 60 9 68 24c-8 3-48 3-56 0Z" fill="#7da04a"/><path d="M36 15v-7l5-4 5 4v7Z" fill="#c9583a" ${INK}/></g><path d="M2 43h76" stroke="#3a2a1c" stroke-width="1.500" opacity=".5"/>`,
    "0 0 80 46",
  );
  it.classList.add("balance");
  return it;
}
