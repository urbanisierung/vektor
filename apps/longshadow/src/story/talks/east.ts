import { Flag, Hour } from "@vektor/longshadow-wasm";
import { reading } from "../rules";
import { Told } from "../told";
import type { Choice, Talk } from "../types";
import { WHERE } from "../where";
import { askLamp, asked, BYE, day, giveLamp, knowSignal, tellSignal } from "./common";

const HALLA: Choice[] = [
  { text: "What will the weather be?", to: "weather" },
  { text: "What did you write on the last day?", when: { not: [Told.warningRead] }, to: "last" },
  {
    text: "Emmet's slightlies add up to four metres.",
    when: { has: [asked("tarn")], not: [Told.slightlyTold, reading("tarn")] },
    to: "four",
  },
  { text: "Where is the bell?", when: { not: [Flag.BELLS + Hour.noon] }, to: "bell" },
  askLamp("halla"),
  tellSignal("halla"),
  BYE,
];

export const halla: Talk = {
  person: "Sister Halla",
  spots: day(WHERE.halla, WHERE.hallaHome),
  start: [
    { when: { has: [Flag.EVENING] }, node: "evening" },
    { when: { not: [Told.met + 3] }, node: "hello" },
    { when: { has: [reading("tarn"), Told.slightlyTold] }, node: "different" },
    { when: { hours: [Hour.six, Hour.nine, Hour.noon] }, node: "doubt" },
    { when: { hours: [Hour.midnight] }, node: "stars" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "One moment. I am observing.",
        "...",
        "Same. There. Eight thousand three hundred and twelve. What can I do for you?",
      ],
      sets: [Told.met + 3],
      choices: HALLA,
    },
    hub: { say: ["Same. Don't let me keep you."], choices: HALLA },
    doubt: {
      say: ["The sun is in the wrong place. I have written: Same, from the other side."],
      choices: HALLA,
    },
    stars: {
      say: [
        "Clear. Calm. Visibility... I don't have a word. I can see things that are very far away.",
        "I have asked Emmet to hold the pencil.",
      ],
      choices: HALLA,
    },
    different: {
      say: [
        "I wrote a new word today. I had to sharpen the pencil for it.",
        "Different.",
        "He put nothing after it. He said it was quite enough.",
      ],
      choices: HALLA,
    },
    weather: {
      say: [
        "Late afternoon, followed by late afternoon.",
        "It's a good climate for hay. It is a poor one for reports.",
      ],
      choices: HALLA,
    },
    last: {
      say: [
        "It had rained for nine days. I wrote: The tarn is over the mark. The hill above Sallow is moving. Ring now.",
        "It's the only report of mine that ever mattered. I gave it to our quickest boy.",
        "I have never asked him. He has never told me. We have breakfast together every day.",
      ],
      choices: HALLA,
    },
    four: {
      say: [
        "Four metres. In that tarn. Above that hill.",
        "I thought that he was being poetic!",
        "Eight thousand times he told me, and I corrected his spelling.",
        "It has to come out. I'd do it myself, but I'm sixty-eight and there is a machine on the path.",
      ],
      sets: [Told.slightlyTold],
    },
    bell: {
      say: [
        "Three ledges up, where the wind is. Noon. There's no shade up there to hide in, at any hour.",
        "I believe that a sensible person would bring some.",
      ],
    },
    lamp: giveLamp("halla", "I read by it. I've read everything. Take it."),
    signal: knowSignal(
      "halla",
      "One long flash. It was we who invented it, you know. For exactly this.",
      "I will ring the small bell too. In case anybody is looking the other way.",
    ),
    evening: {
      say: [
        "Dusk. Wind from the west. A smell of rain by morning. By morning! I have written two pages.",
        "Emmet says that it will be warmer tomorrow. But slightly.",
        "Tomorrow. Would you mind if I said it again?",
      ],
    },
  },
};

const EMMET: Choice[] = [
  { text: "But slightly what?", when: { not: [asked("tarn"), reading("tarn")] }, to: "slightly" },
  {
    text: "Who carried the last report to the Needle?",
    when: { any: [Told.warningRead, Told.met + 3], not: [Told.owned + 3] },
    to: "goat",
  },
  {
    text: "How do I let the water out?",
    when: { has: [asked("tarn")], not: [reading("tarn")] },
    to: "how",
  },
  askLamp("emmet"),
  BYE,
];

