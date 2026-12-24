/** The twenty held people of Sallow: what they were doing at twenty to five, what they say in lamplight, and that evening. */
import { Flag, Place } from "@vektor/longshadow-wasm";
import { ORDER } from "../ending";
import { type Reading, reading } from "../rules";
import { Told } from "../told";
import type { Choice, Node, Talk } from "../types";
import { WHERE } from "../where";
import { BYE, out } from "./common";

interface Held {
  /** Name in `WHERE`; the place in the evening is the same with `Home`. */
  id: string;
  person: string;
  group: Reading;
  doing: string[];
  wakes: string[];
  home: string[];
  /** With six lamps lit: awake, and waiting for the others. */
  awake?: string[];
  /** Instead of `home` when Bram never told her that he has read it. */
  shy?: string[];
  /** Instead of `home` when Ines had to fetch them. */
  fetched?: string[];
  choices?: Choice[];
  nodes?: Record<string, Node>;
}

const PEOPLE: readonly Held[] = [
  {
    id: "henrik",
    person: "Henrik Lind",
    group: "road",
    doing: ["Henrik Lind, carter. He has just seen that there is no bridge in the bridge."],
    wakes: ["Whoa! Whoa, girl. Where are my planks? Eleven of... Marit! DOV!"],
    choices: [
      {
        text: "What would you say to a man of forty-one?",
        when: { has: [Told.olderAsked], not: [Told.olderWord] },
        to: "word",
      },
      { text: "[Cover the lamp.]", covers: true },
    ],
    nodes: {
      word: {
        say: [
          "Forty-one? What does a man want to be told at forty-one?",
          "Tell him to stop lifting with his back.",
        ],
        sets: [Told.olderWord],
      },
    },
    home: [
      "My little boy has grey hair. He carried me up the bank by himself. With his back, of course.",
      "I have missed everything, and they are both so nice.",
    ],
  },
  {
    id: "osric",
    person: "Osric Bunn",
    group: "road",
    doing: [
      "Osric Bunn, baker, running. Nine rolls are in the air above his tray. You could count the seeds.",
    ],
    wakes: ["Leave the rolls! No. Don't leave the rolls!"],
    home: [
      "Still warm. I don't understand it either. Have one.",
      "They tell me that people here eat bread from yesterday. We'll see about that.",
    ],
  },
  {
    id: "frida",
    person: "Frida Holt",
    group: "road",
    doing: [
      "Frida Holt, who takes the toll. She has dropped the cash box and picked up the child.",
    ],
    wakes: ["Veit, hold on to my neck. Tighter. Don't look, look at me."],
    home: [
      "He wanted to know if we have to go to bed now. I said yes, everybody. He has never been so pleased.",
    ],
    fetched: [
      "She took Veit first and then she held out her hand for me. She was standing in the river up to here.",
      "I didn't thank her. I said: mind his shoes. That is what I said.",
    ],
  },
  {
    id: "veit",
    person: "Veit Holt",
    group: "road",
    doing: [
      "Veit Holt, five. He is the only one in Sallow who's looking at the hill as if it were interesting.",
    ],
    wakes: ["It's going to be SO loud."],
    home: [
      "It was SO loud.",
      "There is a boy here who has a school where you only sleep. I'm good at it already.",
    ],
  },
  {
    id: "lotte",
    person: "Lotte Weir",
    group: "tarn",
    doing: [
      "Lotte Weir, wringing out a sheet. The water hangs under it like glass beads. She is laughing at something.",
    ],
    wakes: ["Hanne! Piet! Out of the water! Now, not in a minute!"],
    choices: [
      {
        text: "Captain Aune asks if six still suits you.",
        when: { has: [Told.tableAsked], not: [Told.tableAnswer] },
        to: "six",
      },
      { text: "[Cover the lamp.]", covers: true },
    ],
    nodes: {
      six: {
        say: [
          "The Captain? Six? I said half past! I've a sheet to finish.",
          "And tell her no flowers. They make me sneeze. Oh, she'll have got flowers.",
        ],
        sets: [Told.tableAnswer],
      },
    },
    home: [
      "I sneezed all through the soup. She'd changed the flowers specially.",
      "She waited, you know. People say that. I'll wait for you. She did it with a tablecloth.",
    ],
  },
  {
    id: "hanne",
    person: "Hanne Weir",
    group: "tarn",
    doing: ["Hanne Weir, ten, on one leg in the stream. She has a frog. The frog looks resigned."],
    wakes: ["Mum! The water's going brown!"],
    home: [
      "The frog is fine. I asked it.",
      "Piet says he's older now because he woke up first. He's not. I'm the older one by four minutes.",
    ],
  },
  {
    id: "piet",
    person: "Piet Weir",
    group: "tarn",
    doing: [
      "Piet Weir, ten. He has just pushed his sister, and it's plain that he will say he hasn't.",
    ],
    wakes: ["I didn't do it! I never even touched the hill!"],
    home: [
      "Twenty-three years, so I am thirty-three. I should like some beer, please.",
      "No? It was worth asking.",
    ],
  },
  {
    id: "matthis",
    person: "Matthis Orr",
    group: "tarn",
    doing: [
      "Matthis Orr, seventy, with a fish on the line. It's the biggest fish in the world. It has been, for twenty-three years.",
    ],
    wakes: ["Not now! I've got him! I've GOT him!"],
    home: ["This big. No, listen. THIS big. There are witnesses. You're a witness!"],
    fetched: [
      "A young thing threw me up the bank like a sack. I called her names. She called me a stubborn old goat.",
      "I had got my mouth open to laugh, and then the bank wasn't there.",
    ],
  },
  {
    id: "greta",
    person: "Greta Tull",
    group: "lamps",
    doing: [
      "Greta Tull, holding on to a bedpost. There's a chair beside her, turned to face her. The seat is worn.",
    ],
    wakes: ["Jory? Is that... aah. Where is he? He said that he'd only shut his eyes!"],
    choices: [
      { text: "He's here. He is always here.", when: { has: [Told.owned + 4] }, to: "here" },
      { text: "[Cover the lamp, quickly.]", covers: true },
    ],
    nodes: { here: { say: ["Then tell him to... aaah... TELL HIM TO COME IN!"] } },
    awake: ["I can walk. I can't walk far. We go when everybody goes."],
    home: [
      "He was sitting right there when the light came. Wide awake. He has gone grey, the silly man.",
      "Shh. She's asleep. She does it beautifully.",
    ],
    fetched: [
      "A girl of my own age kicked the door in, looked at me, and said: Right. I've done this. Lean on me.",
      "I asked her what she had. She said: A Tam.",
    ],
  },
  {
    id: "ilse",
    person: "Ilse Garr",
    group: "lamps",
    doing: [
      "Ilse Garr, midwife, with her sleeves up. She is the calmest person in Sallow. You feel better just looking at her.",
    ],
    wakes: ["Breathe. No, not you. What is it, girl? I'm busy."],
    choices: [
      {
        text: "How long will it be?",
        when: { has: [Told.gretaAsked], not: [Told.gretaWord] },
        to: "half",
      },
      { text: "[Cover the lamp.]", covers: true },
    ],
    nodes: {
      half: {
        say: ["Half an hour, if the hill lets us. Where is that man? Tell him to bring towels."],
        sets: [Told.gretaWord],
      },
    },
    awake: [
      "Coats on, all of you. Nobody goes before everybody goes. And nobody carries a cupboard.",
    ],
    home: [
      "Three and a half kilos. Loud. Four hundred births, and the first that was late because of a mountain.",
    ],
  },
  {
    id: "agnes",
    person: "Agnes Pell",
    group: "lamps",
    doing: [
      "Agnes Pell behind four layers of curtain, with a cat under her arm. The cat was not consulted.",
    ],
    wakes: [
      "Who is it? Close the curtain, there's a draught! Is that Nettie's cloth on your sleeve? She overcharges.",
    ],
    awake: ["I'm ready. I have been ready for ten minutes. It's the others."],
    home: [
      "My daughter is older than my sister. She works too much. I've told her.",
      "And I am sleeping with the curtains open tonight, and I don't want to hear a word about it.",
    ],
    fetched: [
      "She counted us out through the door. Four, I said, that's all. And she said: I know. I'm counting the others.",
      "I told her to take a scarf.",
    ],
  },
  {
    id: "tobias",
    person: "Tobias Finch",
    group: "lamps",
    doing: [
      "Tobias Finch, sexton, lighting the candles for the evening. He's deaf. He is humming.",
    ],
    wakes: ["Good evening! A bit early, aren't you? Sit anywhere!"],
    awake: ["What a lot of lamps! Is it a wedding?"],
    home: [
      "It got dark just when I had finished with the candles. I thought: well, that worked out nicely.",
      "What? Speak up. What hill?",
    ],
  },
  {
    id: "edda",
    person: "Edda Quill",
    group: "wall",
    doing: [
      "Edda Quill, teacher, with a finger on her lips and her other arm round three children.",
      "She's looking at the window. She has worked it out.",
    ],
    wakes: ["Sanne, Lukas, Benno. Under the table. We are going to play Bedtime."],
    choices: [
      { text: "Bram has read your answer.", when: { has: [Told.proposalTold] }, to: "bram" },
      { text: "[Cover the lamp.]", covers: true },
    ],
    nodes: {
      bram: {
        say: [
          "It isn't posted yet! I was going to... has he? What did he say? Did he do the commas?",
        ],
      },
    },
    shy: [
      "That's Bram Osk over there, with flour in his ears. He has been about to come over for an hour.",
    ],
    home: [
      "He's fifty-six. I said that I liked older men. I didn't mean that he should overdo it.",
      "He has brought me a new letter. There's not one comma in it. He says he doesn't dare.",
    ],
    fetched: [
      "That was Ines Marrel. I taught her to read. She put us through that window one after the other.",
      "I wanted to go last. She said: Miss Quill, for once will you do as you are told.",
    ],
  },
  {
    id: "lukas",
    person: "Lukas",
    group: "wall",
    doing: ["Lukas, seven. He is holding the class hamster inside his shirt."],
    wakes: ["Is it a drill? It's a drill, isn't it?"],
    home: [
      "The hamster is called Thursday. He was awake the whole time, so he isn't a day older. I checked.",
    ],
  },
  {
    id: "sanne",
    person: "Sanne",
    group: "wall",
    doing: [
      "Sanne, eight. She has her hands over the ears of the boy next to her, and nobody's over her own.",
    ],
    wakes: ["Benno, don't listen. I'll tell you when."],
    home: ["I told Benno when. He kept his eyes shut all the way here. I had to steer him."],
  },
  {
    id: "benno",
    person: "Benno",
    group: "wall",
    doing: ["Benno, six. His eyes are shut. He has got to eleven, by the shape of his mouth."],
    wakes: ["...twelve. Ready or not!"],
    home: [
      "I counted to a hundred and then I looked and it was all black. I thought I had broken it.",
      "It's meant to be like that. The sleep boy told me.",
    ],
  },
  {
    id: "anselm",
    person: "Anselm Ash",
    group: "warning",
    doing: [
      "Anselm Ash, in the hay, where a wood used to be. His mouth is open. He is about to say something very funny.",
    ],
    wakes: ["...and so the man says... hello. You're not Corvin."],
    choices: [
      {
        text: "What does the man say?",
        when: { has: [Told.jokeHeard], not: [Told.jokeEnd] },
        to: "end",
      },
      { text: "[Cover the lamp.]", covers: true },
    ],
    nodes: {
      end: {
        say: [
          "You know that one? The hill comes down, his wife shouts: Run! And the man says: In a minute.",
          "I'm saving it for my brother. Don't spoil it.",
        ],
        sets: [Told.jokeEnd],
      },
    },
    home: [
      "He's old! He's a bald old man! He did the beginning, and he was crying before I'd said a word.",
      "It isn't that good a joke.",
    ],
    fetched: [
      "She came UP the hill. Towards it. Shouting at us like a goose.",
      "I was laughing. I thought that she was the joke.",
    ],
  },
  {
    id: "wilma",
    person: "Wilma Reed",
    group: "warning",
    doing: [
      "Wilma Reed, fifteen, shepherd. She has two fingers in her mouth. It must be a very loud whistle.",
    ],
    wakes: ["Bess! BESS! Come by! Where's my dog?"],
    home: [
      "We saw the light, one, long, and I thought: that's the sideways one. We learned it at school. So we went sideways.",
      "Bess is under the table. Don't tell anyone, it's not allowed.",
    ],
    fetched: [
      "She asked if I was all right. Then she said that she had a little girl who was asleep.",
      "She said somebody should be there when she wakes up. And then she went back for my dog.",
    ],
  },
  {
    id: "joost",
    person: "Joost Haas",
    group: "warning",
    doing: [
      "Joost Haas, leaning on his rake. His brother does the work. That has been so for longer than twenty-three years.",
    ],
    wakes: ["We're nearly done. Karl's nearly done."],
    home: [
      "Best nap I ever had, standing up. What do you mean, twenty-three years? Karl, did you know about this?",
    ],
  },
  {
    id: "karl",
    person: "Karl Haas",
    group: "warning",
    doing: [
      "Karl Haas, with a forkful of hay over his head. It will land on Joost. It isn't an accident.",
    ],
    wakes: ["Mind out below!"],
    fetched: [
      "I got him. Right on the head. Then she came up the hill, shouting, and we ran. But I got him first.",
    ],
    home: ["I got him. Right on the head. Then the light flashed and we ran, but I got him first."],
  },
];

