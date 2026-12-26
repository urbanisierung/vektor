/** Pictures instead of words. 64 x 64, drawn as if cut from coloured paper. */
import type { Who, Wish } from "../core/passengers";

const svg = (body: string): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
const INK = "#3b2f2a";

const MINI: Readonly<Record<Who, string>> = {
  bear: '<circle cx="8" cy="6" r="4" fill="#a8703f"/><circle cx="20" cy="6" r="4" fill="#a8703f"/><circle cx="14" cy="13" r="10" fill="#b97f4b"/><ellipse cx="14" cy="17" rx="5" ry="3.6" fill="#ecd3ab"/><circle cx="10" cy="11" r="1.4"/><circle cx="18" cy="11" r="1.4"/><circle cx="14" cy="15.4" r="1.5"/>',
  frog: '<ellipse cx="14" cy="16" rx="11" ry="8" fill="#5da957"/><circle cx="8" cy="8" r="4.6" fill="#5da957"/><circle cx="20" cy="8" r="4.6" fill="#5da957"/><circle cx="8" cy="8" r="2.8" fill="#fff"/><circle cx="20" cy="8" r="2.8" fill="#fff"/><circle cx="8.4" cy="8.4" r="1.3"/><circle cx="19.6" cy="8.4" r="1.3"/><path d="M7 17q7 4 14 0" fill="none" stroke="#2f5d2c" stroke-width="1.4"/>',
  bird: '<path d="M2 16 12 12 16 2l3 8 7-2-6 7-3 8z" fill="#6f9fc6"/><path d="m12 12 4-10 3 8z" fill="#f5efe2"/>',
  sock: '<path d="M9 2h9v13l6 4q3 3-1 5H13q-4-1-4-6z" fill="#f2e6cc"/><path d="M9 2h9v4H9zM9 10h9v3H9zM20 17l4 2q3 3-1 5h-4z" fill="#c84c3c"/>',
  owl: '<path d="M4 3l5 3h10l5-3v13q-1 9-10 9T4 16z" fill="#8d6243"/><circle cx="9.6" cy="11" r="4.6" fill="#f5e6c6"/><circle cx="18.4" cy="11" r="4.6" fill="#f5e6c6"/><circle cx="9.6" cy="11" r="2"/><circle cx="18.4" cy="11" r="2"/><path d="m12 14 4 0-2 4z" fill="#e9ae3a"/>',
  snail:
    '<path d="M1 22q14 3 25 0l0-10-3 0-1 6H3z" fill="#dcb970"/><circle cx="12" cy="14" r="8" fill="#6a9c97"/><path d="M12 14m-4 0a4 4 0 1 1 4 4" fill="none" stroke="#e9dcc0" stroke-width="1.8"/><path d="m24 12-1-6m3 6 2-5" stroke="#dcb970" stroke-width="1.6"/>',
};
/** Somebody small in the corner of a wish. */
const who = (w: Who): string => `<g transform="translate(-3 37) scale(.92)">${MINI[w]}</g>`;

const WISHES: Readonly<Record<Wish, string>> = {
  honey: `<path d="M4 8h56v7H4z" fill="#d8b98c"/><path d="M4 15h56v3H4z" fill="#33426a"/><g transform="translate(26 21)"><path d="M4 9h24q5 9 0 22-12 5-24 0-5-13 0-22z" fill="#efe2c8"/><path d="M4 9h24l1 4q-2 8-5 2-3 10-6 1-4 7-6 0-6 5-9-3z" fill="#eda92c"/><rect x="3" y="5" width="26" height="6" rx="3" fill="#f4b73e"/></g>`,
  water: `<g transform="translate(18 6)"><path d="M3 6h38l-5 44H8z" fill="#eaf6f8" stroke="#9cc4cf" stroke-width="2.4"/><path d="M5.4 22q8-5 17 0t16.4 0L36 48.600H8.300z" fill="#7cc3da"/><path d="M12 13l2 22" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>`,
  high: `<path d="M24 24h36v5H24zM28 29h4v33h-4zM52 29h4v33h-4zM28 44h28v4H28z" fill="#c99a63"/><path d="M42 1l2.7 6 6.5.6-5 4.3 1.6 6.400L42 15l-5.8 3.3 1.6-6.4-5-4.3 6.5-.6z" fill="#f0b93c"/>`,
  curtain: `<path d="M24 5h37v3H24z" fill="#8a5c3c"/><path d="M27 8h32v50q-3 3-5.3 0-3 3-5.3 0-3 3-5.4 0-3 3-5.3 0-3 3-5.3 0-3 3-5.4 0z" fill="#e7c493"/><path d="M32.3 8v50M37.6 8v50M43 8v50M48.3 8v50M53.7 8v50" stroke="#cfa56d" stroke-width="1.6"/><path d="M50 40h7v10l5 3q2 2-1 4h-8q-3-1-3-5z" fill="#f2e6cc" stroke="#c84c3c" stroke-width="2"/>`,
  box: `<path d="M24 28h36v32H24z" fill="#d6a76c"/><path d="M24 38h36M24 49h36" stroke="#b27f47" stroke-width="2"/><circle cx="35" cy="22" r="8" fill="#e9ae3a"/><path d="m44 28 7-14 7 14z" fill="#4d7ea5"/><path d="m42 36 2 4 4.5.4-3.4 3 1 4.3-4.1-2.3-4.1 2.3 1-4.3-3.4-3 4.5-.4z" fill="#f0b93c"/>`,
  night: `<rect x="4" y="3" width="56" height="56" rx="13" fill="#33426a"/><path d="M41 12a16 16 0 1 0 9 24 13 13 0 0 1-9-24z" fill="#f6dc8a"/><circle cx="52" cy="15" r="2" fill="#fff"/><circle cx="17" cy="15" r="1.7" fill="#fff"/><circle cx="50" cy="47" r="1.6" fill="#fff"/>`,
  ride: `<g transform="translate(20 8)"><rect x="4" y="14" width="22" height="13" rx="6" fill="#c8432f"/><rect x="24" y="4" width="14" height="23" rx="2" fill="#33668f"/><path d="M21 2h20v4H21z" fill="#c8432f"/><rect x="28" y="9" width="7" height="7" rx="1" fill="#f3e6cb"/><path d="M8 5h6l-1 9H9z" fill="${INK}"/><circle cx="11" cy="29" r="5" fill="#e9ae3a"/><circle cx="22" cy="29" r="5" fill="#e9ae3a"/><circle cx="33" cy="29" r="5" fill="#e9ae3a"/></g>`,
};
export const wishIcon = (wish: Wish, from: Who): string => svg(WISHES[wish] + who(from));