export const emmet: Talk = {
  person: "Brother Emmet",
  spots: day(WHERE.emmet, WHERE.emmetHome),
  start: [
    { when: { has: [Flag.EVENING] }, node: "evening" },
    { when: { not: [Told.met + 4] }, node: "hello" },
    { when: { has: [reading("tarn")] }, node: "down" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "She writes the report. I'm the one who adds: but slightly.",
        "It's not a joke. People think it is a joke.",
      ],
      sets: [Told.met + 4],
      choices: EMMET,
    },
    hub: { say: ["Watch your step. It has frozen. But slightly."], choices: EMMET },
    down: {
      say: [
        "I measured it again. Lower. A lot. I don't know how to write a lot. I've had no practice.",
      ],
      choices: EMMET,
    },
    slightly: {
      say: [
        "Nobody has ever asked me that.",
        "The tarn. It rises. Half a millimetre between one sleep and the next. I have a stick with notches.",
        "It melts at the edge where the sun gets in, and it can't get out, because the sluice is in the shade.",
        "Half a millimetre, eight thousand times. That's four metres of water, leaning on that hill.",
      ],
      sets: [asked("tarn")],
      choices: [
        { text: "And nobody noticed?", to: "poetic" },
        { text: "How do I let it out?", to: "how" },
      ],
    },
    poetic: {
      say: ["I noticed. I wrote it down every day. I may have been too brief."],
      to: "how",
    },
    how: {
      say: [
        "The sluice first. Its wheel only turns in the light. There's a rock stuck in the channel under it, in mid-air.",
        "Then there's the weir. Send it left and the lake gets it. Send it right and it goes down to the Burn.",
        "I can't tell you which. They both asked nicely.",
      ],
    },
    goat: {
      say: [
        "I did. I was thirteen. I had the note inside my hat. I ran all the way.",
        "And there was a goat, on a roof. I don't know how it got up there. I stopped to see how it would get down.",
        "Ten minutes. She only had the note for five before it happened. If she had had fifteen.",
        "It never came down. It's still up there. I go and look at it. We don't speak.",
      ],
      sets: [Told.owned + 3],
      choices: [
        { text: "She never opened it, Emmet.", when: { has: [Told.warningRead] }, to: "unopened" },
        { text: "You were thirteen.", to: "thirteen" },
      ],
    },
    unopened: {
      say: [
        "She what?",
        "It would have made no... it made no difference? The goat made no difference?",
        "I need to sit down. Not slightly. Properly.",
      ],
    },
    thirteen: { say: ["Yes. And then I was thirteen for a very long time."] },
    lamp: giveLamp("emmet", "It's a small one. It gives light. But, well. You know."),
    evening: {
      say: [
        "I went to see the goat. It looked at the sunset, and then it jumped down. Like that. It was easy.",
        "I laughed so much that Sister Halla came out to observe me.",
      ],
    },
  },
};

const MARIT: Choice[] = [
  { text: "What are you digging for?", to: "dig" },
  {
    text: "The bridge below Sallow has holes in it.",
    when: { not: [Told.owned + 2] },
    to: "bridge",
  },
  {
    text: "Your heap is across the road.",
    when: { has: [asked("road")], not: [Flag.ROAD_CLEAR] },
    to: "heap",
  },
  { text: "Is something wrong with Dov?", when: { not: [Told.olderAsked] }, to: "older" },
  { text: "Where is the bell?", when: { not: [Flag.BELLS + Hour.midnight] }, to: "bell" },
  askLamp("marit"),
  BYE,
];

