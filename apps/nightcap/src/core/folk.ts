/** The town of sixty beds: who they are, what they do when they are put to bed, and what they say in the morning. */
export interface Person {
  name: string;
  trade: string;
  /** How they fall asleep for good. */
  bed: string;
  /** What is told the next day. */
  morning: string;
  /** Pattern and colour of the nightshirt, colour of the cap, build 0 to 2. */
  shirt: number;
  hue: number;
  cap: number;
  build: number;
}
export const SHIRTS = ["stripes", "dots", "checks", "plain", "stars", "patches"] as const;
export const HUES = 8;
/** Name, trade, evening, morning. Twelve for each part of the town. */
const TOLD: readonly (readonly [string, string, string, string])[] = [
  ["Oda Strohm", "thatcher", "pulls the blanket straight like a roof.", "found straw in both slippers and says it is the new fashion."],
  ["Bertil Knoop", "goose keeper", "makes room for the goose first.", "was woken by the goose, who wanted to know everything."],
  ["Minna Halm", "broom maker", "sweeps the pillow, then lies down.", "has swept the roof. Nobody had asked, everybody is pleased."],
  ["Jory Pell", "well digger", "sleeps with one hand hanging down, feeling for water.", "dreamt of a tunnel and drew it on the breakfast table."],
  ["Hedda Quist", "candle maker", "blows out a candle that is not there.", "smells of honey and does not know why the cat follows."],
  ["Fenn Abbot", "hedge cutter", "turns round three times, like a dog.", "has trimmed the bed fringe into a very neat rabbit."],
  ["Lotte Brask", "dairymaid", "counts cows and falls asleep at two.", "says the third cow was a cloud."],
  ["Tammo Reet", "roof ladder man", "climbs in from the foot of the bed.", "is a little afraid of heights, but only when awake."],
  ["Wilma Oake", "jam cook", "tucks a spoon under the pillow.", "asks who has eaten the snow from the porch, with a spoon."],
  ["Corin Vale", "shepherd", "whistles once, and is gone.", "lost no sheep last night, but one slipper."],
  ["Agnes Tull", "bride", "sleeps in the veil.", "has married the right one. It says so in the register."],
  ["Paul Dimmer", "bridegroom", "sleeps in the hat.", "danced until two, and from two to five on the roof."],

  ["Marit Sluys", "lock keeper", "closes both eyes, first the left, then the right.", "has let the water in, and out, and is quite dry."],
  ["Osk Barend", "ferryman", "rows two strokes and drifts off.", "charged nobody for the crossing. Nobody was awake to pay."],
  ["Neele Tromp", "washerwoman", "folds the blanket's corners in.", "found eleven nightcaps on the line and has washed them all."],
  ["Hanno Wiek", "eel smoker", "sleeps bent, like the merchandise.", "swam the canal in a dream. The towel is wet."],
  ["Sanne Loh", "bridge painter", "yawns in two colours.", "has a pillow feather in the paint and calls it a cloud."],
  ["Klaas Mudde", "dredger", "sinks in, deep, and stays.", "says the bottom of the canal is very tidy, considering."],
  ["Trine Voss", "net mender", "ties the blanket to the bedpost.", "has a knot in the nightshirt that nobody can undo."],
  ["Emmo Dorn", "postman", "puts the slippers through the letter slot.", "delivered three letters last night, all to the right address."],
  ["Gesa Plum", "swimming teacher", "takes a deep breath and keeps it.", "gives a medal to somebody who does not remember why."],
  ["Lars Ibsen Roe", "oarsman", "lies down with the back to the front.", "has blisters on both hands and no boat."],
  ["Dorte Finn", "coxswain", "whispers: and stop.", "is hoarse, though it was a quiet night."],
  ["Piet Ankum", "reed cutter", "rustles a while.", "says the pillows on the canal were not theirs, but good."],

  ["Runa Stiegl", "goatherd", "lies on the wardrobe. It is allowed.", "has two hoof prints on the windowsill and will not explain."],
  ["Alban Russ", "chimney sweep", "leaves a black ear on the white pillow.", "swept four chimneys last night, from inside."],
  ["Philomena Amsel", "singer", "holds the last note until it falls asleep.", "says it was a full house, and nobody left."],
  ["Kuno Berg", "stair builder", "goes to bed one step at a time.", "has counted: three hundred and nine, and no banister."],
  ["Sefa Lind", "cat keeper", "makes do with the edge of the bed.", "was forgiven by both cats before breakfast."],
  ["Tobias Horn", "alpine horn player", "snores in fifths.", "has been asked to snore at the summer fair."],
  ["Vroni Klamm", "rope maker", "winds the blanket up, neatly.", "says that one good rope would have saved everybody the trouble."],
  ["Egon Pfiff", "kettle mender", "simmers down.", "let off steam on the roof, and feels much better."],
  ["Ilse Storch", "midwife", "puts the stork's bill on the bedside table.", "sent the stork home at six, with thanks."],
  ["Matthis Grat", "surveyor", "lies exactly level.", "has measured the hill again. It has not moved."],
  ["Nanni Föhn", "baker", "leaves the door open for the dough.", "was up at four, as always, only this time on the ground."],
  ["Balthasar Zink", "cello player", "takes the inside of the bed, the cello the outside.", "dreamt of a goat that kept time."],

  ["Brannock Hey", "stevedore", "the bed says something, and gives in.", "broke only one floor, and has mended two."],
  ["Isa Moor", "net dyer", "leaves blue footprints as far as the bed.", "is being followed by a blue cat."],
  ["Hauke Tide", "pilot", "drops anchor.", "brought them all in without a light, and will tell it for years."],
  ["Grit Sandvik", "crane driver", "sets down softly, a hand above the sheet.", "lifted nothing yesterday but a cup, they say."],
  ["Ole Krabbe", "fishmonger", "wraps up in yesterday's news.", "is in today's."],
  ["Wiebke Tonn", "cooper", "rolls in.", "has slept round, and is in the best of moods."],
  ["Jasper Lund", "ship's carpenter", "knocks on the bed: sound.", "has marked all rotten boards with chalk. One chalk mark is on the ceiling."],
  ["Femke Aal", "harbour master", "logs the time and closes the book.", "wrote: calm night, sixty arrivals, all barefoot."],
  ["Knut Broder", "glazier", "takes off glasses that are not there.", "will put the skylight back, for the third time this winter."],
  ["Tilla Groth", "sail maker", "billows, and settles.", "sewed a pocket on the nightshirt, for next time."],
  ["Bram Holt", "night porter", "holds the door for a dream.", "did not see a thing. That is the job."],
  ["Merle Sund", "lighthouse keeper", "turns over every twelve seconds.", "slept with the light on. Somebody has to."],

  ["Anselm Uhr", "clockmaker", "is asleep at ten sharp.", "says that both clocks are right, only not together."],
  ["Cosima Glock", "bell ringer", "puts wool in the ears, too late.", "has greased the rope and apologised to the square."],
  ["Ferdinand Hahn", "poultry dealer", "is not on speaking terms with the cock.", "has moved the cock. It was moved by nothing."],
  ["Leonie Marx", "teacher", "corrects the pillow.", "gave everybody a good mark for attendance."],
  ["Gustav Seidl", "tailor", "sleeps cross-legged.", "is letting out sixty nightshirts for walking room."],
  ["Theres Bohm", "chestnut seller", "keeps both hands warm.", "gives everybody who was up there a bag of chestnuts."],
  ["Ruprecht Vogt", "mayor", "makes a short speech. It is not short.", "has declared the roofs a public footpath."],
  ["Dela Winter", "florist", "waters the night table.", "has frost flowers on the window and is jealous."],
  ["Severin Buch", "librarian", "whispers: quiet, please.", "has found the book about sleepwalking. It was overdue."],
  ["Ottilie Kranz", "hatter", "puts the cap on a stand of its own.", "takes orders for bobbles. There is a waiting list."],
  ["Emil Sparr", "bank clerk", "counts the stars, and it adds up.", "says that not one is missing. Not a single one."],
  ["Nora Lichte", "lamplighter", "puts out the moon, or thinks so.", "came home last, and has seen all the windows lit."],
]; // prettier-ignore

