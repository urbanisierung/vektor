import type { Tale } from "./tale";

export const lastLump: Tale = {
  title: "Last Lump",
  place: "Skerrow",
  about: "An island lives on one old coal plant. The last ship comes in the third spring.",
  voices: {
    ruth: { name: "Ruth Anders", role: "captain of the Persistence" },
    magnus: { name: "Magnus Toll", role: "stoker" },
    ines: { name: "Ines Calder", role: "measures the wind" },
  },
  opening: [
    [
      "ruth",
      "I bring you coal every May. I have come to say that I will do so twice more. Then the ship is scrap, and so is the mine.",
    ],
    [
      "magnus",
      "There are four boilers. Berta, Old Ida, the Colonel and Susan. They are used to eating daily.",
    ],
    [
      "ines",
      "I have measured the wind here since I was twelve. I have been waiting for this conversation for some time.",
    ],
  ],
  places: ["The coal plant", "The harbour"],
  steps: [],
  goals: [
    {
      title: "{want} percent of the power from wind and sun",
      why: "On the last day. By then there is nothing left to burn, unless you buy something.",
    },
    {
      title: "At most {want} in the dark at once",
      why: "On the worst day without coal. Wind and sun rest now and then. Batteries do not make power, but they remember it.",
    },
    { title: "{want} people", why: "Whoever has light also wants a neighbour." },
  ],
  events: [
    [
      [
        "ruth",
        "Unloaded. 4,000 tons. Use the time, Skerrow. It is the only cargo I can't bring more of.",
      ],
    ],
    [
      [
        "ruth",
        "Second load. You have put up a few things that turn. I saw them from ten miles out. I took off my cap.",
      ],
    ],
    [
      [
        "ines",
        "The wind has stopped. A week, perhaps more. In my notebooks that is 'calm, second autumn, bring a book'.",
      ],
      ["magnus", "Susan is at full steam. She asks whether the propellers would like a hand."],
    ],
    [],
    [
      [
        "",
        "The Persistence sounds her horn three times and turns in the bay. Everybody stands on the pier until she is a line.",
      ],
      [
        "ruth",
        "That was the last one. There is a letter in the coal. Read it when you get to the bottom.",
      ],
    ],
    [
      [
        "ruth",
        "It's me, by radio. I know somebody with an oil tanker. I don't like them, and it is not cheap. But I said I'd ask.",
      ],
    ],
    [
      [
        "magnus",
        "I'm 58. I can shovel, and I can listen to a machine and say what hurts. What does a battery say?",
      ],
    ],
    [
      [
        "",
        "The coal is gone. Magnus carries the last lump out in both hands and puts it under a glass bell. Then everybody looks at the lamps.",
      ],
      [
        "magnus",
        "The letter said: 'Well done so far.' She must have written it before she knew. That's trust.",
      ],
    ],
    [
      ["", "The lamps burn. Nobody says anything for a while, and then everybody does."],
      [
        "ines",
        "That is 12 knots from the south-west. I could tell with my eyes closed. I had my eyes closed.",
      ],
    ],
    [
      [
        "",
        "The lamps go out, first at the harbour, then up the hill. Somebody laughs. Somebody else looks for candles.",
      ],
      [
        "ines",
        "It is only a question of how much and how long. Those are the good questions. Let's go.",
      ],
    ],
    [
      [
        "ines",
        "Calm again. No wind, low cloud. This is the examination, and we have no Susan to copy from.",
      ],
    ],
    [],
    [],
  ],
  questions: [
    {
      asks: ["ruth", "Do you want the oil?"],
      answers: [
        {
          choice: "Yes, for emergencies",
          meaning: "Costs 8,000. Gas plants may be built. What they make is not clean.",
          after: ["ines", "I'll write it down under 'other winds'."],
        },
        {
          choice: "No. We do it ourselves.",
          meaning: "Costs nothing. People on the mainland hear of it, and some want to join.",
          after: ["ruth", "I hoped you would say that. I had already told them no."],
        },
      ],
    },
    {
      asks: ["magnus", "What becomes of me?"],
      answers: [
        {
          choice: "You learn batteries",
          meaning:
            "Costs 4,000. He hears what others don't: all power stations give 12 percent more.",
          after: [
            "magnus",
            "They hum in B flat when they are full. Nobody had noticed. Really, nobody.",
          ],
        },
        {
          choice: "A pension and a bench by the sea",
          meaning: "Costs 60 a month.",
          after: [
            "magnus",
            "It is a good bench. I have looked at it from below. One screw is loose.",
          ],
        },
      ],
    },
  ],
  endings: [
    {
      title: "By candle",
      lines: [
        ["", "It is a beautiful evening on Skerrow, by candle. Like yesterday. Like tomorrow."],
        ["ines", "The wind is still there. We only have to ask it for more."],
      ],
    },
    {
      title: "Mostly bright",
      lines: [
        [
          "ines",
          "It flickers sometimes. Then we all stand still for a second, like a family that has heard a noise.",
        ],
        ["magnus", "The Colonel is a flower bed now. It suits him."],
      ],
    },
    {
      title: "Lights on the water",
      lines: [
        [
          "ruth",
          "I came by as a passenger. At night you see the island from twenty miles. I have never been so glad to be of no use.",
        ],
        ["ines", "I have started a new notebook. The first page says: enough."],
      ],
    },
    {
      title: "Berta, Ida, the Colonel and Susan",
      lines: [
        [
          "",
          "In the battery hall each block has a brass plate with a name. Four are old ones. For the others the school had to help.",
        ],
        ["magnus", "Susan never sleeps. She doesn't have to. I tell her good night anyway."],
      ],
    },
    {
      title: "Nothing in the meter",
      lines: [
        [
          "ruth",
          "They have asked me to take the bank's letter back to the mainland. It is the lightest cargo I ever had.",
        ],
        ["magnus", "I offered them the last lump. They said it was worth more to us."],
      ],
    },
    {
      title: "Early to bed",
      lines: [
        [
          "",
          "The island goes to bed at sunset and gets up with the gulls. More and more people take the ferry to where the switches work.",
        ],
        ["ines", "From up here, you can see all the stars. I'd have liked them less, and later."],
      ],
    },
  ],
};
