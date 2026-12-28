/** For the player, in the menu of every game: what draws the picture, and with which settings. */
import type { Engine } from "@vektor/engine";
import { type Ability, forgetCheck, howToAccelerate, isSoftware } from "./ability";
import { timesTooHeavy } from "./comeback";
import { type Info, startAgain } from "./start";

export interface Drawn {
  /** The names that the browser gives for the card; "" where it keeps them to itself. */
  card: string;
  speed?: number | undefined;
  tier: string;
  /** Of the picture, in pixels: as drawn and as shown. */
  drawn: readonly [number, number];
  shown: readonly [number, number];
  /** Milliseconds of the graphics card for a frame. */
  took: number;
  /** The game starts simpler because it was too much before. */
  simpler: boolean;
  agent: string;
}

export function graphicsLines(now: Drawn): string[] {
  const { card, speed, tier, drawn, shown, took } = now;
  const lines = isSoftware(card)
    ? [
        "Hardware acceleration: OFF. The browser draws with the processor, which is very slow.",
        howToAccelerate(now.agent),
      ]
    : [`Hardware acceleration: ON. The game draws with your graphics card${card && ` (${card})`}.`];
  if (speed !== undefined && speed > 0)
    lines.push(`Speed in the one-time check: ${speed.toFixed(1)}, where 1 is an Apple M1.`);
  const size = shown.join(" x ");
  lines.push(
    drawn[0] === shown[0]
      ? `Quality: ${tier}. Drawn at full resolution, ${size}.`
      : `Quality: ${tier}. Drawn at ${drawn.join(" x ")} and enlarged to ${size}. This follows the speed while you play.`,
  );
  if (took > 0 && took < Infinity) lines.push(`Time for a frame: ${took.toFixed(1)} ms.`);
  if (now.simpler)
    lines.push(
      "This game was too much for the computer before, so it now starts with simpler graphics.",
    );
  return lines;
}

/** For `stopButton`. */
export function graphicsInfo(
  { context, took }: Engine,
  canvas: HTMLCanvasElement,
  ability: Ability | undefined,
): Info {
  const { quality, device } = context;
  const of = (pixels: number): number => Math.round(pixels * quality.renderScale);
  // Not in every browser.
  const info = device.adapterInfo as GPUAdapterInfo | undefined;
  const names = info ? [info.vendor, info.architecture, info.device, info.description] : [];
  const simpler = timesTooHeavy() > 0;
  const lines = graphicsLines({
    card: names.filter(Boolean).join(" "),
    speed: ability?.speed,
    tier: quality.tier,
    drawn: [of(canvas.width), of(canvas.height)],
    shown: [canvas.width, canvas.height],
    took,
    simpler,
    agent: navigator.userAgent,
  });
  const text = [document.title, ...lines, navigator.userAgent].join("\n");
  return {
    title: "Graphics",
    lines,
    choices: [
      { label: "Close", act() {} },
      { label: "Copy", act: () => void navigator.clipboard?.writeText(text).catch(() => {}) },
      ...(simpler
        ? [{ label: "Try full graphics (loads again)", act: () => startAgain("less=0") }]
        : []),
      {
        label: "Check again (loads again)",
        act() {
          forgetCheck();
          startAgain();
        },
      },
    ],
  };
}
