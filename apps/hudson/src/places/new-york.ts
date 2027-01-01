import { SIGHTS } from "../landmarks/list";
import type { Label, Place } from "./place";

/** Metres of a latitude and longitude, see docs/plan/hudson/README.md. */
export const at = (lat: number, lon: number): { x: number; z: number } => ({
  x: Math.round((lon + 73.97) * 84_358),
  z: Math.round((40.73 - lat) * 111_050),
});
const land = (name: string, lat: number, lon: number): Label => ({
  name,
  ...at(lat, lon),
  water: false,
});
const water = (name: string, lat: number, lon: number): Label => ({
  name,
  ...at(lat, lon),
  water: true,
});

/** The World Trade Center: named on the map and in the menu, never a sight to find, to mark or to fly to. */
const QUIET: readonly string[] = ["one-world-trade", "memorial"];

export const NEW_YORK: Place = {
  id: "new-york",
  name: "New York",
  sim: 0,
  base: "",
  // 8 March to 31 October.
  clock: { latitude: 40.73, longitude: -73.97, behind: 5, summer: [67, 304] },
  starts: [
    { index: 0, name: "Upper Bay, towards Lower Manhattan" },
    { index: 1, name: "Down the Hudson at the George Washington Bridge" },
    { index: 2, name: "East River, towards the Brooklyn Bridge" },
  ],
  outline:
    "M0 150H40V120H62V132H80V96H104V150H118V108H128V92H140V150H156V118H178V100H184V74H190V58H193V30H195V58H198V74H204V100H210V150H224V112H248V126H262V84H270V70H273V48H275V70H278V84H286V150H300V104H322V138H340V150M356 150V70H372V150M460 150V70H476V150M330 128Q350 100 364 74Q416 160 468 74Q482 100 502 128M330 128H502M20 164H150M190 170H330M370 162H520",
  fog: "Fog over the harbour",
  /** Boroughs, quarters and waters, each about at its middle. */
  labels: [
    land("Financial District", 40.7075, -74.009),
    land("Tribeca", 40.718, -74.0085),
    land("SoHo", 40.7233, -74.0019),
    land("Chinatown", 40.7158, -73.997),
    land("Lower East Side", 40.715, -73.984),
    land("East Village", 40.7265, -73.9815),
    land("Greenwich Village", 40.7335, -74.0005),
    land("Chelsea", 40.7465, -74.0014),
    land("Midtown", 40.7549, -73.984),
    land("Upper West Side", 40.787, -73.9754),
    land("Upper East Side", 40.7736, -73.956),
    land("Harlem", 40.8116, -73.9465),
    land("Washington Heights", 40.8417, -73.9394),
    land("South Bronx", 40.8176, -73.9182),
    land("Astoria", 40.7644, -73.9235),
    land("Long Island City", 40.7447, -73.9485),
    land("Flushing", 40.7654, -73.83),
    land("Greenpoint", 40.7305, -73.9515),
    land("Williamsburg", 40.714, -73.956),
    land("Brooklyn Heights", 40.696, -73.9937),
    land("Park Slope", 40.671, -73.98),
    land("Bedford-Stuyvesant", 40.6872, -73.9418),
    land("Red Hook", 40.675, -74.01),
    land("Bay Ridge", 40.626, -74.03),
    land("Flatbush", 40.6521, -73.9589),
    land("Staten Island", 40.63, -74.11),
    land("Jersey City", 40.7178, -74.06),
    land("Hoboken", 40.744, -74.0324),
    land("Newark", 40.7357, -74.1724),
    water("Hudson River", 40.76, -74.01),
    water("East River", 40.7375, -73.966),
    water("Harlem River", 40.835, -73.933),
    water("Upper Bay", 40.67, -74.045),
    water("Lower Bay", 40.565, -74.05),
    water("The Narrows", 40.607, -74.046),
    water("Newark Bay", 40.67, -74.145),
    water("Jamaica Bay", 40.618, -73.83),
    water("Flushing Bay", 40.77, -73.855),
  ],
  sights: SIGHTS.filter((s) => !QUIET.includes(s.id)),
  quiet: SIGHTS.filter((s) => QUIET.includes(s.id)),
  /** About the World Trade Center. */
  avoid: { ...at(40.712, -74.0125), radius: 450 },
};
