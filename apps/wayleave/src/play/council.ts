/** What the City panel reads of the sim: policies, loans, service budgets and the past. Words only where the sim has a number. */
import {
  type Books,
  type City,
  type Facts,
  Line,
  Past,
  POLICIES,
  ROADS,
  Service,
  SERVICES,
  Society,
  Stat,
  Supply,
} from "@vektor/wayleave-wasm";
import { short } from "./format";

type PolicyName = (typeof POLICIES)[number];

const says = (title: string, gain: string) => ({ title, gain });

/** What each does besides the mood, as the rules of the sim have it. */
export const POLICY_TEXT: Record<PolicyName, { title: string; gain: string }> = {
  "free-buses": says("Free buses", "Nobody pays to ride, and it is a popular thing to say."),
  "smoke-filters": says("Smoke filters", "Industry gives off far less smoke."),
  "sorted-waste": says("Sorted waste", "There is less rubbish to collect."),
  "quiet-nights": says("Quiet nights", "The city is less noisy."),
  "tree-rows": says("Tree rows", "Less smoke, and the land is worth more."),
  "thick-walls": says("Thick walls", "Buildings need less power and heating."),
  "small-trade": says("Small trade", "Shops pay less tax."),
  "tech-park": says("Tech park", "Offices are more wanted."),
  "school-meals": says("School meals", "Families think more of their schools."),
  "evening-classes": says("Evening classes", "More grown-ups catch up on their schooling."),
  "smoke-alarms": says("Smoke alarms", "Fewer fires break out."),
  "street-watch": says("Street watch", "There is less crime."),
  "car-free-centre": says("Car-free centre", "Traffic gives off less smoke."),
  "lorry-ban": says("Lorry ban", "The roads are less noisy."),
  "water-meters": says("Water meters", "Less water is used."),
  "street-parties": says("Street parties", "Counts like a little more leisure nearby."),
  "visitors-tax": says("Visitors' tax", "Visitors bring in more money."),
  "green-roofs": says("Green roofs", "A little less smoke."),
  "free-museums": says("Free museums", "Culture counts for more."),
  "tall-houses": says("Tall houses", "Good land is built higher."),
};

/** In the order of the sim's moods. */
const ZONES = ["houses", "flats", "shops", "offices", "industry"];

export function minds(moods: readonly number[]): { likes: string[]; minds: string[] } {
  return {
    likes: ZONES.filter((_, i) => moods[i]! > 0),
    minds: ZONES.filter((_, i) => moods[i]! < 0),
  };
}

/** `cost`: coins a month for each person, below 0 it earns. */
export function priceOf(cost: number, people: number): string {
  if (cost === 0) return "Costs nothing";
  const coins = short(Math.abs(cost) * people);
  return cost > 0 ? `Costs ${coins} a month` : `Earns ${coins} a month`;
}

/** By `Supply`, the roads last. */
export const SERVICE_NAMES = [
  "Power",
  "Water",
  "Sewage",
  "Waste",
  "Heating",
  "Fire",
  "Police",
  "Health",
  "Schools",
  "High schools",
  "University",
  "Leisure",
  "Culture",
  "Transit",
  "Roads",
] as const;

/** The first five run along the roads: what they make is used. The others have places. */
const NETWORKS = 5;

export interface ServiceRow {
  of: number;
  name: string;
  percent: number;
  /** Coins a month as things stand. */
  cost: number;
  use: string;
}

/** A line of buses or trams as the panel shows and changes it. */
export interface LineRow {
  id: number;
  kind: number;
  name: string;
  vehicles: number;
  fare: number;
  /** A road of its way is gone. */
  broken: boolean;
  about: string;
}

export function linesOf(city: City): LineRow[] {
  const { words, floats } = city.lines();
  const rows: LineRow[] = [];
  for (let at = 0; at < words.length;) {
    const [id, look] = [words[at + Line.id]!, words[at + Line.look]!];
    const kind = look & 0xff;
    const riders = Math.round(floats[at + Line.ridersF]!);
    const full = floats[at + Line.fullF]! > 1 ? " People are left standing." : "";
    const stops = words[at + Line.stops]!;
    rows.push({
      id,
      kind,
      name: `${kind === Service.tram ? "Tram" : "Bus"} ${id + 1}`,
      vehicles: (look >> 8) & 0xff,
      fare: floats[at + Line.fareF]!,
      broken: ((look >> 17) & 1) === 1,
      about: `${stops} stops, ${short(riders)} riders a day.${full}`,
    });
    at += Line.stops + 1 + 3 * stops;
    at += 1 + 2 * words[at]!;
  }
  return rows;
}

export interface Council {
  lines: LineRow[];
  policies: {
    number: number;
    on: boolean;
    title: string;
    gain: string;
    price: string;
    likes: string[];
    minds: string[];
  }[];
  offers: Facts["loans"];
  loans: Books["loans"];
  services: ServiceRow[];
  /** Months that the ministry stays. */
  ministry: number;
  /** Coins a month for the town hall's desks. */
  desks: number;
}

export function council(city: City, facts: Facts): Council {
  const books = city.books();
  const society = city.society().slice();
  const people = city.stats[Stat.people]!;
  const services: ServiceRow[] = [];
  for (let of = 0; of <= ROADS; of++) {
    // Buses and trams are run line by line: a budget changes nothing there.
    if (of === Supply.transit) continue;
    let use = "";
    if (of < SERVICES) {
      const o = Society.services + 4 * of;
      const [need, made] = [society[o]!, society[o + 1]!];
      if (of < NETWORKS) use = `Needs ${short(need)}, makes ${short(made)}`;
      else {
        const posts = city.posts(of);
        const used = posts.reduce((sum, p) => sum + p.used, 0);
        const gives = posts.reduce((sum, p) => sum + p.gives, 0);
        use = posts.length
          ? `${posts.length} ${posts.length === 1 ? "building" : "buildings"}, ${short(used)} of ${short(gives)} places used`
          : "No building yet";
      }
      if (need === 0 && made === 0) continue;
    }
    services.push({
      of,
      name: SERVICE_NAMES[of]!,
      percent: Math.round(books.budget[of]! * 100),
      cost: books.now.expenses[of]!,
      use,
    });
  }
  return {
    lines: linesOf(city),
    policies: facts.policies.map(({ cost, moods }, number) => ({
      number,
      on: books.policies[number]!,
      ...POLICY_TEXT[POLICIES[number]!],
      price: priceOf(cost, people),
      ...minds(moods),
    })),
    offers: facts.loans,
    loans: books.loans,
    services,
    ministry: books.ministry,
    desks: books.now.expenses.at(-1)!,
  };
}

const CURVES = [
  ["Money", Past.money],
  ["Income", Past.income],
  ["Expenses", Past.expenses],
  ["People", Past.people],
  ["Jobs", Past.jobs],
  ["Mood", Past.happy],
  ["Out of work, percent", Past.idle],
  ["Clean air", Past.air],
  ["Crime", Past.crime],
  ["Land value", Past.value],
  ["Schooled", Past.schooled],
] as const;

/** `past()` turned from rows of months into curves. */
export function pastSeries(rows: Float32Array): { title: string; values: number[] }[] {
  const months = Math.floor(rows.length / Past.words);
  return CURVES.map(([title, column]) => ({
    title,
    values: Array.from({ length: months }, (_, m) => rows[m * Past.words + column]!),
  }));
}
