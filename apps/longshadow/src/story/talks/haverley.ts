import { Flag, Hour } from "@vektor/longshadow-wasm";
import { Told } from "../told";
import type { Choice, Talk } from "../types";
import { WHERE } from "../where";
import { askLamp, asked, BYE, day, giveLamp, knowSignal, out, tellSignal } from "./common";

const BRAM: Choice[] = [
  {
    text: "What do I do first?",
    when: { not: [Flag.BELLS + Hour.six, Flag.BELLS + Hour.nine] },
    to: "first",
  },
  { text: "Tell me about my mother.", to: "ines" },
  { text: "Your mill has old stones in it. Where from?", when: { not: [Told.owned] }, to: "wall" },
  {
    text: "Bram. I need your north wall.",
    when: { has: [Told.owned], not: [Flag.MASONS, Flag.WALL_GAP] },
    to: "masons",
  },
  {
    text: "Edda Quill has answered your letter.",
    when: { has: [Told.proposalRead], not: [Told.proposalTold] },
    to: "edda",
  },
  {
    text: "Pim needs a song that makes people sleep.",
    when: { has: [Told.schoolAsked], not: [Told.schoolSong] },
    to: "song",
  },
  askLamp("bram"),
  tellSignal("bram"),
  BYE,
];

export const bram: Talk = {
  person: "Bram Osk",
  spots: day(WHERE.bram, WHERE.bramHome),
  start: [
    { when: { has: [Flag.EVENING, Told.proposalTold, out("wall")] }, node: "late" },
    { when: { has: [Flag.EVENING, out("wall")] }, node: "shy" },
    { when: { has: [Flag.EVENING] }, node: "alone" },
    { when: { not: [Flag.TOOLS] }, node: "birthday" },
    { when: { not: [Flag.MILL_WHEEL] }, node: "wheel" },
    { when: { not: [Flag.TOOLS + 1] }, node: "turns" },
    { when: { has: [Flag.WALL_STONES] }, node: "draught" },
    { when: { hours: [Hour.midnight] }, node: "midnight" },
    { when: { hours: [Hour.six, Hour.nine, Hour.noon] }, node: "morning" },
    { node: "hub" },
  ],
  nodes: {
    birthday: {
      say: [
        "There she is. Twenty-three. Happy birthday.",
        "I counted it in sleeps, twice, and got two different numbers. So it is today, or it was Thursday.",
        "You are as old as your mother now. To the day. Unless it was Thursday.",
      ],
      choices: [
        { text: "Do I get a present?", to: "present" },
        { text: "How is that, for you?", to: "strange" },
      ],
    },
    strange: {
      say: ["Like a clock I can read. I don't care for it.", "Ask me something with flour in it."],
      to: "present",
    },
    present: {
      say: [
        "Presents are inside, and inside is dark, because the wheel has stopped. The shade has got it again.",
        "Here. Take the lamp in and stand close to it. F lights it.",
        "What the light touches goes on. What lies in shade stays put. You know that. The wheel doesn't.",
        "If it sulks, say something rude. It works for me.",
      ],
      sets: [Flag.TOOLS],
    },
    wheel: { say: ["Under the mill, on the shady side. Lamp close to the wheel. And be rude."] },
    turns: {
      say: ["Listen to that. It never does that for me the first time. What did you say to it?"],
      choices: [
        { text: "Please.", to: "gifts" },
        { text: "What you always say.", to: "gifts" },
      ],
    },
    gifts: {
      say: [
        "Well. It worked.",
        "This was your mother's. She measured roads with it, for the shade. Jump off something and press R.",
        "And this is the striker. For bells. It was your grandmother's, and I was to give it to you never.",
        "But the Needle has a crack in it. Since then the hill above Sallow moves. A hand's breadth a day.",
        "I put sticks in the ground, so I know. It is about sixty hands from the roof of the school.",
      ],
      sets: [Flag.TOOLS + 1, Flag.TOOLS + 2],
      choices: [
        { text: "What have the bells to do with it?", to: "bells" },
        { text: "What does Grandmother say?", to: "oda" },
      ],
    },
    oda: {
      say: [
        "She says no. She has put the old field machines round the bells, to say it for her.",
        "They were built to mow. They are very thorough.",
      ],
      to: "bells",
    },
    bells: {
      say: [
        "One bell opens the Needle. The more of them ring, the harder it is for her to hold the clock.",
        "When she lets go it is a quarter to five, and the hill comes down on Sallow, with everybody in it.",
        "And don't think you can shine it awake. Turned light stops at the frost there. Only a lamp gets in.",
      ],
      to: "first",
    },
    first: {
      say: [
        "The bells are the easy part. The hard part is to have those people ready before she lets go.",
        "Ask around. Everybody here knows one thing that is wrong with that hill, and nobody says it aloud.",
        "The lake is nearest. Jory Tull will tell you he's a ferryman. Be kind about it.",
        "And look at Sallow, once, before you decide anything. Don't wake anybody. Not one alone.",
      ],
    },
    hub: {
      say: ["Sit down. You have been running. I can tell by the hat."],
      choices: BRAM,
    },
    morning: {
      say: ["Look at that. Light on the wrong side of the house. I have had to move the bench."],
      choices: BRAM,
    },
    midnight: {
      say: [
        "So that is what it looks like. I had forgotten. I had honestly forgotten.",
        "Tonight. There. I have said it, and I'm not sorry.",
      ],
      choices: BRAM,
    },
    draught: {
      say: ["There's a draught where my north wall was. Best draught I ever had."],
      choices: BRAM,
    },
    ines: {
      say: [
        "She left you here in a basket at three o'clock. Back by five, she said.",
        "She walked fast and talked fast, and she took the short way through everything.",
        "You sleep like her. Nobody else in this valley can sleep like that. That's why the shade never got you.",
        "The hour only caught what was awake.",
      ],
      choices: BRAM,
    },
    wall: {
      say: [
        "...",
        "There was a wall above Sallow. A long one, slantwise, to turn the hill aside, if the hill ever came.",
        "It hadn't come in two hundred years. And I was building a mill.",
        "Good stones. Already square. I had the cart. I took them in one summer, and people waved.",
        "Edda was teaching just under it. I waved back.",
      ],
      sets: [Told.owned, asked("wall")],
      choices: [
        { text: "You didn't know.", to: "knew" },
        { text: "Where are the stones now?", to: "stones" },
      ],
    },
    knew: {
      say: ["I'm a miller. I know what a wall is for."],
      to: "stones",
    },
    stones: {
      say: [
        "You are leaning on them. The whole north side of the mill.",
        "Say the word and I take it down.",
      ],
      choices: [
        { text: "Take it down.", when: { not: [Flag.WALL_GAP] }, to: "masons" },
        { text: "Not now." },
      ],
    },
    masons: {
      say: [
        "Good. I have hated that wall for twenty-three years. It is so well built.",
        "The hoist on the mill has a cable to Sallow. The wheel can pull, or you can, if you have the breath.",
        "Send them over and close the gap above the school. They know where they go. They were there first.",
      ],
      sets: [Flag.MASONS],
    },
    edda: {
      say: ["She... it is still on her desk?", "What does she say?"],
      choices: [
        { text: "Yes. But see her about the commas.", to: "commas" },
        { text: "She has corrected it. In red.", to: "red" },
      ],
    },
    red: {
      say: ["Of course she has. All of it?"],
      choices: [{ text: "To the bottom. There it says yes.", to: "commas" }],
    },
    commas: {
      say: [
        "Yes.",
        "Twenty-three years. I thought that she was thinking about it.",
        "I never could do commas. I put them in where I run out of breath.",
        "I was thirty-three. She is still thirty-one, Tam. What will she say to this?",
      ],
      sets: [Told.proposalTold],
      choices: [
        { text: "She'll correct you.", to: "correct" },
        { text: "She'll say you are late.", to: "correct" },
      ],
    },
    correct: { say: ["Ha.", "Yes. She will. Go away now, I have to be busy with a sack."] },
    song: {
      say: [
        "The one I sang to you? It has no words. I made them up each time. It was mostly about flour.",
        "The trick is to get slower. If you get slower than the person, the person falls asleep.",
        "I'll write it down for Pim. Down, down, a bit, down. There.",
      ],
      sets: [Told.schoolSong],
    },
    lamp: giveLamp(
      "bram",
      "Take the one from over my bed. I only kept it lit for you.",
      "I'll stay in the sun till you're back. It isn't as if it were going anywhere.",
    ),
    signal: knowSignal(
      "bram",
      "One, long. And then?",
      "Then I go to the bridge with every rope I own, and I pull out whoever comes. Good. I can do that.",
    ),
    late: {
      say: [
        "She walked up to me, looked at me for a good while, and said: You are late.",
        "I said there was traffic.",
        "She laughed, Tam. Then she got out a pencil.",
      ],
    },
    shy: {
      say: [
        "Edda Quill is over there. She's thirty-one. I am fifty-six and I have flour in my ears.",
        "I wrote her a letter once. I expect it got lost. I'll go over in a minute.",
      ],
    },
    alone: {
      say: [
        "I sat in the dark for a bit. It's very good, isn't it. Edda always said it was the best part.",
        "She'd have been cross with me by now. I keep waiting for it.",
        "Stay a while. You don't have to say anything.",
      ],
    },
  },
};

