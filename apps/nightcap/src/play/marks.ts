/** Small pictures for buttons, as paths in a square of 24. */
const PATHS = {
  bed: "M3 6v12h2v-2h14v2h2v-6a3 3 0 0 0-3-3h-7v4H5V6zM6 9.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0",
  awake: "M11 3h2l-.4 11h-1.2zM12 16.5a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4",
  plan: "M7 4h10v2c0 3-2 4.500-3.500 6 1.500 1.500 3.500 3 3.500 6v2H7v-2c0-3 2-4.500 3.500-6C9 10.500 7 9 7 6z",
  slow: "M8 5l10 7-10 7zM4 5h2v14H4z",
  fast: "M3 5l9 7-9 7zM12 5l9 7-9 7z",
  back: "M12 4a8 8 0 1 1-7.600 5.500l2.100.8A5.800 5.800 0 1 0 12 6.300V10L6 5.500 12 1z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  take: "M5.600 4.200 12 10.600l6.400-6.400 1.400 1.400L13.400 12l6.400 6.400-1.400 1.400L12 13.400l-6.400 6.400-1.400-1.400 6.400-6.400-6.400-6.400z",
  whole: "M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z",
  give: "M12 3l7 8h-4v9H9v-9H5z",
  again: "M5 4h3v16H5zM20 4v16L9 12z",
} as const;
export type Mark = keyof typeof PATHS;
export function sign(mark: Mark, size = 22): HTMLElement {
  const box = document.createElement("i");
  box.className = "sign";
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${PATHS[mark]}"/></svg>`;
  return box;
}
