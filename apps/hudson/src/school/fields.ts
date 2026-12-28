/** Where one learns to fly: a runway for the Kite, open water for the Heron, a lawn for the Wasp. One record per city. */

/** Metres in the city: x east, z south. Heights are the sim's. */
type Place = readonly [x: number, z: number];

export interface School {
  /** `from` is the end where one takes off and touches down; `side` the one on which circuits are flown, -1 left. */
  kite: { name: string; from: Place; to: Place; side: -1 | 1 };
  /** Two kilometres of free water ahead. Heading in degrees clockwise from north. */
  heron: { name: string; at: Place; heading: number };
  /** Level ground, free for 100 m around, and low all the way behind. */
  wasp: { name: string; at: Place; heading: number };
}

export const SCHOOLS: Readonly<Record<string, School>> = {
  "new-york": {
    kite: { name: "Teterboro, runway 19", from: [-7504, -14_198], to: [-7623, -12_068], side: -1 },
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
    },
    heron: { name: "The Rhine below Plittersdorf", at: [-9960, 3400], heading: 30 },
    wasp: { name: "Rheinstetten, the gliders' field", at: [4558, -5240], heading: 195 },
  },
};

/** Where the lessons are: in the city of `?city=`, else in New York. */
export const schoolOf = (search: string): School =>
  SCHOOLS[new URLSearchParams(search).get("city") ?? ""] ?? SCHOOLS["new-york"]!;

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
}

/** The field of an aircraft, by `Aircraft`. */
export function fieldOf(school: School, aircraft: number): Field {
  if (aircraft === 0) {
    const { name, from, to, side } = school.kite;
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const heading = (Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2);
    return { name, x: from[0], z: from[1], heading, long: Math.hypot(dx, dz), side };
  }
  const { name, at, heading } = aircraft === 1 ? school.heron : school.wasp;
  const long = aircraft === 1 ? 2000 : 100;
  return { name, x: at[0], z: at[1], heading: (heading * Math.PI) / 180, long, side: -1 };
}

/** A place of the field, `along` its direction and `off` to the right, in the city. */
export const placeOn = (f: Field, along: number, off: number): [x: number, z: number] => [
  f.x + Math.sin(f.heading) * along + Math.cos(f.heading) * off,
  f.z - Math.cos(f.heading) * along + Math.sin(f.heading) * off,
];
