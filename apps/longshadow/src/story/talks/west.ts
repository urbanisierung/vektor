import { Flag, Hour } from "@vektor/longshadow-wasm";
import { reading } from "../rules";
import { Told } from "../told";
import type { Choice, Talk } from "../types";
import { WHERE } from "../where";
import { askLamp, asked, BYE, day, giveLamp, knowSignal, out, tellSignal } from "./common";

const CORVIN: Choice[] = [
  { text: "Tell me the joke, then.", when: { not: [Told.jokeHeard] }, to: "joke" },
  {
    text: "I asked your brother. I have the end of it.",
    when: { has: [Told.jokeEnd], not: [Told.jokeTold] },
    to: "end",
  },
  { text: "What is the matter with the bell?", when: { not: [Flag.BELLS + Hour.six] }, to: "bell" },
  {
    text: "There are only stumps on the slope over Sallow.",
    when: { not: [Told.owned + 1] },
    to: "stumps",
  },
  {
    text: "Could timber hold that slope?",
    when: { has: [Told.owned + 1], not: [Flag.TIMBER, Flag.WALL_GAP] },
    to: "timber",
  },
  {
    text: "I need eleven planks.",
    when: { has: [asked("road")], not: [Flag.PLANKS] },
    to: "planks",
  },
  askLamp("corvin"),
  tellSignal("corvin"),
  BYE,
];

export const corvin: Talk = {
  person: "Corvin Ash",
  spots: day(WHERE.corvin, WHERE.corvinHome),
  start: [
    { when: { has: [Flag.EVENING, out("warning"), Told.jokeTold] }, node: "again" },
    { when: { has: [Flag.EVENING, out("warning")] }, node: "both" },
    { when: { has: [Flag.EVENING, Told.jokeTold] }, node: "quiet" },
    { when: { has: [Flag.EVENING] }, node: "unfinished" },
    { when: { not: [Told.met + 2] }, node: "hello" },
    { when: { hours: [Hour.midnight] }, node: "midnight" },
    { when: { hours: [Hour.six] }, node: "six" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "Shh. Listen. No, there is nothing. I only like it when people listen.",
        "Corvin Ash. Charcoal. I know a very good joke, but I can't tell it yet.",
      ],
      sets: [Told.met + 2],
      choices: CORVIN,
    },
    hub: {
      say: ["Charcoal's nearly done. It has been nearly done since you were in a basket."],
      choices: CORVIN,
    },
    six: {
      say: ["Six in the morning. The birds went off like a drawer of spoons."],
      choices: CORVIN,
    },
    midnight: {
      say: ["You can hear the trees think. Hush. That one's an oak. It takes a while."],
      choices: CORVIN,
    },
    joke: {
      say: [
        "A man sits in his chair, under a hill. The hill comes down. His wife shouts: It's coming down! Run!",
        "And the man says...",
        "That's as far as I know it. It takes two of us. I do the beginning and Anselm does the end.",
        "He was going to tell me the end that evening. He's up in the hay over Sallow. He has his mouth open.",
      ],
      sets: [Told.jokeHeard],
    },
    end: {
      say: [
        "Don't say it yet. Let me sit down. Now I do my part.",
        "The hill comes down. His wife shouts: Run! And the man says...",
      ],
      choices: [
        { text: "In a minute.", to: "laugh" },
        { text: "Are you sure you want it?", to: "sure" },
      ],
    },
    sure: {
      say: ["I've waited twenty-three years, girl. And the man says..."],
      choices: [{ text: "In a minute.", to: "laugh" }],
    },
    laugh: {
      say: [
        "In a minute.",
        "In a... oh. Oh, that's terrible. That is the worst... in a minute!",
        "Give me a moment. It's the smoke. It gets in the eyes.",
        "It wasn't even about us, when he thought of it. It was just a joke.",
      ],
      sets: [Told.jokeTold],
    },
    bell: {
      say: [
        "It hangs in the old beech, right at the top. My grandfather put it there so that the wood would get up early.",
        "Something big lives round the trunk now. It walks when it's light and stands when it's shady.",
        "And under a beech it is mostly shady. If you see what I mean.",
      ],
    },
    stumps: {
      say: [
        "Good wood it was. Spruce. Straight as a hymn.",
        "I burned the lot. Two winters. Everybody in Sallow was warm.",
        "A wood holds a hill the way fingers hold a loaf. Nobody told me. No, that's not so. Anselm did.",
        "He went up there to make hay where the trees had been. Because I'd left him nothing else to do.",
      ],
      sets: [Told.owned + 1],
      choices: CORVIN,
    },
    timber: {
      say: [
        "For a while. A while might do.",
        "There are props stacked by the slide. I cut them years ago and couldn't say what for.",
        "Get the slide going. There's an old wall above the school, with a gap in it. Wedge them in there.",
      ],
      sets: [Flag.TIMBER, asked("wall")],
    },
    planks: {
      say: [
        "Eleven? Exactly eleven? For the bridge.",
        "Take twelve. One always splits. Tell nobody that I gave something away.",
      ],
      sets: [Flag.PLANKS],
    },
    lamp: giveLamp(
      "corvin",
      "Take it. I have a fire. I've always got a fire. That's rather the trouble with me.",
    ),
    signal: knowSignal(
      "corvin",
      "The lighthouse. From here? There's a gap between two pines, I can see it from the pile.",
      "One, long. I'll go up from this side, and shout for him. He knows my voice.",
    ),
    again: {
      say: [
        "I did the beginning. He did the end. Then we did it again, the other way round.",
        "We have told it eleven times now. It's getting worse. It's wonderful.",
      ],
    },
    both: {
      say: [
        "He told me the end of the joke! After all that time! Do you want to hear it?",
        "In a minute, he said. In a minute!",
      ],
    },
    quiet: {
      say: [
        "I told it to the fire. I did both parts.",
        "He was right about the trees. I'm going to plant some. It's the slow kind of being sorry.",
      ],
    },
    unfinished: {
      say: [
        "I never got the end of it. A man sits under a hill.",
        "I'm going to plant trees up there. Perhaps it comes to me.",
      ],
    },
  },
};

