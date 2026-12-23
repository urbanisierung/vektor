/** Cron expressions: five fields, lists, ranges, steps, names of days and months, @hourly and friends. */
import { START } from "../util/time";

const RANGES: [low: number, high: number][] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
];
const NAMES = [
  "",
  "",
  "",
  "jan feb mar apr may jun jul aug sep oct nov dec",
  "sun mon tue wed thu fri sat",
].map((s) => s.split(" "));
const MACROS: Record<string, string> = {
  "@hourly": "0 * * * *",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@weekly": "0 0 * * 0",
  "@monthly": "0 0 1 * *",
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
};

function field(text: string, i: number): Set<number> {
  const [low, high] = RANGES[i]!;
  const read = (s: string): number => {
    const at = NAMES[i]!.indexOf(s.toLowerCase());
    if (at >= 0 && s) return at + low;
    if (!/^\d+$/.test(s))
      throw new Error(
        `failed to parse int from ${s}: strconv.Atoi: parsing "${s}": invalid syntax`,
      );
    return Number(s) === 7 && i === 4 ? 0 : Number(s);
  };
  const out = new Set<number>();
  for (const part of text.split(",")) {
    const [range = "", step] = part.split("/");
    const all = range === "*" || range === "?";
    const [a, b] = range.split("-");
    const from = all ? low : read(a!);
    const to = all || (step && b === undefined) ? high : b === undefined ? from : read(b);
    if (from < low) throw new Error(`beginning of range (${from}) below minimum (${low}): ${part}`);
    if (to > high) throw new Error(`end of range (${to}) above maximum (${high}): ${part}`);
    if (from > to)
      throw new Error(`beginning of range (${from}) beyond end of range (${to}): ${part}`);
    for (let n = from; n <= to; n += step ? read(step) || 1 : 1) out.add(n);
  }
  return out;
}

function parse(schedule: string): { fields: Set<number>[]; anyDay: boolean } {
  const texts = (MACROS[schedule] ?? schedule).trim().split(/\s+/);
  if (texts.length !== 5)
    throw new Error(`expected exactly 5 fields, found ${texts.length}: [${texts.join(" ")}]`);
  return { fields: texts.map(field), anyDay: texts[2] === "*" || texts[4] === "*" };
}

/** Undefined for a good schedule. */
export function cronError(schedule: string): string | undefined {
  try {
    parse(String(schedule));
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
}

const clocks = new Map<string, Intl.DateTimeFormat>();

/** What the clocks of a zone say at `t`, as if it were UTC. */
function wall(t: number, zone: string): number {
  let clock = clocks.get(zone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    clocks.set(zone, clock);
  }
  const part = Object.fromEntries(clock.formatToParts(t).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(
    part["year"]!,
    part["month"]! - 1,
    part["day"]!,
    part["hour"]!,
    part["minute"]!,
    part["second"]!,
  );
}

/** False for a zone that there is not. */
export function knownZone(zone: string): boolean {
  try {
    wall(START, zone);
    return true;
  } catch {
    return false;
  }
}

/** The first second after `now` at which the schedule is due. Undefined when it never is. */
export function nextRun(schedule: string, now: number, zone?: string): number | undefined {
  const { fields, anyDay } = parse(schedule);
  const [minutes, hours, days, months, weekdays] = fields as [
    Set<number>,
    Set<number>,
    Set<number>,
    Set<number>,
    Set<number>,
  ];
  const after = START + (Math.floor(now / 60) + 1) * 60_000;
  const offset = zone ? wall(after, zone) - after : 0;
  const first = after + offset;
  const end = first + 5 * 366 * 86_400_000;
  for (let t = first; t < end;) {
    const d = new Date(t);
    const day = days.has(d.getUTCDate());
    const weekday = weekdays.has(d.getUTCDay());
    if (!months.has(d.getUTCMonth() + 1) || !(anyDay ? day && weekday : day || weekday))
      t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    else if (!hours.has(d.getUTCHours())) t += (60 - d.getUTCMinutes()) * 60_000;
    else if (!minutes.has(d.getUTCMinutes())) t += 60_000;
    else return (t - (zone ? wall(t - offset, zone) - (t - offset) : 0) - START) / 1000;
  }
  return undefined;
}
