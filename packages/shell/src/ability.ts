/**
 * What this computer can do, found out once and kept for all games of the site: whether the browser draws with the
 * graphics card at all, and how fast that is. Each game picks its first settings from it. The resolution then follows
 * what is really measured while one plays.
 */
import type { Tier } from "@vektor/engine";
import { isPhone } from "./phone";
import { pixelRatio } from "./comeback";
import { createBurst, REFERENCE, speedOf, Stopped, within } from "./speed";
import { askPlayer, sayStart, stopGame } from "./start";

export interface Ability {
  tier: Tier;
  /** Where the resolution begins; it follows what is measured then. Missing: as the tier says. */
  renderScale?: number;
  /** As measured, 1 is the reference; missing where nothing was. */
  speed?: number;
  /** The browser draws with the processor: slow, and the whole computer suffers. */
  software: boolean;
  /** For the player: what is wrong and what helps. */
  notes: readonly string[];
}

export interface Needs {
  /** Milliseconds of a frame at 1920 x 1080 on "high" on the reference card (`speed.ts`). */
  cost?: number;
  /** Of the picture at full scale. */
  pixels: number;
}

/** What is kept. The settings are not: they differ from game to game and with the window. */
export interface Found {
  /** Which card and browser this is about. */
  key: string;
  /** 1 is the reference; 0: the card hung or was lost during the check. */
  speed: number;
}

const KEY = "vektor.ability.1";
/** There while a check runs: found at a start, the last one took the browser down. */
const RUNNING = "vektor.ability.running";

const COST = 60;
const FULL_HD = 1920 * 1080;
/** Share of a frame that does not depend on its pixels: shadows, geometry. Between Parkour Tag's 0.47 and Hudson's 0.8. */
const FIXED = 0.55;
const SMOOTH = 14; // milliseconds a frame should take
const ENOUGH = 20; // ...and may take before a simpler tier is better
/**
 * Costs against "high" at the same resolution, and the scale that each has to reach: a sharp picture with fewer effects
 * looks better than a coarse one with all of them.
 */
const CHOICES: readonly { tier: Tier; cost: number; least: number }[] = [
  { tier: "high", cost: 1, least: 0.85 },
  { tier: "medium", cost: 0.8, least: 0.75 },
  { tier: "low", cost: 0.5, least: 0.6 },
];
const CAUTIOUS = { tier: "low", renderScale: 0.5 } as const;

/** The best settings that should run smoothly at this speed. `memory`: gigabytes, where the browser tells. */
export function settingsFor(
  speed: number,
  { cost = COST, pixels }: Needs,
  memory = 8,
): Pick<Ability, "tier" | "renderScale"> {
  if (speed <= 0) return CAUTIOUS;
  for (const choice of CHOICES) {
    if (memory <= 4 && choice.tier === "high") continue;
    const whole = (cost * choice.cost) / speed;
    const time = (scale: number): number =>
      whole * (FIXED + ((1 - FIXED) * pixels * scale * scale) / FULL_HD);
    if (time(choice.least) > ENOUGH) continue;
    let scale = 1;
    while (scale > choice.least && time(scale) > SMOOTH) scale = Math.round(scale * 20 - 1) / 20;
    return { tier: choice.tier, renderScale: Math.max(scale, choice.least) };
  }
  return CAUTIOUS;
}

/** Programs that draw without a graphics card, by the names they give themselves. */
export const isSoftware = (name: string): boolean =>
  /swiftshader|llvmpipe|lavapipe|softpipe|basic render|software/i.test(name);