export const marit: Talk = {
  person: "Marit Lind",
  spots: day(WHERE.marit, WHERE.maritHome),
  start: [
    { when: { has: [Flag.EVENING] }, node: "father" },
    { when: { not: [Told.met + 6] }, node: "hello" },
    { when: { has: [reading("tarn"), Flag.TARN_TO_BURN] }, node: "water" },
    { when: { hours: [Hour.midnight] }, node: "cool" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "In or out? You are letting the heat in.",
        "Marit. That one there is my brother Dov, and the small one with the sign is mine. Drink something.",
      ],
      sets: [Told.met + 6],
      choices: MARIT,
    },
    hub: {
      say: ["Mind your head. We measured it for Dov, and he has stopped growing."],
      choices: MARIT,
    },
    cool: {
      say: [
        "Cold! I'm cold! Pim, feel my hands! Oh, that is lovely. How long can you leave it like this?",
      ],
      choices: MARIT,
    },
    water: {
      say: [
        "There's water in the channel. There is a green thing next to it. Nobody is allowed to breathe on it.",
      ],
      choices: MARIT,
    },
    dig: {
      say: [
        "Shade. Good shade is nine metres down. You get twenty-three years of afternoon out here, and it's all this afternoon.",
        "Other mines dig for something and leave a hole. We keep the hole.",
      ],
      choices: MARIT,
    },
    bridge: {
      say: [
        "Eleven. It has eleven holes.",
        "I was twelve and Dov was eighteen, and he should have known better. We built a den. It needed a floor.",
        "We were going to put them back on Friday.",
        "Father was bringing the cart home over that bridge. He's standing in front of it now. He's just noticed.",
      ],
      sets: [Told.owned + 2, asked("road")],
      choices: [
        { text: "Where are the planks?", to: "planks" },
        { text: "You were twelve.", to: "twelve" },
      ],
    },
    twelve: { say: ["I'm thirty-five now, and I still haven't put them back."], to: "planks" },
    planks: {
      say: [
        "Still in the den. Dov goes and sits there. Ask him, he'll pretend that he doesn't know what you mean.",
      ],
    },
    heap: {
      say: [
        "I know. All this rock had to go somewhere, and nobody was using the road.",
        "It would take us a year with shovels. It'd take one of those rollers a second, if it had a reason.",
        "Or look up. There's a boulder hanging over it that has been about to help since before you could walk.",
      ],
    },
    older: {
      say: [
        "It's his birthday. He's forty-one. Father is forty.",
        "He's older than his own father, and he doesn't know who to ask about it.",
        "If you go through Sallow, ask Father something for me. What does he say to a man of forty-one?",
      ],
      sets: [Told.olderAsked],
    },
    bell: {
      say: [
        "At the bottom of the cistern, where it's darkest. We dug the other way as soon as we heard it breathe.",
        "Midnight, that one. Pim wants it more than anything. Pim wants to see what we're all afraid of.",
      ],
    },
    lamp: giveLamp(
      "marit",
      "Here. We'll stay up in the sun till you bring it back. Pim can tell us if the hole is still there.",
    ),
    father: {
      say: [
        "He got down from the cart and looked at the two of us, and he said: Whose are you?",
        "And Dov said: Yours. We've brought your planks back.",
        "He counted them. He actually counted them. And then he couldn't speak.",
      ],
    },
  },
};

const DOV: Choice[] = [
  { text: "Eleven planks, Dov.", when: { has: [asked("road")], not: [Flag.PLANKS] }, to: "planks" },
  {
    text: "Your father says: stop lifting with your back.",
    when: { has: [Told.olderWord], not: [Told.olderTold] },
    to: "back",
  },
  askLamp("dov"),
  tellSignal("dov"),
  BYE,
];

export const dov: Talk = {
  person: "Dov Lind",
  spots: day(WHERE.dov, WHERE.dovHome),
  start: [
    { when: { has: [Flag.EVENING, Told.olderTold] }, node: "both" },
    { when: { has: [Flag.EVENING] }, node: "older" },
    { when: { not: [Told.met + 7] }, node: "hello" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: ["Mm.", "Dov.", "Marit does the talking. I do the rock."],
      sets: [Told.met + 7],
      choices: DOV,
    },
    hub: { say: ["Mm."], choices: DOV },
    planks: {
      say: [
        "What planks.",
        "...",
        "It was a good den. I oil them. So they'd be right, when somebody came.",
        "I'll strap them for you. Smooth side up. He's particular about that.",
      ],
      sets: [Flag.PLANKS],
    },
    back: {
      say: [
        "He said that?",
        "He always said that. I thought I'd made it up. You start to think that you made it all up.",
        "I do lift with my back.",
      ],
      sets: [Told.olderTold],
    },
    lamp: giveLamp("dov", "Here. It's bright. Hang it near Father."),
    signal: knowSignal(
      "dov",
      "One, long.",
      "I'll be on the bridge. I'll be standing on every plank.",
    ),
    both: {
      say: [
        "He watched me carry him up the bank. He said it again.",
        "I'm forty-one. I've never been told off so nicely.",
      ],
    },
    older: {
      say: [
        "He's a year younger than me. He asked who taught me to use a pick.",
        "I said: You did. Mm. That was a good thing to say.",
      ],
    },
  },
};

