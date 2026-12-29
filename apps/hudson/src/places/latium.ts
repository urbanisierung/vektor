import { SIGHTS } from "../landmarks/latium/list";
import { land, type Place, water } from "./place";

export const LATIUM: Place = {
  id: "latium",
  name: "Rome",
  sim: 10,
  base: "cities/latium/",
  town: { front: "latium", white: true },
  clock: { latitude: 41.84, longitude: 12.38, behind: -1, summer: [88, 297] },

  starts: [
    { index: 26, name: "In from the sea, over the mouth of the Tiber" },
    { index: 27, name: "Towards the dome of St Peter's" },
  ],
  outline:
    "M0 150H46V130H84V150M84 150V122H150V112H168V104Q170 66 200 58V46H204V40H206V46H210V58Q240 66 242 104V112H260V122H326V150M168 104H242M176 92Q205 84 234 92M96 150V130M110 150V130M124 150V130M138 150V130M272 150V130M286 150V130M300 150V130M314 150V130M340 150V104Q392 90 444 104V150M340 120H444M340 136H444M356 150V140Q361 134 366 140V150M378 150V140Q383 134 388 140V150M400 150V140Q405 134 410 140V150M422 150V140Q427 134 432 140V150M444 138H520M470 138V110Q458 108 460 100Q470 88 484 92Q500 92 498 102Q490 110 474 110M0 84Q60 58 130 66M260 60Q360 34 520 58M24 164H180M220 170H350M390 162H510",
  end: "The map ends here: you were turned round.",
  fog: "Fog along the Tiber",
  labels: [
    land("Vatican City", 5800, -6900),
    land("Trastevere", 7300, -5300),
    land("Colosseum", 9305, -5400),
    land("Termini", 10_035, -6774),
    land("Villa Borghese", 9305, -8240),
    land("EUR", 7074, 366),
    land("Appian Way", 11_694, -1333),
    land("Ciampino", 17_748, 4442),
    land("Fiumicino", -12_689, 7551),
    land("Ostia", -8376, 11_993),
    land("Ostia Antica", -7381, 9328),
    land("Fregene", -15_011, -1666),
    land("Foro Italico", 6195, -10_428),
    land("Garbatella", 8900, -2300),
    land("Monte Mario", 5500, -9100),
    land("Testaccio", 8000, -3900),
    land("Prati", 7000, -7700),
    water("Tyrrhenian Sea", -16_500, 12_000),
    water("Tiber", 1500, 4700),
    water("Trajan's Harbour", -9700, 6750),
  ],
  sights: SIGHTS,
  quiet: [],
};
