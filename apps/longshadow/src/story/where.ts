/**
 * Where people stand and letters lie. Whoever builds a place moves its entries to where they
 * belong. Metres in the world, x east, z south; `yaw` as in `Spot`.
 */
import { Place } from "@vektor/longshadow-wasm";
import type { Spot } from "./types";

const at = (place: number, x: number, z: number, yaw = 0): Spot => ({ place, at: [x, z], yaw });

/** On a floor above the ground, `y` metres above the sea. */
const up = (place: number, x: number, z: number, y: number, yaw = 0): Spot => ({
  ...at(place, x, z, yaw),
  y,
});

export const WHERE = {
  // People
  bram: at(Place.haverley, -413, 411, 2.48),
  nettie: at(Place.haverley, -435, 426, -1.19),
  corvin: at(Place.corrieWood, -541, -471, 0.88),
  halla: at(Place.stair, 42.6, -701, 1.57),
  emmet: at(Place.stair, 62, -698, 1.86),
  jory: at(Place.glasswater, -401.5, 149.4, 1.17),
  marit: at(Place.burn, 625, 388, 0.56),
  dov: at(Place.burn, 631, 374, 2.07),
  pim: at(Place.burn, 611, 382, -1.35),
  aune: at(Place.saltreach, 148, 778.4, 3.14),
  oda: up(Place.needle, 3.7, 0, 215.38, -1.57),
  // Held people of Sallow, and Ines on the road below. Veit sits on Frida's arm, Edda has the three children before
  // her: whoever moves one moves the others with them.
  ines: at(Place.sallow, 343.45, -90.26, 1.83),
  henrik: at(Place.sallow, 397.17, -106.93, 1.93),
  osric: at(Place.sallow, 396.4, -105.17, 1.73),
  frida: at(Place.sallow, 399.71, -105.95, 1.83),
  veit: at(Place.sallow, 399.44, -105.78, -1.28),
  lotte: at(Place.sallow, 396.6, -99.01, -2.88),
  hanne: at(Place.sallow, 400.12, -97.47, -2.34),
  piet: at(Place.sallow, 401.11, -96.49, 1.83),
  matthis: at(Place.sallow, 398.43, -96.81, -2.88),
  greta: at(Place.sallow, 405.88, -120.03, -1.31),
  ilse: at(Place.sallow, 406.88, -119.78, 1.83),
  agnes: at(Place.sallow, 418.86, -122.57, 0.26),
  tobias: at(Place.sallow, 425.76, -101.44, -2.88),
  edda: at(Place.sallow, 436.88, -128.75, 1.83),
  lukas: at(Place.sallow, 436.78, -127.95, 1.83),
  sanne: at(Place.sallow, 436.42, -128.32, 1.83),
  benno: at(Place.sallow, 436.09, -128.22, 1.83),
  anselm: at(Place.sallow, 432.96, -146.44, 2.46),
  wilma: at(Place.sallow, 431.41, -149.13, -0.34),
  joost: at(Place.sallow, 430.75, -145.43, -1.34),
  karl: at(Place.sallow, 434.81, -146.11, 1.76),
  // The evening after: a table on the green at Haverley, and who sits where
  henrikHome: at(Place.haverley, -420, 435, 0.0),
  osricHome: at(Place.haverley, -417, 432, 0.29),
  fridaHome: at(Place.haverley, -412, 433, 0.63),
  veitHome: at(Place.haverley, -412, 428, 0.93),
  lotteHome: at(Place.haverley, -408, 426, 1.25),
  hanneHome: at(Place.haverley, -410, 422, 1.57),
  pietHome: at(Place.haverley, -408, 418, 1.89),
  matthisHome: at(Place.haverley, -412, 416, 2.21),
  gretaHome: at(Place.haverley, -412, 411, 2.51),
  ilseHome: at(Place.haverley, -417, 412, 2.85),
  agnesHome: at(Place.haverley, -420, 409, 3.14),
  tobiasHome: at(Place.haverley, -423, 412, -2.85),
  eddaHome: at(Place.haverley, -428, 411, -2.51),
  lukasHome: at(Place.haverley, -428, 416, -2.21),
  sanneHome: at(Place.haverley, -432, 418, -1.89),
  bennoHome: at(Place.haverley, -430, 422, -1.57),
  anselmHome: at(Place.haverley, -432, 426, -1.25),
  wilmaHome: at(Place.haverley, -428, 428, -0.93),
  joostHome: at(Place.haverley, -428, 433, -0.63),
  karlHome: at(Place.haverley, -423, 432, -0.29),
  inesHome: at(Place.haverley, -423, 402, 0.0),
  odaHome: at(Place.haverley, -403, 412, 2.01),
  bramHome: at(Place.haverley, -408, 408, 2.36),
  nettieHome: at(Place.haverley, -437, 428, -1.13),
  joryHome: at(Place.haverley, -436, 418, -1.7),
  corvinHome: at(Place.haverley, -435, 412, -2.06),
  auneHome: at(Place.haverley, -405, 432, 0.9),
  dovHome: at(Place.haverley, -416, 438, 0.22),
  maritHome: at(Place.haverley, -420, 438, 0.0),
  pimHome: at(Place.haverley, -425, 437, -0.29),
  hallaHome: at(Place.stair, 52, -686, 1.25),
  emmetHome: at(Place.stair, 54, -686, 1.29),
  // Letters, reports, plates, signs
  welcome: at(Place.haverley, -400, 436, 0.9),
  curtains: at(Place.haverley, -437, 429, -1.08),
  ferry: at(Place.glasswater, -403, 148.8, -1.18),
  wood: at(Place.corrieWood, -545, -459.5, -0.4),
  report: at(Place.stair, 42.4, -699, 1.57),
  reports: at(Place.stair, 45.6, -695.3, 3.14),
  warning: up(Place.needle, -1.4, 2.2, 158.88, 3.14),
  bellPlate: { ...at(Place.corrieWood, -577, -498.2), y: 111.6 },
  handbook: at(Place.needle, -6, 50, -0.98),
  proposal: at(Place.sallow, 437.35, -127.74, -1.31),
  sallow: at(Place.sallow, 370, -91, -1.19),
  heap: at(Place.burn, 649, 378, -1.2),
  school: at(Place.burn, 608, 384, -1.25),
  log: { ...at(Place.saltreach, 157.6, 788.9, 1.99), y: 39.05 },
  table: at(Place.saltreach, 148, 779.5, -0.2),
  made: up(Place.needle, -1.4, -2.6, 129.73, 0.0),
  cradle: up(Place.needle, -1.4, -2.6, 197.53, 0.0),
  stone: at(Place.needle, 20, 56, 1.11),
  // On the four hilltops, in the order of `Flag.HELIOGRAPHS`, at `HELIOGRAPHS` in crates/longshadow/src/map.rs
  plate0: at(Place.haverley, -278, 278, -2.03),
  plate1: at(Place.corrieWood, -354, -130, 0.97),
  plate2: at(Place.sallow, 366, -506, -2.47),
  plate3: at(Place.saltreach, 242, 754, 2.2),
} as const satisfies Readonly<Record<string, Spot>>;