const JORY: Choice[] = [
  { text: "What do you do with all the money?", when: { not: [Told.owned + 4] }, to: "money" },
  {
    text: "You have no lamp lit. And you stand in the shade.",
    when: { not: [Told.owned + 4] },
    to: "asleep",
  },
  {
    text: "Shall I ask the midwife how long it will be?",
    when: { has: [Told.owned + 4], not: [Told.gretaAsked] },
    to: "ask",
  },
  {
    text: "I asked Ilse. Half an hour.",
    when: { has: [Told.gretaWord], not: [Told.gretaTold] },
    to: "half",
  },
  { text: "Where is the bell of the lake?", when: { not: [Flag.BELLS + Hour.nine] }, to: "bell" },
  {
    text: "The water is coming back, Jory.",
    when: { has: [Flag.TARN_TO_LAKE, reading("tarn")] },
    to: "afloat",
  },
  askLamp("jory"),
  tellSignal("jory"),
  BYE,
];

export const jory: Talk = {
  person: "Jory Tull",
  spots: day(WHERE.jory, WHERE.joryHome),
  start: [
    { when: { has: [Flag.EVENING, out("lamps"), reading("lamps")] }, node: "girl" },
    { when: { has: [Flag.EVENING, out("lamps")] }, node: "named" },
    { when: { has: [Flag.EVENING] }, node: "empty" },
    { when: { not: [Told.met + 5] }, node: "hello" },
    { when: { hours: [Hour.midnight, Hour.dusk] }, node: "dark" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "Ferry! Two coins across, three with luggage.",
        "Yes, I know where the water is. It's forty metres that way. That's what the third coin is for.",
      ],
      sets: [Told.met + 5],
      choices: JORY,
    },
    hub: { say: ["Two coins. I'll throw in the walk."], choices: JORY },
    dark: {
      say: ["Night fare. Four coins. I've been looking forward to saying that."],
      choices: JORY,
    },
    money: {
      say: [
        "I save it. A child costs money. Shoes alone.",
        "No, I haven't got one. I've got half of one. It's a long story, it's about twenty to five.",
      ],
      choices: JORY,
    },
    asleep: {
      say: [
        "You're the first who noticed. All right. It never held me. I was asleep.",
        "Greta was having our child, in Sallow. They sent somebody to the ferry to fetch me, and I was asleep in the boat.",
        "I heard him call. I thought: five more minutes.",
        "I go over and sit with her. I don't take a lamp. She's in the middle of a bad one. It would only hurt.",
      ],
      sets: [Told.owned + 4],
      choices: JORY,
    },
    ask: {
      say: [
        "Would you? Ilse Garr, she's standing right beside her. Just the edge of the light. Only Ilse.",
        "Ask how long. I've never dared.",
      ],
      sets: [Told.gretaAsked],
    },
    half: {
      say: [
        "Half an hour.",
        "I've been afraid for twenty-three years, and it's half an hour.",
        "Did she say anything about me?",
      ],
      sets: [Told.gretaTold],
      choices: [
        { text: "She said: where is that man?", to: "coming" },
        { text: "She said: bring towels.", to: "coming" },
      ],
    },
    coming: {
      say: ["I'm coming. Tell her I'm... no. I'll tell her. I'll be standing right there."],
    },
    bell: {
      say: [
        "In the belfry. In the lake. The village moved uphill and the bell said no.",
        "There's something in there that drinks the light off the water. It is slower where it's dim.",
      ],
    },
    afloat: {
      say: [
        "She moved! She rocked! Did you see that? Get in!",
        "Two coins. No. One. No, get in, get in.",
      ],
    },
    lamp: giveLamp(
      "jory",
      "Have it. I only carry it so that nobody asks.",
      "Hang it by Greta's door, would you? The third post.",
    ),
    signal: knowSignal(
      "jory",
      "One long flash. I'll already be there. I won't be asleep, I can tell you that.",
    ),
    girl: {
      say: [
        "It's a girl! She was born at night! In the dark, like everybody used to be!",
        "She has a whole hat full of money. I counted it for her. She fell asleep.",
        "Two coins to look at her. I'm joking. Look as long as you like.",
      ],
    },
    named: {
      say: [
        "It's a girl. Somebody kicked the door in, got Greta out, and went back. Young, Greta says. In a hurry.",
        "We asked around who it was. So we'd know what to call her.",
        "She's called Ines. I hope that's all right.",
      ],
    },
    empty: {
      say: [
        "I was with her. She sent me out for help, and I ran. I want you to know that this time I was awake.",
        "I've a hat full of money. Would you find somebody small who needs shoes?",
      ],
    },
  },
};