const NETTIE: Choice[] = [
  { text: "How is business?", to: "trade" },
  { text: "Your mother is in Sallow.", when: { not: [Told.owned + 6] }, to: "mother" },
  {
    text: "Pim wants to borrow some darkness.",
    when: { has: [Told.schoolAsked], not: [Told.schoolDark] },
    to: "dark",
  },
  { text: "How dark is your darkest cloth?", when: { not: [Told.clothAsked] }, to: "cloth" },
  {
    text: "I held your cloth up to midnight.",
    when: { has: [Told.clothAsked, Flag.HOURS + Hour.midnight], not: [Told.clothTold] },
    to: "compare",
  },
  askLamp("nettie"),
  tellSignal("nettie"),
  BYE,
];

export const nettie: Talk = {
  person: "Nettie Pell",
  spots: day(WHERE.nettie, WHERE.nettieHome),
  start: [
    { when: { has: [Flag.EVENING, out("lamps")] }, node: "agnes" },
    { when: { has: [Flag.EVENING] }, node: "without" },
    { when: { not: [Told.met + 1] }, node: "hello" },
    { when: { hours: [Hour.midnight] }, node: "ruin" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "Curtains, blinds, shutters, hoods for babies. I sell darkness by the yard, and it is never enough.",
        "You are Bram's girl. You were my best customer. You slept through everything.",
      ],
      sets: [Told.met + 1],
      choices: NETTIE,
    },
    hub: {
      say: ["Mind the linen. It is the good kind, you can't see your hand in it."],
      choices: NETTIE,
    },
    ruin: {
      say: [
        "Somebody is giving it away! The whole sky full! For nothing!",
        "...it is very well made, I must say.",
      ],
      choices: NETTIE,
    },
    trade: {
      say: [
        "I'm the richest woman in the valley. When the sun goes down I'm a woman with nine hundred curtains.",
        "I pray for it all the same. Don't tell the customers.",
      ],
      choices: NETTIE,
    },
    mother: {
      say: [
        "Second house on the left. She said the light in the afternoon gave her headaches. So I made her curtains.",
        "The thickest I ever wove. Four layers. You couldn't hear a dog through them. You couldn't hear a bell.",
        "I sold her the thing that will kill her, and I gave her a discount.",
      ],
      sets: [Told.owned + 6, asked("lamps")],
      choices: [
        { text: "Could we just carry her out?", to: "carry" },
        { text: "What if they all woke at once?", to: "once" },
      ],
    },
    carry: {
      say: [
        "We tried, the first year. You hold a lamp to one of them and they see that hill, and they run.",
        "Not out. In. Home, to their own. My mother ran back for her cat. She's four steps further in than she was.",
        "Never wake one alone.",
      ],
      to: "once",
    },
    once: {
      say: [
        "All of them? They'd see each other. They would see that nobody is missing.",
        "There are six old posts on that road. Six lamps. But a lamp is all that a person has, here.",
        "You would have to ask people to stay in the sun and wait for you. Ask me first.",
      ],
    },
    dark: {
      say: [
        "For the school? Half a yard of the four-layer. No, a whole yard.",
        "No charge. I like to see a child go into the trade.",
      ],
      sets: [Told.schoolDark],
    },
    cloth: {
      say: [
        "That is the question, isn't it. I was twenty-six when I last saw a night. I weave it from memory.",
        "Take this piece. If you ever stand in a real one, hold it up and tell me what I got wrong.",
      ],
      sets: [Told.clothAsked],
    },
    compare: {
      say: ["And? Don't be polite."],
      choices: [
        { text: "Yours is darker. The real one has holes in it.", to: "stars" },
        { text: "It's the same. Only there is more behind it.", to: "stars" },
      ],
    },
    stars: {
      say: [
        "Holes. The stars! I left out the stars. Twenty-three years, and nobody complained.",
        "Give me that needle. No, the thin one. How many are there?",
        "Never mind. I'll start on the left.",
      ],
      sets: [Told.clothTold],
    },
    lamp: giveLamp(
      "nettie",
      "The brass one. It was hers.",
      "If she asks, I'm still charging her for the curtains. She'll walk faster if she's angry.",
    ),
    signal: knowSignal(
      "nettie",
      "One long flash. I shall have blankets at the bridge. I have nine hundred.",
    ),
    agnes: {
      say: [
        "She's sixty. I'm forty-nine. She has already told me that I look tired.",
        "Then she looked at the sky and said: Well, that's better than yours.",
        "I have never been so happy to lose a customer.",
      ],
    },
    without: {
      say: [
        "I took them all down. Every curtain in the shop. I wanted to see it properly.",
        "She'd have said it was draughty.",
        "Would you like one? To sit under. You don't have to buy it.",
      ],
    },
  },
};
