/** The last sequence: what the hour does once it goes on, from what was made ready. */
import { Flag, Hour } from "@vektor/longshadow-wasm";
import { type Reading, READINGS, reading } from "./rules";
import type { World } from "./runner";
import { Told } from "./told";
import type { FlagId } from "./types";

/** Who got out how: made ready, fetched by Ines, or not at all. */
export type Fate = "safe" | "ines" | "lost";
export type BeatId = "strike" | "sun" | "slope" | Reading | "ines" | "dusk";
export interface Beat {
  id: BeatId;
  /** Where Tam stands: beside Oda, or down on the road. */
  where: "top" | "road";
  who: string;
  say: readonly string[];
}

/** Nearest to the road first: Ines goes back for the first that is missing, and does not return. */
export const ORDER = ["road", "tarn", "lamps", "wall", "warning"] as const;

export function fates(world: World): Record<Reading, Fate> {
  const missing = ORDER.filter((r) => !world.has(reading(r)));
  const fate = (r: Reading): Fate =>
    !missing.includes(r) ? "safe" : missing[0] === r ? "ines" : "lost";
  return Object.fromEntries(READINGS.map((r) => [r, fate(r)])) as Record<Reading, Fate>;
}

/** Flags to set when the evening begins: who is there to talk to. */
export function aftermath(world: World): FlagId[] {
  const fate = fates(world);
  const flags = READINGS.flatMap((r, i) => (fate[r] === "lost" ? [] : [Told.out + i]));
  return READINGS.every((r) => fate[r] === "safe") ? [...flags, Told.inesHome] : flags;
}

/** `road` is the nearest, so nobody is ever lost there. */
const PARTS: Readonly<Record<Reading, Readonly<Partial<Record<Fate, readonly string[]>>>>> = {
  road: {
    safe: [
      "The bridge has all its planks. Henrik Lind's cart goes over it without slowing down.",
      "Osric Bunn runs behind it with a tray of rolls. He hasn't dropped one.",
    ],
    ines: [
      "The bridge has holes in it. Henrik Lind's cart stands in front of them, and four people stand behind the cart.",
      "A young woman is in the river up to her waist. She takes the child first, and then she holds out her hand again.",
      "Then the bridge is gone. The four are on this side of it.",
    ],
  },
  tarn: {
    safe: [
      "The hill comes down dry. It's slower than it looks. At the stream it stops, as if to think.",
      "Lotte Weir walks out of the dust with a wet sheet over two children. Old Matthis has kept the fish.",
    ],
    ines: [
      "The hill has the whole tarn behind it, and it comes down as mud.",
      "At the washing place somebody throws children up the bank as if they weighed nothing. Hanne. Piet. Then Lotte.",
      "Then Matthis, who argues. Then the bank isn't there.",
    ],
    lost: [
      "The tarn comes with it. At the washing place it takes no time at all.",
      "The sheet is the last thing that you can see. It's very white.",
    ],
  },
  lamps: {
    safe: [
      "The houses have been awake for a while. Nobody ran. They looked at each other by lamplight, and then they walked.",
      "Agnes Pell complains the whole way. Greta Tull is carried out on a door, and gives the orders.",
    ],
    ines: [
      "The houses wake in the dust, each of them alone.",
      "Somebody goes from door to door and kicks them in. Out. You too. No, leave the curtains.",
      "Four come out. She turns round to count the others.",
    ],
    lost: [
      "The houses wake when the noise does. It is late for doors.",
      "Tobias Finch, who is deaf, goes on lighting his candles. You can see the window. Then you can't.",
    ],
  },
  wall: {
    safe: [
      "Above the school the old wall takes the hill on its shoulder, and the hill goes round.",
      "Edda Quill counts her children over the doorstep. Three. She counts again, because she is like that.",
    ],
    ines: [
      "There is nothing above the school but air.",
      "Somebody gets there before the hill. Three children go out through the window. Then the teacher, who wanted to go last.",
      "She wasn't asked.",
    ],
    lost: [
      "There is nothing above the school but the gap where a wall stood.",
      "It was the last lesson of the day. It had five minutes to go.",
    ],
  },
  warning: {
    safe: [
      "From Saltreach comes one long flash. The whole valley turns its head.",
      "In the hay four people see it, and drop their rakes, and run sideways, the way they learned it at school.",
      "On the road people are already standing, with ropes, and more are coming.",
    ],
    ines: [
      "No light comes from the coast. In the hay they are laughing at something.",
      "Somebody runs straight up the hill, towards it, shouting. Four people run down, past her.",
      "She has stopped to whistle for a dog.",
    ],
    lost: [
      "No light comes from the coast. In the hay they are laughing at something.",
      "Then there is no hay, and no hill that it stood on.",
    ],
  },
};

