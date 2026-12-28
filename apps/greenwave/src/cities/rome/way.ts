/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-450, -1380], // Lungotevere in Augusta
    [-406, -1190], // Lungotevere in Augusta
    [-406, -994], // Ponte Cavour
    [-537, -1005], // Lungotevere Prati
    [-1146, -1055], // Piazza Adriana
    [-1330, -873], // Castel Sant'Angelo
    [-1500, -706], // Via della Conciliazione
    [-1772, -680], // St Peter's Square
    [-1370, -645], // Borgo Santo Spirito
    [-1300, -575], // Ponte Vittorio Emanuele
    [-1031, -306], // Corso Vittorio Emanuele
    [-907, -202], // Corso Vittorio Emanuele
    [-286, 94], // Largo Argentina
    [-125, 116], // Via delle Botteghe Oscure
    [81, 128], // Piazza d'Aracoeli
    [50, 390], // Theatre of Marcellus
    [118, 858], // Bocca della Verità
    [270, 950], // Circus Maximus
    [763, 1232], // Via di San Gregorio
    [1190, 590], // Colosseum
    [738, 415], // Via dei Fori Imperiali
    [330, 95], // Via dei Fori Imperiali
    [161, -60], // Piazza Venezia
  ],
  links: [],
  streets: [
    [
      [-1330, -873],
      [-1298, -832],
      [-1290, -732],
      [-1300, -714],
      [-1330, -709],
      [-1500, -706],
      [-1680, -702],
      [-1730, -698],
      [-1772, -680],
      [-1791, -645],
      [-1794, -624],
    ],
    [
      [1001, 502],
      [940, 495],
      [872, 510],
      [738, 415],
      [614, 334],
      [553, 281],
      [393, 155],
      [308, 77],
      [258, 50],
    ],
  ],
  centred: true,
  passages: [
    [-1839.6, -815.9], // The Passetto
    [209.9, 78.3], // Steps
    [-1717.8, -625.5], // Beside the colonnade
    [-1729.3, -616.5],
    [-1725.8, -647.1],
    [-1740.3, -632.4],
  ],
};