const AUNE: Choice[] = [
  { text: "When do you expect the tide?", to: "tide" },
  {
    text: "The lighthouse is dark on the land side.",
    when: { not: [Told.owned + 5, Flag.LIGHTHOUSE] },
    to: "horn",
  },
  {
    text: "Your lighthouse shines inland again.",
    when: { has: [Flag.LIGHTHOUSE], not: [Told.owned + 5] },
    to: "shines",
  },
  { text: "Who is the table for?", when: { not: [Told.tableAsked] }, to: "table" },
  {
    text: "Lotte Weir says half past.",
    when: { has: [Told.tableAnswer], not: [Told.tableTold] },
    to: "half",
  },
  {
    text: "Can you teach a school to yawn?",
    when: { has: [Told.schoolAsked], not: [Told.schoolYawn] },
    to: "yawn",
  },
  { text: "Where is the bell?", when: { not: [Flag.BELLS + Hour.dusk] }, to: "bell" },
  askLamp("aune"),
  BYE,
];

export const aune: Talk = {
  person: "Captain Aune",
  spots: day(WHERE.aune, WHERE.auneHome),
  start: [
    { when: { has: [Flag.EVENING, out("tarn")] }, node: "dinner" },
    { when: { has: [Flag.EVENING] }, node: "one" },
    { when: { not: [Told.met + 9] }, node: "hello" },
    { when: { has: [reading("warning")] }, node: "lit" },
    { when: { hours: [Hour.dusk] }, node: "dusk" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "You may stand there. The tide will be in shortly.",
        "Aune. Captain of that. Yes, the one lying on its side. She's resting.",
      ],
      sets: [Told.met + 9],
      choices: AUNE,
    },
    hub: {
      say: ["No change in the water. I'd have noticed. I have not looked away."],
      choices: AUNE,
    },
    dusk: {
      say: ["That is what I dressed for. Precisely that light. Is my collar straight?"],
      choices: AUNE,
    },
    lit: {
      say: ["She turns, she shines, she's on time. That makes one of us. Carry on."],
      choices: AUNE,
    },
    tide: {
      say: [
        "At ten past five. I have it in writing.",
        "People laugh. But a tide table is a promise, and the sea has not said that it won't come.",
      ],
      choices: AUNE,
    },
    horn: {
      say: [
        "It should not be. If the Stair sends word of the hill, the light tells the whole valley. One long flash.",
        "I had the watch. I left at twenty past four. I had a dinner at six and I wanted to do my hair.",
        "I looked back once. I thought: nothing ever happens on a Thursday.",
        "It only wants its lens. That was in my own cabin, for polishing. In the wreck.",
      ],
      sets: [Told.owned + 5, asked("warning")],
      choices: [
        { text: "And if the lens is lost?", to: "mirror" },
        { text: "Would anybody still know the signal?", to: "teach" },
      ],
    },
    shines: {
      say: [
        "I saw. It should have shone that afternoon. If the hill moves, it tells the whole valley: one long flash.",
        "I had the watch. I left at twenty past four. I had a dinner at six and I wanted to do my hair.",
        "I looked back once. I thought: nothing ever happens on a Thursday.",
      ],
      sets: [Told.owned + 5, asked("warning")],
      to: "teach",
    },
    mirror: {
      say: [
        "Then send it sunlight. The mirrors on the hills reach the lamp room, if two of them are awake.",
      ],
      to: "teach",
    },
    teach: {
      say: [
        "In Sallow they do. They learned it at school, and for them that's this morning.",
        "Out here they have forgotten. Tell them. Four sensible people will do. If you can find four.",
      ],
    },
    table: {
      say: [
        "It's reserved. For two, at six.",
        "Lotte Weir. She does the washing in Sallow and she has the best laugh on this coast. I asked her at noon.",
        "She said yes. I have since wondered whether she only meant that she had heard me.",
        "If you pass that way. With a lamp. You might ask if six still suits.",
      ],
      sets: [Told.tableAsked],
    },
    half: {
      say: [
        "Half past?",
        "Then I am not late. I'm early. I have been early for twenty-three years!",
        "I'll change the flowers.",
      ],
      sets: [Told.tableTold],
    },
    yawn: {
      say: [
        "I have watched water that does not move since before you could walk. I'm the best yawner in this valley.",
        "Observe. Chin down. Think of a Sunday. Do not hurry. And... aaah.",
        "You see? You are doing it too. Take that to the child with my compliments.",
      ],
      sets: [Told.schoolYawn],
    },
    bell: {
      say: [
        "At the head of her foremast. It rings the boats home. Something very tall walks the sand before it.",
        "It strikes at shadows, never at who throws them. Mind the old mooring posts. It doesn't.",
        "That's all I'll say, I'm not in the army.",
      ],
    },
    lamp: giveLamp(
      "aune",
      "My cabin lamp. It has been twice round the world and once round this table.",
      "Bring it back or don't. See that they do.",
    ),
    dinner: {
      say: [
        "The tide came in at ten past five. I told them. I told all of them!",
        "She came at half past six, with wet sleeves, and she laughed at my flowers.",
        "Excuse me. I am on my way back to the table. I only came out to stand here and be pleased.",
      ],
    },
    one: {
      say: [
        "The tide came. Exactly on time. It's a very fine thing to be right about.",
        "I have laid the table again. For two. It seemed rude not to.",
        "Would you sit with me? You needn't talk. She'd have done all the talking.",
      ],
    },
  },
};
