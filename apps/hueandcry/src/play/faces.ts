/** The three on the telephone, cut out of paper. */
import type { Speaker } from "./words";

const FACES: Partial<Record<Speaker, string>> = {
  // A lady with a pencil in her hair and a pearl-grey opinion of everything.
  ottilie: `<rect width="120" height="150" fill="#c9566b"/><path d="M8 150c4-32 26-40 52-40s48 8 52 40z" fill="#7a2f45"/><path d="M50 98h20v18q-10 10-20 0z" fill="#e8b595"/><path d="M30 62c-10-34 12-50 32-50 22 0 38 18 28 50-2 22-10 26-10 26H40s-8-6-10-26z" fill="#f1ece4"/><circle cx="62" cy="14" r="13" fill="#f1ece4"/><path d="M40 52q20-14 40 0v24q-4 26-20 28-16-2-20-28z" fill="#f3c9a8"/><path d="M42 34l52-22 2 5-52 21z" fill="#f2bf27"/><path d="M94 12l8-1-6 6z" fill="#20263f"/><circle cx="50" cy="68" r="9" fill="#fff8" stroke="#20263f" stroke-width="2.500"/><circle cx="71" cy="68" r="9" fill="#fff8" stroke="#20263f" stroke-width="2.500"/><path d="M59 68h3" stroke="#20263f" stroke-width="2.500"/><circle cx="51" cy="68" r="2" fill="#20263f"/><circle cx="70" cy="68" r="2" fill="#20263f"/><path d="M54 90q8 5 14-1" stroke="#a8323f" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M42 118q18 14 38 0" fill="none" stroke="#fff6e4" stroke-width="5" stroke-dasharray="1 7" stroke-linecap="round"/>`,
  // A tenor with a brush for a moustache.
  bruno: `<rect width="120" height="150" fill="#e08a2c"/><path d="M2 150c2-36 26-44 58-44s56 8 58 44z" fill="#b33a2e"/><path d="M46 100h28l-14 22z" fill="#f6ead2"/><path d="M32 40q28-22 56 0v34q-4 32-28 34-24-2-28-34z" fill="#d99b70"/><path d="M28 48q-4-34 32-36 36 2 32 36-6-14-32-15-26 1-32 15z" fill="#2a2320"/><ellipse cx="60" cy="16" rx="34" ry="9" fill="#2f7d4a"/><path d="M27 16q33-20 66 0" fill="#2f7d4a"/><path d="M58 6l4-7 3 7z" fill="#2f7d4a"/><path d="M40 58q8-6 14 0M66 58q8-6 14 0" stroke="#2a2320" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="48" cy="66" r="3" fill="#20263f"/><circle cx="73" cy="66" r="3" fill="#20263f"/><path d="M60 64l5 14h-9z" fill="#c27f55"/><path d="M60 81q-14-7-28 4 10 6 28 2 18 4 28-2-14-11-28-4z" fill="#2a2320"/><path d="M50 92q10 12 20 0z" fill="#6b1f1c"/>`,
  // All that one ever sees of Quill.
  quill: `<rect width="120" height="150" fill="#4f8f8b"/><path d="M10 150c0-44 20-56 50-56s50 12 50 56z" fill="#20303f"/><path d="M30 104l30 24 30-24-8-14H38z" fill="#2b4152"/><path d="M34 48h52v32q-6 24-26 26-20-2-26-26z" fill="#1b2733"/><path d="M12 46q48-18 96 0-48 12-96 0z" fill="#20303f"/><path d="M34 42q4-30 26-30t26 30q-26 8-52 0z" fill="#20303f"/><path d="M34 40q26 8 52 0v5q-26 8-52 0z" fill="#4f8f8b"/><path d="M42 60h13M65 60h13" stroke="#f6ead2" stroke-width="5" stroke-linecap="round"/><path d="M76 50q22 16 8 48" stroke="#f2bf27" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="77" cy="50" r="9" fill="#f2bf27"/><circle cx="82" cy="98" r="9" fill="#f2bf27"/>`,
};
export function face(who: Speaker): HTMLElement | null {
  const inside = FACES[who];
  if (!inside) return null;
  const span = document.createElement("span");
  span.className = "face";
  span.innerHTML = `<svg viewBox="0 0 120 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inside}</svg>`;
  return span;
}
/** A stroke of the brush, full or only its outline. */
export function stroke(done: boolean, i: number): HTMLElement {
  const span = document.createElement("span");
  span.className = `stroke ${done ? "done" : ""}`;
  span.style.setProperty("--i", String(i));
  const d = ["M4 16C20 5 34 22 52 12S82 8 96 15", "M4 13C24 20 40 6 58 14S84 18 96 10", "M4 17C18 8 38 18 54 10S80 17 96 12"][i % 3]!; // prettier-ignore
  span.innerHTML = `<svg viewBox="0 0 100 28" aria-hidden="true"><path d="${d}" class="bed"/><path d="${d}" class="ink" pathLength="1"/></svg>`;
  return span;
}
