import { Flag } from "@vektor/longshadow-wasm";
import { READINGS } from "../rules";
import { Told } from "../told";
import type { Choice, Talk } from "../types";
import { WHERE } from "../where";

const INES = Told.met + 10;
const NOT_YET: Choice = { text: "Not yet. Some of them are not ready.", to: "later" };

const ODA: Choice[] = [
  { text: "You have held this for twenty-three years.", to: "years" },
  { text: "You had the warning in your hand.", when: { has: [Told.warningRead] }, to: "warning" },
  {
    text: "Half the valley says it was their fault.",
    when: { count: [[Told.owned, 7, 4]] },
    to: "everybody",
  },
  { text: "I met her. On the road.", when: { has: [INES] }, to: "met" },
  {
    text: "What do you see from up here?",
    when: { count: [[Flag.READINGS, READINGS.length, 5]] },
    to: "ready",
  },
  { text: "It is time.", when: { not: [Told.truth] }, to: "wave" },
  { text: "It is time.", when: { has: [Told.truth] }, to: "minute" },
  NOT_YET,
];

export const oda: Talk = {
  person: "Oda Marrel",
  spots: [
    { ...WHERE.odaHome, when: { has: [Flag.EVENING] } },
    { ...WHERE.oda, when: { has: [Flag.BELL_WARDENS], not: [Flag.HOUR_STRUCK] } },
  ],
  start: [
    { when: { has: [Flag.EVENING, Told.clothTold] }, node: "stars" },
    { when: { has: [Flag.EVENING] }, node: "asleep" },
    { node: "top" },
  ],
  nodes: {
    top: {
      say: [
        "You climb like your mother. Badly, and without stopping.",
        "Don't come any closer. If I let go with one hand it goes on by itself.",
        "There's a chair, if you're tired. I have never used it.",
      ],
      choices: ODA,
    },
    years: {
      say: [
        "Eight thousand three hundred sleeps. I took none of them.",
        "You get used to it. No. That is a thing one says.",
      ],
      choices: ODA,
    },
    warning: {
      say: [
        "Yes. I saw the seal. I thought: that will be Ines, saying sorry. Let her wait.",
        "We had quarrelled at breakfast. About whether you were warm enough.",
        "I've been on time all my life, except for five minutes.",
      ],
      choices: ODA,
    },
    everybody: {
      who: "Tam",
      say: [
        "Every one of them did one small thing that week, or left one undone. Nobody ever told the others.",
        "They have told me now. Each of them says that it was them. They were all quite sure.",
      ],
      to: "dare",
    },
    dare: {
      say: [
        "All of them?",
        "How dare they. It was me.",
        "...I have been alone up here with something that belonged to everybody.",
      ],
      choices: ODA,
    },
    met: {
      say: ["You woke her.", "And she ran."],
      choices: [
        { text: "Towards the children.", to: "children" },
        { text: "She knew the hat.", to: "children" },
      ],
    },
    children: {
      say: [
        "Of course she did.",
        "I could have stopped any hour in her life, and I got that one. It's so like her.",
      ],
      choices: ODA,
    },
    ready: {
      say: [
        "I see lamps on the road. I see a bridge that's whole, and a wall, and the tarn is a puddle.",
        "I see a light at Saltreach that has been dark since I was fifty.",
        "I've looked at this valley for a very long time, and I've never seen it hold its breath like that.",
      ],
      choices: ODA,
    },
    later: {
      say: ["Then go down again. I can hold it a little longer.", "I have had practice."],
      choices: [
        { text: "[Put a hand on the hat.]", when: { has: [Told.signs + 2] }, to: "seen" },
        { text: "[Go down.]" },
      ],
    },
    seen: { say: ["...", "I have no hand free. So I'll have to say it. I see you too."] },
    wave: {
      say: [
        "She waved, you know.",
        "The hill was already coming, and we'd quarrelled, and she put up her arm and waved to me all the same.",
        "That is what I've been keeping. Not the valley. Only that.",
      ],
      choices: [
        { text: "Oda. That is not a wave.", when: { has: [Told.signs] }, to: "hold" },
        { text: "[Put a hand to the ear.]", when: { has: [Told.signs + 3] }, to: "again" },
        { text: "You can put it down now.", to: "down" },
        NOT_YET,
      ],
    },
    again: {
      say: ["I said: she waved.", "No. I said that she put up her arm. One arm. Quite straight."],
      choices: [
        { text: "Oda. That is not a wave.", when: { has: [Told.signs] }, to: "hold" },
        { text: "You can put it down now.", to: "down" },
        NOT_YET,
      ],
    },
    hold: {
      who: "Tam",
      say: [
        "One arm, straight up. It's on the plate at the mirror, on the hill. You must have taught it to her.",
        "It means: hold.",
      ],
      to: "asked",
    },
    asked: {
      say: [
        "Hold.",
        "She saw it. She saw it before I did. And she asked me for a minute, so that they could get out.",
        "She asked me for one minute.",
        "And I gave her twenty-three years.",
      ],
      sets: [Told.truth],
      choices: [
        { text: "[Raise both arms.]", when: { has: [Told.signs + 1] }, to: "letgo" },
        { text: "Then give her the rest of it.", to: "rest" },
      ],
    },
    minute: {
      say: ["She asked me for a minute. I know. I've been thinking of nothing else."],
      choices: [
        { text: "[Raise both arms.]", when: { has: [Told.signs + 1] }, to: "letgo" },
        { text: "Then give her the rest of it.", to: "rest" },
        NOT_YET,
      ],
    },
    letgo: {
      who: "",
      say: [
        "Both arms, straight up. You hold them there until they shake.",
        "She knows what it means. She has known it longer than anybody.",
        "Oda Marrel looks at your hands, and then at hers.",
      ],
      to: "opens",
    },
    rest: { say: ["Yes.", "Yes. It's hers."], to: "opens" },
    down: {
      say: [
        "I don't think I can. That's not stubbornness. I mean the hands. They have forgotten the other way.",
        "You'll have to help me. One finger, and then the next. Start with the small one.",
      ],
      to: "opens",
    },
    opens: { who: "", say: ["Oda lets go."], sets: [Flag.HOUR_STRUCK] },
    stars: {
      who: "",
      say: [
        "Oda Marrel is asleep. She is lying down.",
        "Somebody has hung a curtain round her. It is almost as dark as the night, and it has stars in it.",
      ],
    },
    asleep: {
      who: "",
      say: [
        "Oda Marrel is asleep. She is lying down.",
        "Everyone who passes walks on the grass, so as not to wake her.",
      ],
    },
  },
};

