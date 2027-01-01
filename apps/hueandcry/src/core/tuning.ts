/** All numbers, colours and kinds. */
export const HZ = 60;
export const DT = 1 / HZ;

/** Colours of cars, in the order of their bits in a description. */
export const PAINTS = [
  { id: "red", hex: 0xc62a1e, tone: "dark", family: "reddish" },
  { id: "orange", hex: 0xe8741a, tone: "pale", family: "reddish" },
  { id: "pink", hex: 0xf08ca8, tone: "pale", family: "reddish" },
  { id: "yellow", hex: 0xf2bf27, tone: "pale", family: "light" },
  { id: "white", hex: 0xf3efe2, tone: "pale", family: "light" },
  { id: "green", hex: 0x2f7d4a, tone: "dark", family: "bluish" },
  { id: "blue", hex: 0x2867a8, tone: "dark", family: "bluish" },
  { id: "violet", hex: 0x6f4a98, tone: "dark", family: "bluish" },
  { id: "black", hex: 0x1b1d22, tone: "dark", family: "greyish" },
  { id: "grey", hex: 0x858a8c, tone: "dark", family: "greyish" },
] as const;
export type PaintId = (typeof PAINTS)[number]["id"];
export const paint = (id: PaintId): number => PAINTS.findIndex((p) => p.id === id);
export const ALL_PAINTS = (1 << PAINTS.length) - 1;
const maskOf = (test: (p: (typeof PAINTS)[number]) => boolean): number =>
  PAINTS.reduce((m, p, i) => (test(p) ? m | (1 << i) : m), 0);
/** Everything that has the tone, or the family, of a colour. */
export const toneMask = PAINTS.map((p) => maskOf((o) => o.tone === p.tone));
export const familyMask = PAINTS.map((p) => maskOf((o) => o.family === p.family));

export const COATS = [
  { id: "green", hex: 0x35964c },
  { id: "red", hex: 0xd6362a },
  { id: "blue", hex: 0x2a6cc4 },
  { id: "mustard", hex: 0xf0ae22 },
  { id: "white", hex: 0xfaf6ea },
  { id: "black", hex: 0x1d1e26 },
  { id: "brown", hex: 0x9c5a30 },
  { id: "lilac", hex: 0xb68ae0 },
] as const;
export const ALL_COATS = (1 << COATS.length) - 1;
export const coat = (id: (typeof COATS)[number]["id"]): number => COATS.findIndex((c) => c.id === id); // prettier-ignore

