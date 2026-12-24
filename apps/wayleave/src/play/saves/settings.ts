/** The player's choices. Stored values are untrusted; nothing here throws. */

const QUALITIES = ["auto", "low", "medium", "high", "phone"] as const;
const PALETTES = ["usual", "deutan", "protan", "tritan"] as const;
const UNITS = ["metric", "imperial"] as const;
const KEY = "wayleave.settings";

export interface Settings {
  quality: (typeof QUALITIES)[number];
  /** Volumes: 0..1. */
  master: number;
  music: number;
  effects: number;
  quietVoices: boolean;
  palette: (typeof PALETTES)[number];
  reducedMotion: boolean;
  units: (typeof UNITS)[number];
  locale: string;
}

type Media = (query: string) => { matches: boolean };

function canonical(locale: unknown): string | null {
  if (typeof locale !== "string") return null;
  try {
    return Intl.getCanonicalLocales(locale)[0] ?? null;
  } catch {
    return null;
  }
}

export function defaultSettings(
  media: Media | undefined = globalThis.matchMedia?.bind(globalThis),
): Settings {
  return {
    quality: "auto",
    master: 0.8,
    music: 0.7,
    effects: 1,
    quietVoices: false,
    palette: "usual",
    reducedMotion: media?.("(prefers-reduced-motion: reduce)").matches ?? false,
    units: "metric",
    locale: canonical(globalThis.navigator?.language) ?? "en",
  };
}

const oneOf = <T extends string>(v: unknown, all: readonly T[], or: T): T =>
  all.includes(v as T) ? (v as T) : or;
const volume = (v: unknown, or: number): number =>
  typeof v === "number" && v >= 0 && v <= 1 ? v : or;
const flag = (v: unknown, or: boolean): boolean => (typeof v === "boolean" ? v : or);

function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSettings(storage: Pick<Storage, "getItem"> | null = safeStorage()): Settings {
  const d = defaultSettings();
  try {
    const r = Object(JSON.parse(storage?.getItem(KEY) ?? "null")) as Record<string, unknown>;
    return {
      quality: oneOf(r["quality"], QUALITIES, d.quality),
      master: volume(r["master"], d.master),
      music: volume(r["music"], d.music),
      effects: volume(r["effects"], d.effects),
      quietVoices: flag(r["quietVoices"], d.quietVoices),
      palette: oneOf(r["palette"], PALETTES, d.palette),
      reducedMotion: flag(r["reducedMotion"], d.reducedMotion),
      units: oneOf(r["units"], UNITS, d.units),
      locale: canonical(r["locale"]) ?? d.locale,
    };
  } catch {
    return d;
  }
}

export function saveSettings(
  settings: Settings,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
): void {
  try {
    storage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode or a full quota: play on without remembering.
  }
}
