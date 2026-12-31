/** Where one learns to fly: a runway for the Kite, open water for the Heron, a lawn for the Wasp. One record per place. */
import type { Runway } from "@vektor/hudson-wasm";

/** Metres in the city: x east, z south. Heights are the sim's. */
type Place = readonly [x: number, z: number];

export interface School {
  /**
   * `from` is the end where one takes off and touches down; `side` the one on which circuits are flown, -1 left.
   * `trip`: two places to find by sight and compass, some kilometres away.
   */
  kite?: {
    name: string;
    from: Place;
    to: Place;
    side: -1 | 1;
    trip: readonly [Named, Named];
  };
  /** Two kilometres of free water ahead. Heading in degrees clockwise from north. */
  heron?: { name: string; at: Place; heading: number };
  /** Level ground, free for 100 m around, and low all the way behind. */
  wasp?: { name: string; at: Place; heading: number };
}
type Named = readonly [name: string, x: number, z: number];

export const SCHOOLS: Readonly<Record<string, School>> = {
  "new-york": {
    kite: {
      name: "Teterboro, runway 19",
      from: [-7504, -14_198],
      to: [-7623, -12_068],
      side: -1,
      trip: [
        ["the George Washington Bridge", 1464, -13_511],
        ["Yankee Stadium", 3674, -11_061],
      ],
    },
    heron: { name: "Upper Bay", at: [-6400, 9600], heading: 15 },
    // Its way ahead leads out over the bay.
    wasp: { name: "Governors Island", at: [-4250, 4690], heading: 230 },
  },
  karlsruhe: {
    kite: {
      name: "Baden-Airpark, runway 21",
      from: [-13_804, 15_458],
      to: [-15_374, 18_001],
      side: -1,
      trip: [
        ["Rastatt Palace", -5491, 7897],
        ["Favorite Palace", -2924, 11_949],
      ],
    },
    heron: { name: "The Rhine below Plittersdorf", at: [-9960, 3400], heading: 30 },
    wasp: { name: "Rheinstetten, the gliders' field", at: [4558, -5240], heading: 195 },
  },
  venice: {
    kite: {
      name: "Venice Lido, the grass",
      from: [3433, 2631],
      to: [4234, 2046],
      side: 1,
      trip: [
        ["the Campanile of San Marco", -74, 1773],
        ["Burano", 6129, -3778],
      ],
    },
    heron: { name: "The sea off the Lido", at: [-2600, 4200], heading: 100 },
    wasp: { name: "Lido airfield", at: [3833, 2338], heading: 165 },
  },
  costabrava: {
    kite: {
      name: "Empuriabrava, runway 17",
      from: [-5093, -7084],
      to: [-4863, -6313],
      side: -1,
      trip: [
        ["Castelló d'Empúries", -7727, -6609],
        ["the Citadel of Roses", 20, -7470],
      ],
    },
    heron: { name: "The Bay of Roses", at: [-1500, -5500], heading: 160 },
    wasp: { name: "Empuriabrava airfield", at: [-4953, -6700], heading: 45 },
  },
  barcelona: {
    kite: {
      name: "Barcelona El Prat, runway 24 left",
      from: [6950, 18_076],
      to: [4534, 19_179],
      // Over the sea.
      side: -1,
      trip: [
        ["Montjuïc Castle", 12_194, 10_180],
        ["the airport again, from the other side", 5742, 17_100],
      ],
    },
    heron: { name: "The sea off the harbour", at: [17_500, 12_500], heading: 50 },
    wasp: { name: "El Prat, the grass", at: [5642, 18_352], heading: 195 },
  },
  como: {
    heron: { name: "Lake Como, above Bellagio", at: [3000, -7600], heading: 195 },
  },
  cinqueterre: {
    kite: {
      name: "Sarzana, runway 18",
      from: [15_038, -184],
      to: [15_023, 917],
      side: 1,
      trip: [
        ["Lerici", 8875, 1555],
        ["Carrara", 18_949, 1222],
      ],
    },
    heron: { name: "The sea off the five villages", at: [5500, 1800], heading: 180 },
    wasp: { name: "Sarzana airfield", at: [15_080, 366], heading: 150 },
  },
  latium: {
    kite: {
      name: "Rome Fiumicino, runway 16 right",
      from: [-12_742, 2718],
      to: [-11_577, 6439],
      // Over the sea.
      side: 1,
      trip: [
        ["the Harbour of Trajan", -9700, 6750],
        ["Ostia Antica", -7480, 9420],
      ],
    },
    heron: { name: "The sea off Fiumicino", at: [-14_500, 9000], heading: 160 },
    wasp: { name: "Circus Maximus", at: [250, 1115], heading: 120 },
  },
};

