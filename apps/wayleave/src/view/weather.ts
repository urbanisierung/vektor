/**
 * Hour, calendar and weather as pure functions: the same seed and day give the same sky after loading.
 * The hour of light runs on its own (a day of light in 20 minutes); the calendar is the sim's (a day a second).
 * Directions: x east, y up, z south.
 */

export type SkyKind = "clear" | "scattered" | "overcast" | "fog" | "rain" | "snow";
export type Season = "spring" | "summer" | "autumn" | "winter";

export interface Spell {
  cover: number;
  base: number;
  top: number;
  haze: number;
  fog: number;
  fogTop: number;
  rain: number;
  snow: number;
  /** Metres a second. */
  breeze: number;
}

export const SKIES: Readonly<Record<SkyKind, Readonly<Spell>>> = {
  clear: {
    cover: 0.08,
    base: 1500,
    top: 1900,
    haze: 0.000035,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 3,
  },
  scattered: {
    cover: 0.34,
    base: 1200,
    top: 1900,
    haze: 0.00005,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 4,
  },
  overcast: {
    cover: 0.85,
    base: 900,
    top: 1500,
    haze: 0.00009,
    fog: 0,
    fogTop: 60,
    rain: 0,
    snow: 0,
    breeze: 6,
  },
  fog: {
    cover: 0.12,
    base: 1500,
    top: 1900,
    haze: 0.00008,
    fog: 1,
    fogTop: 90,
    rain: 0,
    snow: 0,
    breeze: 1,
  },
  rain: {
    cover: 0.96,
    base: 650,
    top: 1700,
    haze: 0.00012,
    fog: 0.08,
    fogTop: 90,
    rain: 0.75,
    snow: 0,
    breeze: 7,
  },
  snow: {
    cover: 0.95,
    base: 650,
    top: 1500,
    haze: 0.00035,
    fog: 0.06,
    fogTop: 90,
    rain: 0,
    snow: 0.7,
    breeze: 5,
  },
};

/** Days of a year: twelve months of thirty. Day 0 is the first of April. */
export const YEAR = 360;
/** Calendar days of one spell of weather. */
const SPELL = 40;
/** Seconds of light in a whole day. */
export const LIGHT_DAY = 20 * 60;

const CHANCES: Readonly<Record<Season, readonly (readonly [SkyKind, number])[]>> = {
  spring: [
    ["scattered", 0.4],
    ["clear", 0.3],
    ["rain", 0.18],
    ["overcast", 0.12],
  ],
  summer: [
    ["clear", 0.5],
    ["scattered", 0.36],
    ["rain", 0.1],
    ["overcast", 0.04],
  ],
  autumn: [
    ["scattered", 0.3],
    ["fog", 0.22],
    ["overcast", 0.24],
    ["rain", 0.24],
  ],
  winter: [
    ["snow", 0.34],
    ["overcast", 0.28],
    ["clear", 0.24],
    ["fog", 0.14],
  ],
};
const SEASONS: readonly Season[] = ["spring", "summer", "autumn", "winter"];

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (low: number, high: number, v: number): number => {
  const t = clamp((v - low) / (high - low));
  return t * t * (3 - 2 * t);
};

export function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface Calendar {
  season: Season;
  /** 0..360 from the first of April. */
  yearDay: number;
  /** Of a year 1 to 365, for the sun. */
  solarDay: number;
  /** 0..1: snow that lies on the land. */
  lying: number;
}

export function calendar(day: number): Calendar {
  const yearDay = ((day % YEAR) + YEAR) % YEAR;
  return {
    season: SEASONS[Math.floor(yearDay / (YEAR / 4))]!,
    yearDay,
    solarDay: ((Math.round((yearDay * 365) / YEAR) + 90) % 365) + 1,
    // Winter runs from day 270; the snow comes within ten days and goes before spring.
    lying: 0.55 * smooth(268, 285, yearDay) * (1 - smooth(345, 360, yearDay)),
  };
}

export function spellAt(seed: number, day: number): SkyKind {
  const chances = CHANCES[calendar(day).season];
  let pick = hash(seed, Math.floor(day / SPELL));
  for (const [kind, share] of chances) {
    if (pick < share) return kind;
    pick -= share;
  }
  return chances[0]![0];
}

const LATITUDE = (50 * Math.PI) / 180;

/** Direction to the sun at the hour (noon at 12) of a day of the year. Writes and returns `out`. */
export function sunAt(
  out: [number, number, number],
  hour: number,
  solarDay: number,
): [number, number, number] {
  const tilt = -23.44 * (Math.PI / 180) * Math.cos((2 * Math.PI * (solarDay + 10)) / 365);
  const turn = ((hour - 12) * Math.PI) / 12;
  const south =
    Math.sin(LATITUDE) * Math.cos(tilt) * Math.cos(turn) - Math.cos(LATITUDE) * Math.sin(tilt);
  out[0] = -Math.cos(tilt) * Math.sin(turn);
  out[1] =
    Math.sin(LATITUDE) * Math.sin(tilt) + Math.cos(LATITUDE) * Math.cos(tilt) * Math.cos(turn);
  out[2] = south;
  return out;
}

/** Share of people at home by the hour: what lit windows follow. */
export function atHome(hour: number): number {
  const evening = smooth(15, 19, hour) * (1 - smooth(22.5, 24, hour));
  const night = 1 - smooth(0, 2, hour);
  const morning = smooth(5.5, 6.5, hour) * (1 - smooth(8, 9, hour));
  return Math.max(0.18, evening, 0.6 * night, 0.7 * morning, hour >= 22 ? 0.6 : 0);
}
