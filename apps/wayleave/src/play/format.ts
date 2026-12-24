/** The calendar: 30 days a month, 12 months a year, and day 0 is the first of January, as in the sim. */
const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

export function dateOf(day: number): string {
  const d = Math.floor(day);
  const month = Math.floor(d / 30);
  return `${(d % 30) + 1} ${MONTHS[month % 12]}, year ${Math.floor(month / 12) + 1}`;
}

/** 950, 12.4k, 3.20M: short enough for a phone. */
export function short(n: number): string {
  const sign = n < 0 ? "−" : "";
  const a = Math.abs(Math.round(n));
  if (a < 10_000) return sign + a.toLocaleString("en");
  if (a < 1_000_000) return `${sign}${(a / 1000).toFixed(a < 100_000 ? 1 : 0)}k`;
  return `${sign}${(a / 1_000_000).toFixed(2)}M`;
}

export const signed = (n: number): string => (Math.round(n) > 0 ? `+${short(n)}` : short(n));
