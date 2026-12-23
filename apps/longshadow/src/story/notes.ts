/** Letters, signs, reports, plates. */
import { Flag } from "@vektor/longshadow-wasm";
import { reading } from "./rules";
import { Told } from "./told";
import type { Note } from "./types";
import { WHERE } from "./where";

export const NOTES: readonly Note[] = [
  {
    id: "basket",
    title: "A note, pinned to a basket",
    spot: WHERE.welcome,
    say: [
      "Bram, she's asleep, so breathe quietly.",
      "If she wakes, sing. It doesn't matter what. If she goes out, she must have a hat.",
      "Mother says she isn't warm enough. Mother is wrong. Back by five. Ines",
    ],
    sets: [Told.basketRead],
  },
  {
    id: "curtains",
    title: "In the window of N. Pell",
    spot: WHERE.curtains,
    say: [
      "DARKNESS BY THE YARD",
      "One layer: thoughtful. Two layers: Sunday. Three layers: you may forget your name.",
      "Four layers to order only. No returns. You wouldn't find the shop.",
    ],
  },
  {
    id: "ferry",
    title: "On the jetty",
    spot: WHERE.ferry,
    say: [
      "FERRY. Next departure: when there is water.",
      "Passengers are kindly asked to bring some.",
      "(In pencil:) Greta, I'm just round the corner. J.",
    ],
  },
  {
    id: "wood",
    title: "Carved into a stump",
    spot: WHERE.wood,
    say: [
      "C. ASH AND A. ASH CUT THIS WOOD",
      "(Below it, later, less deep:) A. ASH SAID LEAVE SOME",
    ],
  },
  {
    id: "bellPlate",
    title: "A brass plate beside a bell",
    spot: WHERE.bellPlate,
    say: [
      "THE BELL OF SIX",
      "Rung when the day's burning is done, so that the fires are banked and everybody goes home.",
    ],
  },
  {
    id: "report",
    title: "Weather report, this morning",
    spot: WHERE.report,
    when: { not: [reading("tarn")] },
    say: ["Same.", "(In another hand:) but slightly."],
  },
  {
    id: "different",
    title: "Weather report, this morning",
    spot: WHERE.report,
    when: { has: [reading("tarn")] },
    say: ["Different.", "(In another hand, nothing. There's a small drawing of a goat.)"],
  },
  {
    id: "reports",
    title: "Weather reports, bound, volume 23",
    spot: WHERE.reports,
    say: [
      "Same, but slightly. Same, but slightly. Same, but slightly.",
      "Same, but slightly. Same (I had a cold), but slightly. Same, but slightly.",
      "Same, but slightly. A bird! No. Same, but slightly.",
    ],
  },
  {
    id: "warning",
    title: "A letter, the seal unbroken",
    spot: WHERE.warning,
    say: [
      "To the keeper of the Needle. By our quickest boy. Four o'clock.",
      "The tarn is over the mark. The hill above Sallow is moving. Ring now.",
      "If I am wrong they will laugh at us both, and I shall enjoy it very much. Halla",
    ],
    sets: [Told.warningRead],
  },
  {
    id: "handbook",
    title: "The Keeper's Book, page one",
    spot: WHERE.handbook,
    say: [
      "The keeper does not make the hours. The keeper lets them by.",
      "Wind the works at six. Oil on Fridays. Do not lean on the balance.",
      "Whoever is out of earshot, use your arms. The signs are on the mirrors. Teach them to the children first.",
    ],
  },
  {
    id: "stone",
    title: "On a fallen stone",
    spot: WHERE.stone,
    say: [
      "CORRIE WOOD AT NINE. THE STAIR AT NOON. SALLOW AT TWENTY TO FIVE.",
      "EACH ITS OWN AND NONE FOR LONG",
    ],
  },
  {
    id: "proposal",
    title: "A letter on the teacher's desk",
    spot: WHERE.proposal,
    when: { not: [Flag.HOUR_STRUCK] },
    say: [
      "Dear Edda, I am building, a mill. It has, a kitchen. I have thought, about it, and it has room, for two. Bram",
      "(In red, seven commas are crossed out. In the margin: Breathe, Bram.)",
      "(At the bottom, in red, underlined:) Yes. But see me about the commas. E. Q.",
    ],
    sets: [Told.proposalRead],
  },
  {
    id: "sallow",
    title: "At the end of the village",
    spot: WHERE.sallow,
    say: [
      "SALLOW. PLEASE DRIVE SLOWLY. CHILDREN.",
      "(On a newer board, nailed over it:) DO NOT LIGHT A LAMP HERE. DO NOT WAKE ONE ALONE. THEY RUN HOME.",
    ],
  },
  {
    id: "heap",
    title: "At the heap",
    spot: WHERE.heap,
    say: [
      "LIND AND LIND. BEST SHADE IN THE VALLEY. NINE METRES DEEP, SLEEPS FOUR.",
      "ROCK FREE TO TAKE AWAY. PLEASE. TAKE ROCK.",
    ],
  },
  {
    id: "school",
    title: "On the school door",
    spot: WHERE.school,
    say: [
      "SCHOOL FOR HOW TO SLEEP. Headmaster: Pim.",
      "First year: lying down. Second year: staying down. Third year: dreams (bring your own).",
    ],
  },
  {
    id: "log",
    title: "Log of the ship Patience",
    spot: WHERE.log,
    say: [
      "Low water. Waiting. Low water. Waiting. Collar pressed.",
      "Low water. Waiting. A gull came by and was no help.",
      "Low water. If it comes in and I'm not here, it will think that I didn't mean it. Waiting.",
    ],
  },
  {
    id: "table",
    title: "A card on a laid table",
    spot: WHERE.table,
    say: [
      "RESERVED. Two persons. Six o'clock.",
      "(On the back, in small letters:) Do not talk about ships all evening.",
    ],
  },
  {
    id: "bed",
    title: "On the pillow of a made bed",
    spot: WHERE.made,
    say: ["Lie down when it's over. O. M.", "(It's a note to herself.)"],
  },
  {
    id: "cradle",
    title: "Tied to a cradle",
    spot: WHERE.cradle,
    say: [
      "For when she comes up with Ines on Sunday.",
      "Extra blanket underneath. DO NOT TELL INES.",
    ],
  },
  {
    id: "plate0",
    title: "A brass plate: a figure with one arm raised",
    spot: WHERE.plate0,
    say: ["HOLD.", "One arm, straight up. Keep it there until you are answered."],
    sets: [Told.signs],
  },
  {
    id: "plate1",
    title: "A brass plate: a figure with both arms raised",
    spot: WHERE.plate1,
    say: ["LET GO.", "Both arms, straight up. The other one will know what is meant."],
    sets: [Told.signs + 1],
  },
  {
    id: "plate2",
    title: "A brass plate: a figure with a hand on its hat",
    spot: WHERE.plate2,
    say: ["I SEE YOU.", "Hand on the hat. There's no answer to this one. It is the answer."],
    sets: [Told.signs + 2],
  },
  {
    id: "plate3",
    title: "A brass plate: a figure with a hand at its ear",
    spot: WHERE.plate3,
    say: ["SAY IT AGAIN.", "Hand at the ear. Nobody minds. It's a big valley."],
    sets: [Told.signs + 3],
  },
];
