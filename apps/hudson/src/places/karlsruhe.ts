import { SIGHTS } from "../landmarks/karlsruhe/list";
import type { Label, Place } from "./place";

const land = (name: string, x: number, z: number): Label => ({ name, x, z, water: false });
const water = (name: string, x: number, z: number): Label => ({ name, x, z, water: true });

export const KARLSRUHE: Place = {
  id: "karlsruhe",
  name: "Karlsruhe",
  sim: 1,
  base: "cities/karlsruhe/",
  town: { front: "karlsruhe", white: true },
  // 29 March to 24 October.
  clock: { latitude: 48.93, longitude: 8.28, behind: -1, summer: [88, 297] },
  starts: [
    { index: 3, name: "Over the Hardtwald, towards the palace" },
    { index: 4, name: "Down the Rhine, towards the bridges of Maxau" },
    { index: 5, name: "Towards Baden-Baden and the Black Forest" },
  ],
  // The palace with its tower and wings, the pyramid, hills behind, trees and the Rhine.
  outline:
    "M0 150H70L96 128H120V120H168V112H226V98H246V44H250V34L260 22L270 34V44H274V98H294V112H352V120H400V128H424L450 150H520M250 44H270M246 58H274M120 128V150M168 120V150M352 120V150M400 128V150M226 112V150M294 112V150M130 136H158M178 130H216M304 130H342M362 136H390M242 150V128Q260 112 278 128V150M30 150L44 118L58 150M462 150L476 118L490 150M0 96Q60 60 110 84T226 88M294 88Q340 66 400 78T520 58M20 164H150M190 170H330M370 162H520",
  end: "The map ends here: you were turned round.",
  fog: "Fog over the Rhine",
  labels: [
    land("Karlsruhe", 9050, -8500),
    land("Baden-Baden", -2940, 18_812),
    land("Rastatt", -5558, 7996),
    land("Durlach", 14_152, -7607),
    land("Ettlingen", 9310, -1166),
    land("Gernsbach", 3949, 18_512),
    land("Gaggenau", 2779, 14_103),
    land("Kuppenheim", -1902, 11_327),
    land("Malsch", 3876, 5219),
    land("Muggensturm", 0, 6108),
    land("Durmersheim", -219, -888),
    land("Rheinstetten", 1828, -4220),
    land("Mühlburg", 5705, -8995),
    land("Daxlanden", 3657, -7440),
    land("Neureut", 7679, -12_771),
    land("Hagenbach", -2194, -9772),
    land("Wörth", -1463, -13_326),
    land("Kandel", -6143, -16_991),
    land("Lauterbourg", -7314, -4775),
    land("Seltz", -12_726, 3887),
    land("Iffezheim", -10_020, 12_215),
    land("Hügelsheim", -11_921, 14_103),
    land("Sinzheim", -8264, 18_656),
    land("Stutensee", 14_627, -14_992),
    land("Waldbronn", 14_627, 1110),
    land("Karlsbad", 17_552, 2221),
    land("Bad Herrenalb", 11_775, 14_770),
    land("Marxzell", 11_921, 7551),
    land("Grötzingen", 16_017, -8551),
    land("Jockgrim", -366, -18_101),
    land("Hardtwald", 9300, -14_500),
    land("Bienwald", -11_500, -12_000),
    land("Black Forest", 13_600, 11_000),
    water("Rhine", 60, -6600),
    water("Rhine", -9700, 5200),
    water("Goldkanal", -7300, 900),
    water("Murg", 1500, 12_900),
    water("Alb", 10_700, 1700),
  ],
  sights: SIGHTS,
  quiet: [],
};
