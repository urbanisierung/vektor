/** Everything here is invented: any likeness to a real team, driver or firm is to be replaced. */

export const TEAMS = [
  {
    name: "Heliotrope",
    short: "HEL",
    story: "Founded by two florists who never lift for turn one.",
  },
  { name: "Fathom", short: "FTH", story: "Boat builders who took their carbon ashore." },
  { name: "Cinnabar", short: "CIN", story: "The old red shed: many trophies, long ago." },
  { name: "Verdigris", short: "VDG", story: "A foundry team that improves with weather." },
  { name: "Kilnfire", short: "KLN", story: "Potters' money, and a temper to match." },
  {
    name: "Hoarfrost",
    short: "HOA",
    story: "From the far north, quickest when the track is cold.",
  },
  { name: "Yewdale", short: "YEW", story: "A valley workshop that does everything by hand." },
  { name: "Kittiwake", short: "KIT", story: "Former glider makers who trust air more than power." },
  { name: "Gorsefield", short: "GRS", story: "Farmers' sons with the fastest pit crew around." },
  { name: "Nightjar", short: "NJR", story: "Works through the night and says little." },
] as const;

export const DRIVERS = [
  { first: "Teun", last: "Vasterholt", code: "VAS", country: "NLD" },
  { first: "Ilario", last: "Quarenghi", code: "QUA", country: "ITA" },
  { first: "Maelle", last: "Corvaisier", code: "COR", country: "FRA" },
  { first: "Rhys", last: "Pemberly", code: "PEM", country: "GBR" },
  { first: "Kaito", last: "Onodera", code: "ONO", country: "JPN" },
  { first: "Caio", last: "Bramante", code: "BRM", country: "BRA" },
  { first: "Joren", last: "Haldorsen", code: "HAL", country: "NOR" },
  { first: "Anselm", last: "Rittberg", code: "RIT", country: "DEU" },
  { first: "Nerea", last: "Olabarri", code: "OLA", country: "ESP" },
  { first: "Tobiah", last: "Wrenfield", code: "WRE", country: "USA" },
  { first: "Arjun", last: "Velankar", code: "VEL", country: "IND" },
  { first: "Lachlan", last: "Dunmore", code: "DUN", country: "AUS" },
  { first: "Lisandro", last: "Quiroval", code: "QRV", country: "ARG" },
  { first: "Zofia", last: "Wierzban", code: "WIE", country: "POL" },
  { first: "Aleksi", last: "Puronen", code: "PUR", country: "FIN" },
  { first: "Thabo", last: "Mokwena", code: "MOK", country: "ZAF" },
  { first: "Emilio", last: "Zarandona", code: "ZAR", country: "MEX" },
  { first: "Linnea", last: "Ekstrand", code: "EKS", country: "SWE" },
  { first: "Mathis", last: "Aubrecht", code: "AUB", country: "AUT" },
  { first: "Ngaio", last: "Parata", code: "PAR", country: "NZL" },
] as const;

export const SPONSORS = [
  "Quellbrook Water",
  "Nimbrel",
  "Ottery & Vane",
  "Kestrova",
  "Pallidine",
  "Brimsole",
  "Tovaq",
  "Marrowby Tea",
  "Fennique",
  "Hexalume",
  "Drumlow Tools",
  "Orvessa",
  "Zibeline",
  "Cobblewren",
  "Sundrel",
  "Vellichor",
] as const;

export const TROPHY = {
  name: "The Lantern Cup",
  story: "A silver storm lamp, lit by the winner as the sun goes down.",
} as const;

/** The team of a car: the player's car `own` drives for `chosen`, and the two teams trade places. */
export const teamOf = (car: number, own: number, chosen: number): number => {
  const team = car % TEAMS.length;
  const home = own % TEAMS.length;
  if (team === home) return chosen;
  return team === chosen ? home : team;
};