/** How to switch the graphics card on, in the words of this browser's settings. */
export function howToAccelerate(agent: string): string {
  if (/Firefox\//.test(agent))
    return 'In Firefox open Settings, General, Performance, and switch on "Use hardware acceleration when available". Then restart Firefox.';
  if (/Edg\//.test(agent))
    return 'In Edge open edge://settings/system and switch on "Use graphics acceleration when available". Then restart Edge.';
  if (/Chrome\//.test(agent))
    return 'In Chrome open chrome://settings/system and switch on "Use graphics acceleration when available". Then restart Chrome.';
  return "Switch on hardware acceleration in the browser's settings and restart it.";
}

/** Why there is no WebGPU adapter. `renderer`: what WebGL draws with, "" where it does not run. */
export function whyNoAdapter(renderer: string, agent: string): string[] {
  if (renderer === "" || isSoftware(renderer))
    return ["Your browser does not use the graphics card.", howToAccelerate(agent)];
  const notes = [`Your browser does not offer ${renderer} for WebGPU.`];
  if (/Linux/.test(agent) && /Chrome\//.test(agent))
    notes.push(
      "On Linux open chrome://flags, enable #enable-unsafe-webgpu and #enable-vulkan, and restart the browser.",
    );
  else notes.push("Update the browser and the graphics driver, or try another browser.");
  return notes;
}

function webglRenderer(): string {
  const gl = document.createElement("canvas").getContext("webgl");
  if (!gl) return "";
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return String(name);
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readFound(store: Store, key: string): Found | null {
  try {
    const kept = JSON.parse(store.getItem(KEY) ?? "null") as Found | null;
    return kept?.key === key && Number.isFinite(kept.speed) ? kept : null;
  } catch {
    return null;
  }
}

/** Private windows may refuse to store: then every start checks. */
const quietly = (act: () => void): void => {
  try {
    act();
  } catch {}
};
const NOWHERE: Store = { getItem: () => null, setItem() {}, removeItem() {} };
const stores = (): Store => {
  try {
    return globalThis.localStorage ?? NOWHERE;
  } catch {
    return NOWHERE;
  }
};

/** The kept result, or `measure` and keep. The player's stop is passed on as `Stopped` and keeps nothing. */
export async function findOnce(
  store: Store,
  key: string,
  measure: () => Promise<number>,
): Promise<Found> {
  const kept = readFound(store, key);
  if (kept) return kept;
  const keep = (speed: number): Found => {
    const found = { key, speed };
    quietly(() => store.setItem(KEY, JSON.stringify(found)));
    return found;
  };
  // Not again: it took the page down.
  if (store.getItem(RUNNING) === key) {
    quietly(() => store.removeItem(RUNNING));
    return keep(0);
  }
  quietly(() => store.setItem(RUNNING, key));
  const goodbye = (): void => quietly(() => store.removeItem(RUNNING));
  globalThis.addEventListener?.("pagehide", goodbye);
  try {
    return keep(await measure());
  } catch (error) {
    if (error instanceof Stopped) throw error;
    console.warn("The graphics check failed:", error);
    return keep(0);
  } finally {
    goodbye();
    globalThis.removeEventListener?.("pagehide", goodbye);
  }
}

/**
 * Whether a start of the page needs this at all. Phones have a tier of their own, limited by memory and not by speed.
 * Stills, speed tests and test browsers want the settings they ask for. `?check` measures again.
 */
export const needsCheck = (params: URLSearchParams, robot = navigator.webdriver): boolean =>
  !isPhone() &&
  (params.has("check") ||
    !(robot || params.has("shot") || params.has("bench") || params.has("tier")));

/**
 * Reads what is known, or measures for a second or two. `step` says what happens and which part of it is done. After a
 * stop it answers at once, with cautious settings. Rejects only without WebGPU, with a text for the player.
 */
export async function checkAbility(
  step: (label: string, part: number) => void,
  signal: AbortSignal,
  needs: Needs,
): Promise<Ability> {
  const label = "One-time graphics check";
  const notes: string[] = [];
  const cautious = (): Ability => ({ ...CAUTIOUS, software: false, notes });
  try {
    if (!navigator.gpu) return cautious(); // the engine says it better
    const adapter = await within(
      navigator.gpu.requestAdapter({ powerPreference: "high-performance" }),
      signal,
      10_000,
    );
    if (!adapter) throw new NoGraphics(whyNoAdapter(webglRenderer(), navigator.userAgent));
    const { vendor, architecture, device: model, description, isFallbackAdapter } = adapter.info;
    const name = [vendor, architecture, model, description].join(" ");
    if (isFallbackAdapter || isSoftware(name)) {
      notes.push(
        "Your browser draws with the processor instead of the graphics card. The game would be very slow and could block the whole computer.",
        howToAccelerate(navigator.userAgent),
      );
      return { ...CAUTIOUS, software: true, notes };
    }
    const store = stores();
    if (new URLSearchParams(location.search).has("check")) quietly(() => store.removeItem(KEY));
    const version = /(?:Chrome|Firefox|Version)\/\d+/.exec(navigator.userAgent)?.[0] ?? "";
    const { speed } = await findOnce(store, `${name}|${version.split("/")[0]}`, async () => {
      step(label, 0);
      const device = await within(
        adapter.requestDevice({
          requiredFeatures: adapter.features.has("timestamp-query") ? ["timestamp-query"] : [],
        }),
        signal,
        10_000,
      );
      try {
        const burst = await within(createBurst(device), signal, 10_000);
        const lost = device.lost.then(({ message }) => Promise.reject(new Error(message)));
        lost.catch(() => {});
        const rate = await speedOf(
          (rows) => Promise.race([burst(rows), lost]),
          (part) => step(label, part),
          signal,
        );
        return rate / REFERENCE;
      } finally {
        device.destroy();
      }
    });
    if (speed <= 0)
      notes.push(
        "The graphics card did not answer in time, so the game starts with simple graphics.",
      );
    const { deviceMemory } = navigator as { deviceMemory?: number };
    const settings = settingsFor(speed, needs, deviceMemory);
    console.info(
      `Graphics check: ${name.trim()}, speed ${speed.toFixed(2)}, ${settings.tier} at ${settings.renderScale}`,
    );
    return { ...settings, speed, software: false, notes };
  } catch (error) {
    if (error instanceof NoGraphics) throw error;
    if (!(error instanceof Stopped)) console.warn("The graphics check failed:", error);
    return cautious();
  }
}

/** The next start of a game measures again. */
export const forgetCheck = (): void => quietly(() => stores().removeItem(KEY));

const ANYWAY = "vektor.software";

/** Whether to go on without a graphics card. A yes holds until the tab is closed. */
async function goOnSlowly(notes: readonly string[]): Promise<void> {
  try {
    if (sessionStorage.getItem(ANYWAY)) return;
  } catch {}
  await new Promise<void>((done) =>
    askPlayer("This game would run without your graphics card", notes, [
      { label: "Leave the game", act: stopGame },
      {
        label: "Start anyway",
        act() {
          quietly(() => sessionStorage.setItem(ANYWAY, "1"));
          done();
        },
      },
    ]),
  );
}

/**
 * For the start of a game, while its loading strip shows and before `qualityFrom`: what this computer can do, or
 * undefined where nothing is checked.
 */
export async function abilityFor(
  params: URLSearchParams,
  canvas: HTMLCanvasElement,
  cost?: number,
): Promise<Ability | undefined> {
  if (!needsCheck(params)) return undefined;
  const left = new AbortController();
  const leave = (): void => left.abort();
  addEventListener("pagehide", leave);
  try {
    const pixels = canvas.clientWidth * canvas.clientHeight * pixelRatio() ** 2;
    const found = await checkAbility(sayStart, left.signal, {
      pixels,
      ...(cost !== undefined && { cost }),
    });
    if (found.software) await goOnSlowly(found.notes);
    return found;
  } finally {
    removeEventListener("pagehide", leave);
    sayStart("");
  }
}

/** The message is for the player. */
export class NoGraphics extends Error {
  constructor(notes: readonly string[]) {
    super(notes.join(" "));
  }
}