const TRAIN = (body: string, cab: string): string =>
  `<rect x="8" y="26" width="32" height="17" rx="8" fill="${body}"/><rect x="36" y="13" width="19" height="30" rx="3" fill="${cab}"/><path d="M32 9h27v6H32z" fill="${body}"/><rect x="41" y="20" width="9" height="9" rx="2" fill="#f3e6cb"/><path d="M13 13h9l-2 13h-5z" fill="${INK}"/><path d="M6 43h51v4H6z" fill="#f0d8b4"/><circle cx="16" cy="48" r="7" fill="#e9ae3a"/><circle cx="31" cy="48" r="7" fill="#e9ae3a"/><circle cx="48" cy="48" r="7" fill="#e9ae3a"/>`;

export const ICONS = {
  box: svg(
    `<circle cx="22" cy="21" r="10" fill="#e9ae3a"/><path d="m33 27 9-19 10 19z" fill="#33668f"/><path d="M7 27h50v31H7z" fill="#d9ab71"/><path d="M7 37h50M7 48h50" stroke="#b27f47" stroke-width="2.4"/><path d="M5 25h6v35H5zM53 25h6v35h-6z" fill="#c8432f"/><path d="m32 33 3 6.2 6.8.7-5 4.6 1.4 6.7-6.2-3.5-6.2 3.5 1.4-6.7-5-4.6 6.8-.7z" fill="#f4c24a"/>`,
  ),
  ride: svg(TRAIN("#c8432f", "#33668f")),
  out: svg(
    '<path d="M4 47q28-14 56 0v9H4z" fill="#aab394"/><path d="M10 50q22-10 44 0" fill="none" stroke="#e0b47e" stroke-width="5"/><path d="M32 6v24m-10-9 10 11 10-11" fill="none" stroke="#c8432f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" transform="rotate(180 32 20)"/>',
  ),
  night: svg(
    '<path d="M41 7a25 25 0 1 0 16 37A21 21 0 0 1 41 7z" fill="#f2cd62"/><path d="m50 12 1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.2-3.8 2.2 1-4.2-3.2-2.8 4.2-.4z" fill="#fff6d6"/>',
  ),
  day: svg(
    '<circle cx="32" cy="32" r="13" fill="#f4b93a"/><path d="M32 4v9M32 51v9M4 32h9M51 32h9M12.2 12.200l6.4 6.400M45.4 45.400l6.4 6.400M51.8 12.200l-6.4 6.400M18.6 45.400l-6.4 6.4" stroke="#f4b93a" stroke-width="5.5" stroke-linecap="round"/>',
  ),
  second: svg(TRAIN("#5e8b5a", "#e8d7b2")),
  tidy: svg(
    '<path d="M20 62V38l-7-8q-3-4 1-6 3-1 5 2l5 5V11q0-4 3.5-4t3.5 4v14l1-17q.3-4 3.7-4t3.5 4l-.6 17 3-14q.8-4 4-3.3 3.3.8 2.6 4.600L46 28l4-7q2-3 4.8-1.5 2.6 1.6 1 5L48 45v17z" fill="#f3cfa6" stroke="#b98a5c" stroke-width="2.2" stroke-linejoin="round"/>',
  ),
  finger: svg(
    '<path d="M18 62V46l-9-9q-3-4 1-6.5 3-1.5 6 1l6 5V9q0-5 4.5-5T31 9v19q1-3 4.5-3 3.5.3 4 4 1.3-2.5 4.5-2 3 .8 3.3 4 1.5-2 4.2-1.3 3 1 3 5V48L50 62z" fill="#fbe6cd" stroke="#8a6040" stroke-width="2.4" stroke-linejoin="round"/>',
  ),
  moon: svg(
    '<path d="M41 7a25 25 0 1 0 16 37A21 21 0 0 1 41 7z" fill="#f2cd62"/><path d="M22 34q3 3 6 0M33 38q3 3 6 0" fill="none" stroke="#7a5a1e" stroke-width="2.2" stroke-linecap="round"/><path d="M26 45q4 3 7 1" fill="none" stroke="#7a5a1e" stroke-width="2.2" stroke-linecap="round"/>',
  ),
} as const;
