/** Las Vegas: our own arrangement. A first sketch: pits, stands, walls. */
import type { Hours } from "../sky";
import type { Circuit } from "./circuit";

const HOURS: Hours = {
  // Three quarters of an hour after sunset: violet over the last band of light behind the mountains.
  dusk: {
    up: 4,
    from: 272,
    sun: [0, 0, 0],
    sky: 0.75,
    clouds: 0,
    haze: 0.00003,
    mist: { density: 0.0001, height: 60, depth: 120 },
    exposure: 1.85,
    lamps: 1,
    night: 0.12,
  },
};

export const LASVEGAS: Circuit = {
  folder: "lasvegas",
  name: "Mojave",
  laps: 5,
  medals: { gold: 93, silver: 98, bronze: 105 },
  venue: {
    pits: {
      side: "right",
      from: -54,
      to: 110,
      lane: 17,
      doors: 27,
      back: 118,
      first: -45,
      bay: 15,
    },
    tribunes: [
      { kind: "main", s: -30, side: "left", behind: 5, bays: 12 },
      { kind: "roofed", s: 132, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 372, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 1432, side: "left", behind: 6, bays: 6 },
      { kind: "roofed", s: 1688, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 1936, side: "right", behind: 6, bays: 6 },
      { kind: "roofed", s: 2172, side: "right", behind: 6, bays: 6 },
    ],
    banks: [],
    things: [],
    bridges: [],
    boards: [],
    posts: [
      [60, "right"],
      [382, "right"],
      [910, "left"],
      [1442, "left"],
      [1698, "right"],
      [1906, "right"],
      [2102, "right"],
      [2562, "left"],
      [2854, "right"],
      [3090, "right"],
      [3580, "right"],
      [4070, "right"],
      [4560, "right"],
      [5046, "right"],
      [5510, "right"],
      [5966, "right"],
    ],
    masts: { every: 44, behind: 2.5, roofs: 5 },
    fields: [],
    helipad: { s: -205, side: "right", behind: 95 },
  },
  barriers: {
    left: {
      base: [
        { from: 6018, to: 160, kind: "concrete" },
        { from: 160, to: 6018, kind: "concrete" },
      ],
      tyres: [],
      openings: [],
    },
    right: {
      base: [
        { from: 6018, to: 6162, kind: "concrete" },
        { from: 6162, to: 125, kind: "none" },
        { from: 125, to: 160, kind: "concrete" },
        { from: 160, to: 6018, kind: "concrete" },
      ],
      tyres: [],
      openings: [],
    },
    braking: [
      { s: 1467, side: "left" },
      { s: 5071, side: "right" },
    ],
    boards: [150, 100, 50],
  },
  painted: [],
  humps: [],
  look: {
    first: "dusk",
    hours: HOURS,
    city: true,
    towers: {
      streets: [10, 6.4, 3],
      windows: [2.6, 1.9, 1.1],
      glass: [
        [0.75, 0.9, 1.05],
        [1.3, 0.85, 0.42],
        [0.6, 0.62, 0.68],
      ],
      edges: [
        [7, 1, 5],
        [1.2, 3.4, 8],
        [8, 4.6, 1.4],
        [1.2, 6.5, 3.4],
      ],
    },
    far: "mown",
  },
};
