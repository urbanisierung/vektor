/** Villages by the road, the people who come up in the basket, and what they know about the next bend. */
import type { Item, Place } from "./goods";

export interface Village {
  name: string;
  says: string;
  /** What visitors say while they look around. */
  talk: readonly string[];
  /** Asks for this in numbers; the reason is part of the price. */
  wants: readonly { item: Item; count: number; why: string }[];
}
export const VILLAGES: Readonly<Record<Place, readonly Village[]>> = {
  marsh: [
    {
      name: "Little Wading",
      says: "Eleven houses on stilts, one on purpose.",
      talk: [
        "We heard you coming on Sunday. Then we did the washing, had a christening, and here you are.",
        "Is it true that you don't pay ground rent? On what ground?",
        "My gran came up here as a girl and planted a beet. That one there, I'd say.",
      ],
      wants: [
        { item: "marshbeet", count: 6, why: "for the Festival of the Red Tablecloth" },
        { item: "leafrolls", count: 2, why: "for the school, instead of exams" },
      ],
    },
    {
      name: "Goosemere",
      says: "Run by geese. The people help out.",
      talk: [
        "Keep your hands where the geese can see them.",
        "They held a vote about you. You may stay until the evening.",
        "Your tortoise is the first visitor who didn't step back.",
      ],
      wants: [
        {
          item: "frostick",
          count: 5,
          why: "the geese have asked for something crunchy, and one doesn't ask back",
        },
        { item: "beetsoup", count: 2, why: "for the night watch, which is mostly honking" },
      ],
    },
    {
      name: "Upper Puddle",
      says: "Six feet above Lower Puddle, and never lets it forget.",
      talk: [
        "Lower Puddle? Never heard of it. It's down there.",
        "You're the highest thing we've ever had. The vicar is upset.",
        "Could she stand a bit further left? The bowling green's in shade until October.",
      ],
      wants: [
        { item: "bellroot", count: 4, why: "to complete a set of church bells" },
        { item: "tumblepea", count: 5, why: "for the bowling club" },
      ],
    },
  ],
  birch: [
    {
      name: "Nether Birk",
      says: "Two bridges, one river, no hurry.",
      talk: [
        "We take our hats off to a goat here. It has done wonders for the tone.",
        "Look, she's eaten the signpost. It was wrong anyway.",
        "If you're going past my cousin's, tell him yes. He'll know.",
      ],
      wants: [
        { item: "paperleaf", count: 8, why: "the school has eaten its library" },
        { item: "beanstew", count: 2, why: "for the wedding of both bridge-keepers" },
      ],
    },
    {
      name: "Upper Birk",
      says: "Known for its choir, which is known for its stamina.",
      talk: [
        "(hums) Sorry. (hums) It passes. It's been four years.",
        "We rehearse on Tuesdays, from Monday on.",
        "What does she weigh? No, don't tell her that I asked.",
      ],
      wants: [
        { item: "honey", count: 2, why: "for forty sore throats" },
        { item: "grannybean", count: 6, why: "the basses need ballast" },
      ],
    },
    {
      name: "Quillby",
      says: "Everybody here is writing something. Nobody asks how it's going.",
      talk: [
        "I'm on chapter one. I've been on chapter one since the flood.",
        "May I use you? Just the outline. I'd make the tortoise a horse.",
        "You've got a semicolon in your fence. There, that knot.",
      ],
      wants: [
        { item: "goosequill", count: 2, why: "there's been a rush on endings" },
        {
          item: "leektart",
          count: 1,
          why: "for a critic; it must be excellent, so that he's got nothing",
        },
      ],
    },
  ],
  canyon: [
    {
      name: "Kilnhouse",
      says: "Pots from here outlive the people who break them.",
      talk: [
        "We don't get rain. We get a postcard of it, every other year.",
        "Best view in the Cut, up here. And it's come to us. My knees say thank you.",
        "Is that soil? Real black soil? May I put my hand in it? Only for a minute.",
      ],
      wants: [
        { item: "redclay", count: 2, why: "ours has all been made into pots" },
        { item: "gourdsoup", count: 1, why: "for the night shift at the big kiln" },
      ],
    },
    {
      name: "Echo Wells",
      says: "No wells. Good echo.",
      talk: [
        "Good morning! ... Wait for it. ... There. It says you're welcome.",
        "We had eleven wells dug. Fine work. Deep. We keep cheese in them.",
        "You don't have to shout. It does that.",
      ],
      wants: [
        {
          item: "saltmelon",
          count: 2,
          why: "forty people, and it has been a dry year since the founding",
        },
        {
          item: "frostsalad",
          count: 2,
          why: "nobody here has ever shivered, and they would like to try",
        },
      ],
    },
    {
      name: "Last Shade",
      says: "One tree. Seating by appointment.",
      talk: [
        "We measured your shadow. If you stayed, we could found a second village in it.",
        "My appointment with the tree is in March.",
        "Slower than you? The mountain. But he started earlier.",
      ],
      wants: [
        {
          item: "embersquash",
          count: 3,
          why: "the nights are cold and the baker has only two feet to warm",
        },
        { item: "tumblepea", count: 6, why: "for the annual chase" },
      ],
    },
  ],
  snow: [
    {
      name: "Hush",
      says: "Speaks when there's something to say. The last time was in spring.",
      talk: [
        "Mm.",
        "Warm, up here. (A long pause.) Nice.",
        "She came by when my father was small. He waved. We've talked about it since. For us that's a lot.",
      ],
      wants: [
        {
          item: "hushbread",
          count: 2,
          why: "for the annual meeting. Nobody will say what it's about",
        },
        { item: "moonleek", count: 4, why: "(they show you four fingers, and then the moon)" },
      ],
    },
    {
      name: "Stovepipe",
      says: "Seen from above: forty chimneys and a field of snow. The rest is underneath.",
      talk: [
        "We came up through the chimney. It's quicker. Excuse the coat.",
        "Your windows! We'd forgotten that one can have them on the side.",
        "Do take the stairs down. We've lost two hats and a tuba in that drift.",
      ],
      wants: [
        { item: "squashpan", count: 2, why: "it keeps itself warm, and coal is dear" },
        {
          item: "tumbleweed",
          count: 1,
          why: "to sweep the chimneys. Any stiff thing would do, but that one has the build",
        },
      ],
    },
    {
      name: "Bellmoor",
      says: "Rings its bell when somebody arrives. Twice in your case, there's so much of you.",
      talk: [
        "The bell-ringer is my wife. If it rings now, supper's ready.",
        "Avalanches? We've asked them to use the other side.",
        "Can she see us? She looked at me. I'll be better all winter.",
      ],
      wants: [
        {
          item: "frostick",
          count: 6,
          why: "for the snowmen's noses; the mayor's one has gone soft",
        },
        { item: "beetsoup", count: 3, why: "for the skiing school, afterwards" },
      ],
    },
  ],
  lake: [
    {
      name: "Wickwater",
      says: "Dips candles by day and lights them by night, and calls that a week.",
      talk: [
        "She lifts her feet over them. Every single one. I've watched for an hour.",
        "That one, by her knee, that's my mum. She'd have loved this. She would have wanted to steer.",
        "We don't say sad here. We say 'low tide'.",
      ],
      wants: [
        { item: "lampgourd", count: 2, why: "for the children, who aren't allowed matches" },
        { item: "quincejam", count: 2, why: "for the anniversary tea" },
      ],
    },
    {
      name: "Oarsend",
      says: "Built from boats, right way up on the ground floor and upside down on the first.",
      talk: [
        "Mind the step. It's a rudder.",
        "Our house came loose once, and we had a lovely fortnight.",
        "Do you ever moor her? What with?",
      ],
      wants: [
        { item: "fishpie", count: 1, why: "for a captain who has sworn never to ask what's in it" },
        { item: "bellroot", count: 5, why: "to hang on the buoys" },
      ],
    },
    {
      name: "Second Reflection",
      says: "There's another one upside down below it. Relations are good.",
      talk: [
        "Down there they're having tea, too.",
        "I dropped a ring in, and someone put it back on the jetty. I don't ask.",
        "In the water your tortoise is flying. Did you know?",
      ],
      wants: [
        { item: "mothwing", count: 2, why: "for the masked ball, both of them" },
        {
          item: "leektart",
          count: 1,
          why: "and a second one to drop in, if you have it, out of politeness",
        },
      ],
    },
  ],
  coast: [
    {
      name: "Pipbury",
      says: "Apples to the front door and through the hall.",
      talk: [
        "Nobody planted them. They come up in a line, one every hundred paces or so. Great big paces.",
        "The hill by the bay hums in the evenings. We put it down to cider.",
        "She's early! She is never early! Oh, put the good cloth on!",
      ],
      wants: [
        { item: "plumcake", count: 1, why: "for the harvest queen, who has seen enough apples" },
        { item: "honey", count: 2, why: "for the cider that behaves" },
      ],
    },
    {
      name: "Kernel",
      says: "Small, round, and hard to get into. Then very sweet.",
      talk: [
        "We don't talk to strangers. You've been a stranger for a while now, so come in.",
        "My children go sledging on the hill. It's always warm, even in January. Good hill.",
        "The old farmer who was with her last time cried all the way down to the bay, and laughed all the way back.",
      ],
      wants: [
        { item: "meloncup", count: 1, why: "somebody has said something about somebody's hedge" },
        {
          item: "hushwheat",
          count: 6,
          why: "to bake for the hill. We always have. We don't know why",
        },
      ],
    },
    {
      name: "Windfall",
      says: "Lives on what drops. Has never once been disappointed.",
      talk: [
        "Sit under it long enough and it comes to you. That's all of our philosophy, and most of our bruises.",
        "The sheep won't graze on the one side of that hill. They walk around it, as if somebody were asleep.",
        "Not far now. Look at her. She knows.",
      ],
      wants: [
        { item: "hushbread", count: 2, why: "for the first picnic after the last picnic" },
        { item: "grannybean", count: 5, why: "to climb up the apple trees and shake them" },
      ],
    },
  ],
};