const spot = (id: string) => WHERE[id as keyof typeof WHERE];

/** Where they stand when it is over: in twos on the road below the bridge, whoever was nearest in front. */
const onTheRoad = (p: { id: string; group: Reading }) => {
  const i =
    ORDER.indexOf(p.group) * 4 +
    PEOPLE.filter((o) => o.group === p.group).findIndex((o) => o.id === p.id);
  const along = (i >> 1) * 1.5 + (i % 3) * 0.35;
  const beside = (i % 2 === 0 ? -0.9 : 0.8) + (i % 5) * 0.12;
  return {
    place: Place.sallow,
    at: [347 + 0.95 * along + 0.31 * beside, -91.5 - 0.31 * along + 0.95 * beside] as const,
    yaw: 1.83 + ((i * 7) % 5) * 0.12 - 0.24,
  };
};

export const sallow: readonly Talk[] = PEOPLE.map((p): Talk => {
  const { id, person, group, doing, wakes, home, fetched, choices, awake, shy } = p;
  const here = out(group);
  const start: Talk["start"] = [
    ...(fetched ? [{ when: { has: [here], not: [reading(group)] }, node: "fetched" }] : []),
    ...(shy ? [{ when: { has: [here], not: [Told.proposalTold] }, node: "shy" }] : []),
    { when: { has: [here] }, node: "home" },
    ...(awake ? [{ when: { has: [reading(group)] }, node: "awake" }] : []),
    { when: { lamp: true }, node: "wakes" },
    { node: "doing" },
  ];
  return {
    person,
    held: { not: [Flag.EVENING, here, ...(awake ? [reading(group)] : [])] },
    spots: [
      { ...onTheRoad(p), when: { has: [here], not: [Flag.EVENING] } },
      { ...spot(`${id}Home`), when: { has: [here] } },
      { ...spot(id), when: { not: [Flag.HOUR_STRUCK] } },
    ],
    start,
    nodes: {
      doing: { say: doing, who: "" },
      wakes: { say: wakes, ...(choices && { choices }) },
      home: { say: home },
      ...(shy && { shy: { say: shy } }),
      ...(awake && {
        awake: {
          say: awake,
          ...(choices && { choices: [...choices.filter((c) => !c.covers), BYE] }),
        },
      }),
      ...(fetched && { fetched: { say: fetched } }),
      ...p.nodes,
    },
  };
});
