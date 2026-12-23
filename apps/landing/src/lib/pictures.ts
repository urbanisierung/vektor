/** How the stills are served: AVIF with a WebP fallback, in sizes the build makes. */
export const pictures = { formats: ["avif" as const], fallbackFormat: "webp" as const };

/** A still beside or between text. */
export const wide = {
  ...pictures,
  widths: [640, 960, 1280, 1600],
  sizes: "(min-width: 60rem) 60vw, 100vw",
};

/** A still that fills the window. */
export const full = {
  ...pictures,
  widths: [640, 960, 1280, 1600],
  sizes: "(max-aspect-ratio: 16/9) 178vh, 100vw",
};