const PIM: Choice[] = [
  { text: "What do you teach?", to: "teach" },
  {
    text: "What does the school still need?",
    when: { has: [Told.schoolAsked], not: [Told.schoolDone] },
    to: "need",
  },
  {
    text: "I have a song, some dark, and a yawn.",
    when: { has: [Told.schoolSong, Told.schoolDark, Told.schoolYawn], not: [Told.schoolDone] },
    to: "lesson",
  },
  { text: "What do you do with somebody who's held?", when: { not: [asked("lamps")] }, to: "wake" },
  askLamp("pim"),
  BYE,
];

export const pim: Talk = {
  person: "Pim",
  spots: day(WHERE.pim, WHERE.pimHome),
  start: [
    { when: { has: [Flag.EVENING, Told.schoolDone] }, node: "graduate" },
    { when: { has: [Flag.EVENING] }, node: "excited" },
    { when: { not: [Told.met + 8] }, node: "hello" },
    { when: { hours: [Hour.midnight] }, node: "midnight" },
    { when: { has: [Told.schoolDone] }, node: "asleep" },
    { node: "hub" },
  ],
  nodes: {
    hello: {
      say: [
        "This is the School for How to Sleep. I am the headmaster. You're late. That's good, late is part of it.",
        "I'm nine. I've been to sleep four thousand times and nobody ever showed me how.",
      ],
      sets: [Told.met + 8],
      choices: PIM,
    },
    hub: { say: ["Shoes off, please. Hat can stay."], choices: PIM },
    midnight: {
      say: ["IS THAT IT? IS THAT WHAT IT LOOKS LIKE?", "Why did nobody say that it's UP?"],
      choices: PIM,
    },
    teach: {
      say: [
        "Lying down. Turning over. The other side of the pillow. Bedtime is the big exam.",
        "Grown-ups say that when the sun goes down everybody will know how to do it. But they've all forgotten.",
        "So when it happens somebody has to be ready.",
      ],
      to: "need",
    },
    need: {
      say: [
        "A song that gets slower. Your Bram has one.",
        "Some proper dark. The curtain lady has it by the yard.",
        "And a yawn. A really big one. There's a captain at the sea who's supposed to be very good.",
      ],
      sets: [Told.schoolAsked],
    },
    lesson: {
      say: [
        "All three? Sit there. You are the class. I'll do it, and you watch if it's right.",
        "First the yawn. Aaah. Then you pull the dark up to here. Then the song, down, down, a bit, down...",
        "...and then you're supposed to... it goes... slower than the...",
      ],
      to: "sleeps",
    },
    sleeps: {
      who: "",
      say: ["The headmaster is asleep.", "You take your hat off after all."],
      sets: [Told.schoolDone],
    },
    asleep: {
      who: "",
      say: [
        "A sign on a stick: SCHOOL IS IN. DO NOT WAKE THE HEADMASTER.",
        "It snores a little. The headmaster, not the sign.",
      ],
    },
    wake: {
      say: [
        "If you wake one, they're scared, and they run. Mum says never do it.",
        "But if you wake everybody, that isn't waking somebody up. That is just morning.",
        "There are six posts on the road there. I counted. You'd need six lamps, and nobody ever has a spare one.",
        "So you have to ask people for the one they use. I would give you mine. If you asked.",
      ],
      sets: [asked("lamps")],
    },
    lamp: giveLamp("pim", "You asked!", "It has a rabbit on it. You can leave the rabbit on."),
    graduate: {
      say: [
        "I'm going to sleep now. I know how. I am only staying up to help the others.",
        "The captain can't stop yawning. The baker's lying on the wrong side of the pillow. It's a lot of work.",
      ],
    },
    excited: {
      say: [
        "I'm not tired. I'm NOT. Did you see that one? It moved! It fell down!",
        "Can you do it again tomorrow? Is it every day? EVERY day?",
      ],
    },
  },
};
