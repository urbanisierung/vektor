import { SIGHTS } from "../landmarks/cinqueterre/list";
import { land, type Place, water } from "./place";

export const CINQUETERRE: Place = {
  id: "cinqueterre",
  name: "Cinque Terre",
  sim: 9,
  base: "cities/cinqueterre/",
  town: { front: "cinqueterre", white: true },
  clock: { latitude: 44.09, longitude: 9.8, behind: -1, summer: [88, 297] },
  peaks: { snow: 4000, trees: 3000, rock: [0.5, 0.51, 0.52] },
  starts: [
    { index: 24, name: "Along the five villages" },
    { index: 25, name: "Round the island to Portovenere" },
  ],
  outline:
    "M0 60Q60 40 110 62L170 90L200 118V104H212V88H224V100H232V78H246V94H254V70H268V90H278V82H290V104H300V96H314V116H326V128H342L360 142M200 118L212 150M342 128L352 150M246 78L250 66L254 78M0 100L60 108L120 124L176 146M0 84L50 90L110 104L180 130M212 150Q222 144 232 150T252 150T272 150T292 150T312 150T332 150T352 150T372 150T392 150M400 142H440L434 152H406ZM420 142V112L440 138M30 164H190M230 168H380M420 164H520M380 60Q430 40 520 52",
  end: "The map ends here: you were turned round.",
  fog: "Fog over the sea",
  labels: [
    land("Monterosso", -11_594, -6219),
    land("Vernazza", -9291, -4986),
    land("Corniglia", -7236, -3298),
    land("Manarola", -5645, -1855),
    land("Riomaggiore", -4989, -1033),
    land("Portovenere", 2718, 4331),
    land("Palmaria", 3438, 5441),
    land("Tino", 4078, 6996),
    land("La Spezia", 1999, -1444),
    land("Lerici", 8875, 1555),
    land("Levanto", -15_032, -8884),
    land("Punta Mesco", -13_353, -4900),
    land("Sarzana", 12_793, -2332),
    land("Carrara", 18_949, 1222),
    land("San Terenzo", 8100, 560),
    land("Bocca di Magra", 14_900, 4300),
    land("Tellaro", 10_314, 3220),
    water("Ligurian Sea", -7000, 6000),
    water("Gulf of La Spezia", 5400, 1800),
    water("Magra", 14_000, 2700),
  ],
  sights: SIGHTS,
  quiet: [],
};
