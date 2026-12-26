import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "./play/game.css";
import { forgetText } from "./look/draw";
import { Game } from "./play/game";

const fatal = (error: unknown): void => {
  const box = document.getElementById("fatal")!;
  box.hidden = false;
  box.textContent = `Something in the Ministry broke: ${error instanceof Error ? error.message : String(error)}. Reload the page to go on.`;
};
addEventListener("error", (e) => fatal(e.error ?? e.message));
addEventListener("unhandledrejection", (e) => fatal(e.reason));

// The canvas draws with a font only once it is there.
void Promise.all(
  ['500 16px "Barlow Condensed"', '600 16px "Barlow Condensed"'].map((f) => document.fonts.load(f)),
).then(forgetText);

const game = new Game(
  document.getElementById("view") as HTMLCanvasElement,
  document.getElementById("hud")!,
);
// For the test that plays the game in a browser.
Object.assign(globalThis, { happypath: game });
