/** Pictures to keep: small ones stay in the browser, twelve at most; a large one goes to wherever one saves it. */
const KEY = "slowacre.cards";
export const MOST = 12;
export interface Card {
  picture: string;
  title: string;
  day: number;
}
/** Read back as if a stranger had written it: only a small JPEG is a picture. */
export function parseCards(json: string | null): Card[] {
  let raw: unknown;
  try {
    raw = JSON.parse(json ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MOST)
    .filter((c): c is Card => {
      if (typeof c !== "object" || c === null) return false;
      const { picture, title, day } = c as Record<string, unknown>;
      return typeof picture === "string" && picture.length < 400_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(picture) && typeof title === "string" && Number.isInteger(day) && (day as number) > 0; // prettier-ignore
    })
    .map(({ picture, title, day }) => ({ picture, title: title.slice(0, 80), day }));
}
export function loadCards(): Card[] {
  try {
    return parseCards(localStorage.getItem(KEY));
  } catch {
    return [];
  }
}
/** False when there is no room for it. */
export function saveCards(cards: readonly Card[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(cards));
    return true;
  } catch {
    return false;
  }
}
/** The canvas as it has just been drawn, as a card with a white edge. Only in the task of the render. */
export function develop(
  view: HTMLCanvasElement,
  title: string,
  day: number,
  wide: number,
): HTMLCanvasElement {
  // prettier-ignore
  const card = document.createElement("canvas");
  const edge = Math.round(wide * 0.03);
  const foot = Math.round(wide * 0.075);
  const high = Math.round((wide - 2 * edge) * 0.6);
  card.width = wide;
  card.height = high + edge + foot;
  const g = card.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#f8f1de";
  g.fillRect(0, 0, card.width, card.height);
  // The middle of the picture, whatever shape the window has.
  const shape = (wide - 2 * edge) / high;
  const [vw, vh] = [view.width, view.height];
  const [sw, sh] = vw / vh > shape ? [vh * shape, vh] : [vw, vw / shape];
  g.drawImage(view, (vw - sw) / 2, (vh - sh) / 2, sw, sh, edge, edge, wide - 2 * edge, high);
  g.fillStyle = "#3a2a1c";
  g.textBaseline = "middle";
  g.font = `italic ${Math.round(foot * 0.46)}px Georgia, serif`;
  g.fillText(title, edge * 1.3, high + edge + foot * 0.5, wide * 0.68);
  g.textAlign = "right";
  g.font = `${Math.round(foot * 0.34)}px Georgia, serif`;
  g.fillStyle = "#b5502f";
  g.fillText(`Slowacre · Day ${day}`, wide - edge * 1.3, high + edge + foot * 0.5);
  return card;
}
export function download(card: HTMLCanvasElement, name: string): void {
  card.toBlob(
    (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    },
    "image/jpeg",
    0.92,
  );
}