export const FOLK: readonly Person[] = TOLD.map(([name, trade, bed, morning], i) => ({
  name,
  trade,
  bed,
  morning,
  // Sixteen kinds of nightshirt in all.
  shirt: ((i * 7) % 16) % SHIRTS.length,
  hue: (((i * 7) % 16) * 5 + Math.floor(((i * 7) % 16) / 8)) % HUES,
  cap: (i * 5 + 2 + Math.floor(i / 8)) % HUES,
  build: [1, 0, 1, 2, 1, 0, 2][i % 7]!,
}));
/** Those who come home for the first time in the level with this number. */
export const stars = (level: number, levels = 45): number[] => {
  const [a, b] = [level, level + 1].map((n) => Math.floor((n * FOLK.length) / levels));
  return Array.from({ length: b! - a! }, (_, i) => a! + i);
};
/** Who sleeper `i` of a level is. Its new faces walk among the first. */
export function personOf(level: number, i: number): number {
  const faces = level < 0 ? [] : stars(level);
  if (i < faces.length) return faces[i]!;
  // A stride without a common divisor with sixty: nobody twice.
  const start = (Math.max(0, level) * 17 + 5) % FOLK.length;
  for (let k = 0, n = faces.length; ; k++) {
    const who = (start + k * 7) % FOLK.length;
    if (faces.includes(who)) continue;
    if (n++ === i) return who;
  }
}