export const ines: Talk = {
  person: "Ines Marrel",
  held: { not: [Flag.EVENING, Told.inesHome] },
  spots: [
    { ...WHERE.ines, when: { has: [Told.inesHome], not: [Flag.EVENING] } },
    { ...WHERE.inesHome, when: { has: [Told.inesHome] } },
    { ...WHERE.ines, when: { not: [Flag.HOUR_STRUCK] } },
  ],
  start: [
    { when: { has: [Told.inesHome] }, node: "home" },
    { when: { lamp: true, not: [INES] }, node: "wakes" },
    { when: { lamp: true }, node: "again" },
    { when: { has: [Told.signs] }, node: "sign" },
    { node: "still" },
  ],
  nodes: {
    still: {
      who: "",
      say: [
        "She has your chin. Or you have hers.",
        "One foot is off the ground. One arm is straight up, and she looks past you, at the Needle.",
        "There's frost on her eyelashes. She is as old as you are.",
      ],
    },
    sign: {
      who: "",
      say: [
        "One arm, straight up. You have seen that figure, on a small brass plate.",
        "She isn't waving. She never was. She is saying: hold.",
      ],
    },
    wakes: {
      say: [
        "Hold! Hold the hour! There are children in the...",
        "Who are you? Why have you got my mother's hat?",
      ],
      choices: [
        { text: "I'm Tam.", to: "tam" },
        { text: "Stay in the light. Please.", to: "stay" },
      ],
    },
    tam: {
      say: [
        "That's funny. I have a Tam. She's asleep, in a basket.",
        "I said that I'd be back by five.",
        "Look, you've got legs. You take the bridge and I'll take the school. Run!",
      ],
      to: "cover",
    },
    stay: {
      say: ["In the... are you mad? Look up! Look at the hill! I have to get them out!"],
      to: "cover",
    },
    cover: {
      who: "",
      say: [
        "She turns towards the village. Three more steps and she is out of your light, and deeper in.",
        "You cover the lamp.",
        "She has her arm up again. She has already forgotten you. You go and stand somewhere else for a while.",
      ],
      sets: [INES],
      covers: true,
    },
    again: {
      say: ["Hold! Hold the hour! There are children..."],
      choices: [
        { text: "I know. I'll get them.", to: "know" },
        { text: "[Cover the lamp.]", covers: true },
      ],
    },
    know: {
      say: ["You will? All of them? There are twenty. Count them. Promise that you'll count them."],
      to: "dark",
    },
    dark: { who: "", say: ["You promise. Then you cover the lamp."], covers: true },
    home: {
      say: [
        "They tell me I have a daughter, and that she's as old as I am. I said that this was rude of her.",
        "You used to fit in a basket.",
      ],
      choices: [
        { text: "You said you'd be back by five.", to: "five" },
        {
          text: "You wrote that I should have a hat.",
          when: { has: [Told.basketRead] },
          to: "hat",
        },
      ],
    },
    five: {
      say: [
        "I know. I'm so late.",
        "What have I missed? No, don't tell me all of it now. Tell me one thing.",
      ],
      to: "name",
    },
    hat: {
      say: [
        "It suits you. It never suited me, I haven't got the ears.",
        "You have my ears. Oh, no. I'm sorry.",
      ],
      to: "name",
    },
    name: {
      say: ["What do they call you? Is it still Tam?"],
      choices: [
        { text: "It's still Tam.", to: "chose" },
        { text: "You chose it.", to: "chose" },
      ],
    },
    chose: {
      say: [
        "Good. I was going to ask you if you liked it. I was going to wait until you could talk.",
      ],
    },
  },
};