/** Who tells Tam about her, on the road. */
const FETCHED: Readonly<Record<Reading, readonly [who: string, ...say: string[]]>> = {
  road: [
    "Frida Holt",
    "There was a girl. She got us across. Did you see where she went?",
    "She said that she had to be back by five.",
  ],
  tarn: [
    "Matthis Orr",
    "She called me a stubborn old goat. She was right.",
    "I'd have liked to know her name.",
  ],
  lamps: [
    "Agnes Pell",
    "Four, I told her. That's all of us. And she said: I know. I'm counting the others.",
    "She had no scarf on.",
  ],
  wall: [
    "Edda Quill",
    "That was Ines Marrel. I taught her to read.",
    "You have her chin. Oh. Oh, my dear.",
  ],
  warning: [
    "Wilma Reed",
    "She said she had a little girl who's asleep. She said somebody should be there when she wakes up.",
    "Are you all right? You're shaking.",
  ],
};

const NUMBER = ["Nobody", "Four", "Eight", "Twelve", "Sixteen", "Twenty"] as const;

export function ending(world: World): Beat[] {
  const fate = fates(world);
  const ready = READINGS.filter((r) => fate[r] === "safe").length;
  const all = ready === READINGS.length;
  const fetched = ORDER.find((r) => fate[r] === "ines");
  const beats: Beat[] = [];
  const top = (id: BeatId, who: string, ...say: string[]) =>
    beats.push({ id, where: "top", who, say });
  const road = (id: BeatId, who: string, ...say: string[]) =>
    beats.push({ id, where: "road", who, say });

  top("strike", "", "Nothing happens. Then something does. It is very small. It's a tick.");
  top(
    "strike",
    "",
    "The Needle strikes a quarter to five. It has a lovely voice. Nobody had ever told you.",
  );
  top(
    "sun",
    "",
    "The light moves. You didn't turn it.",
    "Every shadow in the valley lets go of its place, and walks.",
  );
  if (world.has(Told.truth)) top("sun", "Oda Marrel", "There. That is your minute, Ines. Run.");
  else
    top(
      "sun",
      "Oda Marrel",
      "I am sorry. I'm sorry. I'm so sorry. Look, Tam. Somebody has to look.",
    );
  top("slope", "", "The hill above Sallow breathes out, and comes down.");
  for (const r of ORDER) top(r, "", ...PARTS[r][fate[r]]!);

  if (all) {
    road("ines", "", "You don't remember the way down. There was a parasol in it.");
    road(
      "ines",
      "",
      "On the road below the bridge a woman finishes a step that she began twenty-three years ago.",
      "It's a long one. She stumbles. You catch her arm.",
    );
    road(
      "ines",
      "Ines Marrel",
      "Thank you. Sorry. Did they all get out? I was going to... there were twenty.",
    );
    road("ines", "Tam", "Twenty. I counted.");
    road("ines", "Ines Marrel", "Good. That's good. Do I know you?");
    road("ines", "Tam", "Not yet.");
  } else if (ready === 0) {
    top(
      "ines",
      "",
      "From up here you can't hear voices. You only hear the hill. It takes a long time to finish.",
    );
    top(
      "ines",
      "",
      "Then there are four people on the road, grey with dust. The smallest one waves at the Needle.",
    );
    top("ines", "Oda Marrel", "Four. She got four of them. With nobody to help her.");
  } else if (fetched) {
    const [who, ...say] = FETCHED[fetched];
    road("ines", "", "You don't remember the way down. There was a parasol in it.");
    road(
      "ines",
      "",
      `${NUMBER[ready + 1]} people stand on the road below Sallow, grey with dust. You count them, and you count them again.`,
      "She isn't one of them.",
    );
    road("ines", who, ...say);
    if (ready === 4) road("ines", "", "Twenty. All twenty. You count them once more, for her.");
  }

  const at = ready === 0 ? top : road;
  at(
    "dusk",
    "",
    "The sun goes down. It does it slowly, all by itself, as if it had never done anything else.",
  );
  if (all)
    at(
      "dusk",
      "",
      "Twenty-one people stand in the road and watch. Nobody tells them that this is rude.",
    );
  else if (ready > 0)
    at("dusk", "", `${NUMBER[ready + 1]} people watch it with you. Somebody has brought blankets.`);
  if (ready === 0) at("dusk", "Oda Marrel", "Six o'clock. I had forgotten that one.");
  at(
    "dusk",
    "",
    "It gets dark. It goes on getting dark. Then, above the Needle, there is a small light.",
  );
  // Whoever has rung midnight has seen it before.
  const knows = world.has(Flag.HOURS + Hour.midnight);
  at("dusk", "Tam", knows ? "There. I know that one." : "Is that supposed to be there?");
  at(
    "dusk",
    all ? "Ines Marrel" : ready === 0 ? "Oda Marrel" : FETCHED[fetched!][0],
    knows ? "You will know all of them." : "Yes.",
    "Every night.",
  );
  if (ready === 0)
    at("dusk", "", "Then she lies down on the stone floor and is asleep before the second one.");
  return beats;
}
