/**
 * What differs on phones and tablets, and what a game on the home screen needs. No imports:
 * `scripts/game.mjs` loads this with node.
 */

/** Phones and tablets: a finger and nothing that hovers. */
export const HANDHELD = "(pointer: coarse) and (hover: none)";

type Media = (query: string) => { matches: boolean };

export const isHandheld = (media: Media): boolean => media(HANDHELD).matches;

/** Whether to say how to get full screen: on iPhone and iPad, unless already started from home. */
export function homeHint(
  device: { userAgent: string; maxTouchPoints: number; standalone?: boolean },
  media: Media,
): boolean {
  const { userAgent, maxTouchPoints, standalone } = device;
  // An iPad says it is a Mac; a Mac has no touch screen.
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  const installed =
    standalone ||
    media("(display-mode: standalone)").matches ||
    media("(display-mode: fullscreen)").matches;
  return ios && !installed;
}

/** Sides of the two icons in `src/icons`: Apple's and the manifest's large one. */
export const ICONS = [180, 512];

/** The web app manifest of one game, written beside its `index.html`. */
export function manifest(game: string, name: string) {
  const colors: Record<string, string> = { hudson: "#0b1016", rugrailway: "#f3e3c8" };
  const color = colors[game] ?? "#07090d";
  return {
    name,
    start_url: "./index.html?offline",
    display: "fullscreen",
    // CrashLoopBackOff is mostly typing, which goes upright as well as sideways. So does Happy Path.
    orientation: game === "crashloop" || game === "happypath" ? "any" : "landscape",
    background_color: color,
    theme_color: color,
    icons: ICONS.map((side) => ({
      src: `./icon-${side}.png`,
      sizes: `${side}x${side}`,
      type: "image/png",
    })),
  };
}

/** A game's `index.html` with what a home screen looks for. */
export function injectHome(html: string, name: string): string {
  if (!html.includes("</head>")) throw new Error(`No </head> in the page of ${name}`);
  const title = name.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const tags = [
    '<link rel="manifest" href="./manifest.webmanifest" />',
    '<link rel="apple-touch-icon" href="./icon-180.png" />',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
    '<meta name="mobile-web-app-capable" content="yes" />',
    `<meta name="apple-mobile-web-app-title" content="${title}" />`,
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
  ];
  return html.replace("</head>", () => `  ${tags.join("\n    ")}\n  </head>`);
}