export type Trait =
  | "grass"
  | "steep"
  | "hard"
  | "soft"
  | "wet"
  | "dry"
  | "finds"
  | "fair"
  | "quiet";
export const TRAITS: Readonly<Record<Trait, { name: string; says: string; rumour: string }>> = {
  grass: {
    name: "good grass",
    says: "She rests better on this road.",
    rumour: "The grass is so good there that the cows have started to give advice.",
  },
  steep: {
    name: "steep",
    says: "It tires her more.",
    rumour: "It's uphill. Both ways, my father used to say, and he only went once.",
  },
  hard: {
    name: "stony",
    says: "Her feet hurt: scratches and songs help more than usual.",
    rumour: "Stony. Sing to her on that bit. She minds the stones, though she'd never say it.",
  },
  soft: {
    name: "soft ground",
    says: "She likes it: a little more comfort each day.",
    rumour: "Lovely soft ground. My aunt walked it barefoot, and she's particular.",
  },
  wet: {
    name: "rainy",
    says: "Rain on many days. The beds water themselves.",
    rumour: "Take a hat. Take two and wear them on top of each other.",
  },
  dry: {
    name: "dry",
    says: "Little water: think of the barrel, and of her.",
    rumour: "Not a drop on that road. Fill the barrel before you turn off.",
  },
  finds: {
    name: "littered with things",
    says: "More finds on the shell in the morning.",
    rumour: "Something always blows across there. I lost a tent. Keep an eye out for a tent.",
  },
  fair: {
    name: "fair days",
    says: "The villages on it pay better.",
    rumour: "They've got a fair on down that way, and buttons in every pocket.",
  },
  quiet: {
    name: "quiet",
    says: "Nothing special about it. That can be very pleasant.",
    rumour: "Nothing ever happens on that road. We went on honeymoon there.",
  },
};
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];