export type KindId = "scooter" | "bean" | "saloon" | "taxi" | "van" | "float" | "sports" | "bus" | "flatbed" | "engine" | "police" | "ices" | "limousine" | "tram"; // prettier-ignore
export interface Kind {
  id: KindId;
  /** As a witness says it. */
  says: string;
  size: "small" | "middle" | "large";
  long: number;
  wide: number;
  high: number;
  mass: number;
  /** m/s², m/s. */
  pull: number;
  top: number;
  /** m/s² sideways before it slides. */
  grip: number;
  /** 1/m at walking pace, and the speed at which it has halved. */
  turn: number;
  calm: number;
  /** How the driver's coat is seen: 1 as on foot, 0 not at all. */
  open: number;
  /** Colours it comes in. */
  paints: readonly PaintId[];
  /** How often it is met in traffic. */
  often: number;
  note: string;
}
export const KINDS: readonly Kind[] = [
  { id: "scooter", says: "scooter", size: "small", long: 1.9, wide: 0.8, high: 1.3, mass: 0.25, pull: 8.5, top: 21, grip: 9.5, turn: 0.42, calm: 9, open: 1, paints: ["green", "red", "white", "blue"], often: 5, note: "Fits through anything. Hides nothing." }, // prettier-ignore
  { id: "bean", says: "small car", size: "small", long: 3.1, wide: 1.5, high: 1.4, mass: 0.7, pull: 7, top: 22, grip: 11, turn: 0.29, calm: 11, open: 0.35, paints: ["red", "yellow", "green", "blue", "white", "orange", "pink"], often: 14, note: "Turns on a coin." }, // prettier-ignore
  { id: "saloon", says: "saloon", size: "middle", long: 4.5, wide: 1.8, high: 1.5, mass: 1.2, pull: 7, top: 25, grip: 10, turn: 0.21, calm: 13, open: 0.3, paints: ["blue", "black", "grey", "green", "white", "red", "violet"], often: 16, note: "Nobody looks twice." }, // prettier-ignore
  { id: "taxi", says: "taxi", size: "middle", long: 4.5, wide: 1.8, high: 1.65, mass: 1.25, pull: 7.6, top: 25, grip: 10.5, turn: 0.24, calm: 13, open: 0.3, paints: ["yellow"], often: 9, note: "One among many." }, // prettier-ignore
  { id: "van", says: "van", size: "large", long: 4.9, wide: 2, high: 2.3, mass: 1.8, pull: 5.8, top: 21, grip: 8.6, turn: 0.2, calm: 11, open: 0.2, paints: ["white", "blue", "red", "green", "orange", "grey"], often: 10, note: "Room for everything, and it leans." }, // prettier-ignore
  { id: "float", says: "milk float", size: "middle", long: 3.6, wide: 1.6, high: 1.9, mass: 1, pull: 3.2, top: 9.5, grip: 9, turn: 0.28, calm: 9, open: 0.8, paints: ["white"], often: 2, note: "Silent. Above all in a hurry." }, // prettier-ignore
  { id: "sports", says: "sports car", size: "middle", long: 4.1, wide: 1.75, high: 1.15, mass: 1, pull: 12, top: 34, grip: 12.5, turn: 0.22, calm: 15, open: 0.85, paints: ["red", "yellow", "white", "blue"], often: 3, note: "Quick, and everybody turns round." }, // prettier-ignore
  { id: "bus", says: "bus", size: "large", long: 9.4, wide: 2.5, high: 3.1, mass: 7, pull: 4, top: 18, grip: 8, turn: 0.115, calm: 10, open: 0.1, paints: ["green"], often: 3, note: "It has the right of way, in practice." }, // prettier-ignore
  { id: "flatbed", says: "flatbed lorry", size: "large", long: 6.4, wide: 2.3, high: 2.2, mass: 3.6, pull: 4.6, top: 19, grip: 8, turn: 0.15, calm: 10, open: 0.15, paints: ["blue", "green", "grey", "orange"], often: 5, note: "What stands on it is seen by all." }, // prettier-ignore
  { id: "engine", says: "fire engine", size: "large", long: 7.6, wide: 2.5, high: 2.9, mass: 6.5, pull: 5.4, top: 23, grip: 9, turn: 0.13, calm: 11, open: 0.1, paints: ["red"], often: 0, note: "Traffic makes way for the siren." }, // prettier-ignore
  { id: "police", says: "police car", size: "middle", long: 4.5, wide: 1.8, high: 1.6, mass: 1.35, pull: 8.6, top: 27, grip: 11, turn: 0.23, calm: 13, open: 0.3, paints: ["black"], often: 0, note: "The last place where they look." }, // prettier-ignore
  { id: "ices", says: "ice-cream van", size: "large", long: 4.8, wide: 2, high: 2.7, mass: 1.7, pull: 5, top: 18, grip: 8, turn: 0.2, calm: 11, open: 0.3, paints: ["pink", "white"], often: 2, note: "The tune cannot be turned off." }, // prettier-ignore
  { id: "limousine", says: "limousine", size: "large", long: 6.6, wide: 1.95, high: 1.55, mass: 2.4, pull: 6.6, top: 25, grip: 9.5, turn: 0.14, calm: 12, open: 0.15, paints: ["black", "white"], often: 1, note: "Corners are for other people." }, // prettier-ignore
  { id: "tram", says: "tram", size: "large", long: 13.5, wide: 2.4, high: 3.3, mass: 40, pull: 2.4, top: 9, grip: 99, turn: 0, calm: 9, open: 0, paints: ["orange"], often: 0, note: "It goes where it always goes." }, // prettier-ignore
];
export const KIND_COUNT = KINDS.length;
export const kindOf = (id: KindId): number => KINDS.findIndex((k) => k.id === id);
export const ALL_KINDS = (1 << KIND_COUNT) - 1;
/** Everything of the same size as a kind. */
export const sizeMask = KINDS.map((k) =>
  KINDS.reduce((m, o, i) => (o.size === k.size ? m | (1 << i) : m), 0),
);
export const VAN = kindOf("van");
export const ENGINE = kindOf("engine");
export const TAXI = kindOf("taxi");
export const POLICE = kindOf("police");
export const SCOOTER = kindOf("scooter");
export const FLOAT = kindOf("float");
export const TRAM = kindOf("tram");

/** What one can be seen doing. `heat` is how much it matters to the police. */
export const DEEDS = {
  borrow: { heat: 20, says: "taking a car that somebody sat in", far: 55 },
  take: { heat: 13, says: "getting into somebody's car", far: 40 },
  bump: { heat: 6, says: "bumping into others", far: 45 },
  ram: { heat: 16, says: "running into a police car", far: 60 },
  close: { heat: 5, says: "making people jump", far: 40 },
  mess: { heat: 4, says: "driving over the pavement", far: 40 },
  paint: { heat: 9, says: "painting what is not theirs", far: 45 },
  light: { heat: 3, says: "not stopping at red", far: 45 },
  escape: { heat: 0, says: "not stopping for the police", far: 0 },
  job: { heat: 38, says: "driving off with it", far: 60 },
} as const;
export type Deed = keyof typeof DEEDS;
/** What nobody minds when it has a siren, and what people leave to whoever telephones already. */
export const SMALL: ReadonlySet<Deed> = new Set(["bump", "close", "mess", "light", "paint", "take"]); // prettier-ignore
/** Heat at which more police come. */
export const STAGES = [0.5, 22, 50, 82] as const;
export const STAGE_NAMES = ["", "Noted", "Wanted", "All cars", "Hue and cry"] as const;
/** Police cars out at each stage. */
export const CARS_OUT = [2, 2, 3, 5, 6] as const;

export const SIGHT = {
  /** Metres by day, for somebody with good eyes. */
  far: 75,
  colour: 48,
  kind: 62,
  plate: 10,
  someplate: 16,
  coat: 34,
  /** Light below which colours are only pale or dark. */
  dim: 0.34,
} as const;

/** Seconds after which what is written on the slip gets vague. */
export const FADES = { colour: [55, 110], kind: [80, 150], coat: [75, 75], plate: [130, 220], way: [25, 25] } as const; // prettier-ignore

/** Metres of run-up before a board. */
export const RAMP_RUN = 46;
export const TANK = 3;
export const PAINT_FAR = 24;
/** Cannon paint is watercolour: seconds in the rain until it has run off. */
export const RUNS = 75;
export const PRICE = { spray: 30, wash: 5, coat: 8, fine: 50 } as const;