/** The school of a place, or null. */
export const schoolIn = (id: string): School | null =>
  (Object.hasOwn(SCHOOLS, id) && SCHOOLS[id]) || null;

/** Metres along the field's direction and to its right. */
export interface Mark {
  name: string;
  along: number;
  off: number;
}
/** What the lessons count from: a place and a direction. */
export interface Field {
  name: string;
  x: number;
  z: number;
  /** Radians clockwise from north. */
  heading: number;
  /** Metres that one can roll or swim on. */
  long: number;
  side: -1 | 1;
  trip: readonly Mark[];
}

const TURN = Math.PI * 2;
const headingOf = (dx: number, dz: number): number => (Math.atan2(dx, -dz) + TURN) % TURN;

/** The field of an aircraft, by `Aircraft`; null where there is none for it. */
export function fieldOf(school: School | null, aircraft: number): Field | null {
  if (aircraft === 0) {
    if (!school?.kite) return null;
    const { name, from, to, side, trip } = school.kite;
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const field: Field = {
      name,
      x: from[0],
      z: from[1],
      heading: headingOf(dx, dz),
      long: Math.hypot(dx, dz),
      side,
      trip: [],
    };
    return { ...field, trip: trip.map(([mark, x, z]) => ({ name: mark, ...along(field, x, z) })) };
  }
  const at = aircraft === 1 ? school?.heron : school?.wasp;
  if (!at) return null;
  return {
    name: at.name,
    x: at.at[0],
    z: at.at[1],
    heading: (at.heading * Math.PI) / 180,
    long: aircraft === 1 ? 2000 : 100,
    side: -1,
    trip: [],
  };
}

/** A place of the field, `a` along its direction and `off` to the right, in the city. */
export const placeOn = (f: Field, a: number, off: number): [x: number, z: number] => [
  f.x + Math.sin(f.heading) * a + Math.cos(f.heading) * off,
  f.z - Math.cos(f.heading) * a + Math.sin(f.heading) * off,
];
/** And back. */
export function along(f: Field, x: number, z: number): { along: number; off: number } {
  const [sin, cos] = [Math.sin(f.heading), Math.cos(f.heading)];
  const [dx, dz] = [x - f.x, z - f.z];
  return { along: dx * sin - dz * cos, off: dx * cos + dz * sin };
}

/** Knots of wind one lands against at least before the direction matters. */
const BREATH = 1.5;
/**
 * The runway to land on from here: a near one that needs no long way round, against the wind. `wind`: where the air
 * goes, metres per second. Null: none on this map.
 */
export function nearestRunway(
  runways: readonly Runway[],
  x: number,
  z: number,
  wind: readonly [number, number],
): Field | null {
  let best: Field | null = null;
  let least = Infinity;
  for (const [ax, az, bx, bz] of runways)
    for (const [fx, fz, tx, tz] of [
      [ax, az, bx, bz],
      [bx, bz, ax, az],
    ] as const) {
      const heading = headingOf(tx - fx, tz - fz);
      const head = -(wind[0] * Math.sin(heading) - wind[1] * Math.cos(heading));
      const field: Field = {
        name: "the runway",
        x: fx,
        z: fz,
        heading,
        long: Math.hypot(tx - fx, tz - fz),
        side: 1,
        trip: [],
      };
      const here = along(field, x, z);
      field.side = here.off < 0 ? -1 : 1;
      // Metres to where one turns in, and what a tail wind or a short runway is worth.
      const way =
        Math.hypot(here.along + 2400, here.off) +
        (head < -BREATH ? 4000 + 900 * -head : 0) +
        (field.long < 900 ? 1500 : 0);
      if (way < least) [best, least] = [field, way];
    }
  return best;
}
