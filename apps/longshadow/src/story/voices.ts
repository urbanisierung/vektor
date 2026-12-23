/** Said from afar, or thought on the way. Each is heard once. */
import { Flag, Hour } from "@vektor/longshadow-wasm";
import { reading } from "./rules";
import { out } from "./talks/common";
import { Told } from "./told";
import type { FlagId, Spot, Voice, When } from "./types";
import { WHERE } from "./where";

const BEFORE = [Flag.HOUR_STRUCK, Flag.EVENING];

/** Oda, through the bronze: any bell that rings can be heard in the Needle, and the other way round. */
const oda = (i: number, when: When, ...say: string[]): Voice => ({
  who: "Oda",
  when: { ...when, not: [...(when.not ?? []), ...BEFORE] },
  say,
  sets: [Told.voice + i],
});
const bells = (n: number): When => ({ count: [[Flag.BELLS, 6, n]] });
const tam = (i: number, when: When, say: string[], near?: Spot, reach = 30): Voice => ({
  who: "Tam",
  when: { ...when, not: [...(when.not ?? []), ...BEFORE] },
  say,
  sets: [Told.voice + i],
  ...(near && { near: { ...near, reach } }),
});
const rung = (hour: FlagId): When => ({ has: [Flag.BELLS + hour], hours: [hour as never] });

export const VOICES: readonly Voice[] = [
  tam(0, { not: [Flag.TOOLS] }, ["Twenty to five. Good morning, everybody."]),
  tam(
    1,
    { has: [Flag.TOOLS], not: [Flag.MILL_WHEEL] },
    ["Right. Come on, you lump. There's no hurry. There has never been any hurry."],
    WHERE.bram,
    45,
  ),
  oda(
    2,
    bells(1),
    "Who is that?",
    "Put the hammer down. That bell has been quiet for twenty-three years, and it was doing very well.",
    "...That's my hammer. Then you are Tam.",
    "You have an hour now. You can turn the light to it. It will not get later. It only looks later.",
    "The door down here is open. I can't help that. Don't come.",
  ),
  oda(
    3,
    bells(2),
    "Two. You ring like your mother. Too hard, and then you stand there and listen.",
    "The machines are not to hurt you. They're to be in the way. They may not know the difference.",
  ),
  oda(
    4,
    bells(3),
    "Three. The balance is pulling at my hands. I had got used to the weight. Now it is a different one.",
    "Do you eat properly? Does Bram see to that?",
  ),
  oda(
    5,
    bells(4),
    "Four. I can feel the last one through the floor.",
    "Everybody in Sallow has a name, Tam. I say them, when it is quiet. It takes me about a minute.",
  ),
  oda(
    6,
    bells(5),
    "That is all of them. There's nothing holding it now but me.",
    "I'm not going to tell you not to come. I would only like to say that there are a lot of stairs.",
  ),
  oda(
    7,
    { has: [Told.met + 10], ...bells(1) },
    "There was a light on the Sallow road. Just now. By her.",
    "...",
    "How did she sound?",
  ),
  oda(
    8,
    { has: [reading("tarn")], ...bells(1) },
    "The tarn is down. I can see its floor. I'd forgotten that it has one.",
  ),
  oda(
    9,
    { has: [reading("wall")], ...bells(1) },
    "There's a line above the school that was not there. It is slantwise. Somebody has closed the gap.",
  ),
  oda(
    10,
    { has: [reading("road")], ...bells(1) },
    "Somebody has mended the bridge. All eleven. I used to count them, on the days when I was angry.",
  ),
  oda(
    11,
    { has: [reading("lamps")], ...bells(1) },
    "There are lamps in the houses. They're moving about. They're looking for their coats.",
    "I had forgotten how loud people are, even from up here.",
  ),
  oda(
    12,
    { has: [reading("warning")], ...bells(1) },
    "The light at Saltreach just went over my wall. Twice now. Three times. Aune, you vain creature. At last.",
  ),
  tam(
    13,
    {
      hours: [Hour.held],
      not: [Flag.BELLS + Hour.six, Flag.BELLS + Hour.nine],
      has: [Flag.TOOLS + 1],
    },
    [
      "From here it looks like a stripe. As if somebody had drawn a line and written Sallow on it.",
      "The hill above it leans. You can see that it leans.",
    ],
    WHERE.stone,
    40,
  ),
  tam(
    14,
    {},
    [
      "It's cold. And it is so quiet that I can hear my hat.",
      "Don't touch anybody. Don't light anything. Just walk.",
    ],
    WHERE.sallow,
    25,
  ),
  tam(
    15,
    {},
    [
      "A ferry, a jetty, a man with a ticket roll. Then forty metres of nothing. And then the lake.",
    ],
    WHERE.jory,
    35,
  ),
  tam(16, {}, ["It smells green. And of smoke. Like somebody ironing a tree."], WHERE.corvin, 35),
  tam(
    17,
    {},
    ["You can see all of it from up here. All of it. It would fit under a hat."],
    WHERE.halla,
    35,
  ),
  tam(18, {}, ["Everything here has a sunny side and a sunny side."], WHERE.marit, 40),
  tam(
    19,
    {},
    ["There's a ship lying down. And a table, laid for two, with a cloth on. In the wind."],
    WHERE.aune,
    35,
  ),
  tam(20, rung(Hour.six), [
    "So that is morning. Everything's the wrong way round. It is like the back of a carpet.",
  ]),
  tam(21, rung(Hour.nine), [
    "Nine. The shadows point at the wood. I never knew that the lake was blue.",
  ]),
  tam(22, rung(Hour.noon), ["Where did it all go? I'm standing on my own shadow. Sorry."]),
  tam(23, rung(Hour.dusk), [
    "Oh, it's red. Nobody said that it was red.",
    "Everybody said it was sad. Nobody said it was red.",
  ]),
  tam(24, rung(Hour.midnight), [
    "...",
    "There are holes in it. There's light coming through.",
    "Bram. Bram, there are thousands.",
  ]),
  tam(25, { has: [Flag.LANDINGS], not: [Flag.LANDINGS + 1] }, [
    "A bed. It's made. You could cut yourself on that blanket. She has never been in it.",
  ]),
  tam(26, { has: [Flag.LANDINGS + 1], not: [Flag.LANDINGS + 2] }, [
    "Two plates. Two cups. She lays it every day, and every day she puts it away again.",
  ]),
  tam(27, { has: [Flag.LANDINGS + 2], not: [Flag.BELL_WARDENS] }, [
    "A cradle. It rocks when the clock moves. So it hasn't.",
    "That was mine.",
  ]),
  {
    who: "Bram",
    when: { has: [Flag.EVENING, out("wall")] },
    say: [
      "Tam! Down here! There's soup! Mind the step, you can't see the step!",
      "Nobody can see the step! Isn't it grand?",
    ],
    sets: [Told.voice + 28],
  },
  {
    who: "Bram",
    when: { has: [Flag.EVENING], not: [out("wall")] },
    say: ["Tam. Over here. There's soup. Mind the step, you can't see it."],
    sets: [Told.voice + 30],
  },
  {
    who: "Tam",
    when: { has: [Flag.EVENING], any: [Told.voice + 28, Told.voice + 30] },
    say: [
      "I can still turn it, if I want to. Any hour. But it goes on by itself now.",
      "I think I'll let it. For a bit.",
    ],
    sets: [Told.voice + 29],
  },
];
