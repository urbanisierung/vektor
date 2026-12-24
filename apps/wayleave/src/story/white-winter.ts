import type { Tale } from "./tale";

export const whiteWinter: Tale = {
  title: "White Winter",
  place: "Kaldersund",
  about: "Five months of snow, one heating plant, a short summer to build in. Keep everybody warm.",
  voices: {
    signe: { name: "Signe Dahl", role: "drives the plough" },
    erik: { name: "Erik Vann", role: "harbour master" },
    mila: { name: "Mila Torv", role: "heating engineer" },
  },
  opening: [
    [
      "signe",
      "We have two seasons here: winter, and looking for the things that winter has moved.",
    ],
    [
      "erik",
      "Eleven berths, eleven cats. They know the tides. They are never wrong and never polite.",
    ],
    ["mila", "One heating plant, one spare valve, one of me. I would like more of each."],
  ],
  places: ["The heating plant", "The harbour"],
  steps: [],
  goals: [
    {
      title: "At most {want} people cold at once",
      why: "In the last winter, on its worst day. Heat runs under the roads: near homes need less of it, and two plants are more than one.",
    },
    {
      title: "{want} people",
      why: "People do move to the north. They want to be asked, and then to be warm.",
    },
  ],
  events: [
    [
      [
        "mila",
        "It is May. That sounds like plenty of time. The first snow is in November, and concrete does not dry in November.",
      ],
    ],
    [
      ["signe", "Snow! There it is. Everything drives slowly from now on. Except me."],
      [
        "",
        "She sings while she ploughs. In the east of the town they know the verses, in the west the chorus.",
      ],
    ],
    [
      [
        "signe",
        "It melts. I've found four bicycles, a bench and the post box. The letters are fine.",
      ],
    ],
    [],
    [
      [
        "erik",
        "A ship is frozen in, half a mile out. Cargo: oranges. The cats are sitting on the pier and pretend not to care.",
      ],
    ],
    [
      [
        "signe",
        "Summer. Twelve weeks. I could use a second plough. Or you could build streets that aren't so long. Just saying.",
      ],
    ],
    [
      [
        "",
        "On the longest night of the year the heating plant stands still. With blankets and soup the whole town moves into the school hall.",
      ],
      ["mila", "I know which valve it is. It's the one I said not to touch. I touched it."],
    ],
    [
      [
        "",
        "In the morning it is warm again everywhere. Nobody goes home. Somebody has found an accordion.",
      ],
      ["mila", "One plant is no plant. Put that on a wall somewhere. A thick one."],
    ],
    [
      [
        "erik",
        "Third winter. The barometer has gone behind the cupboard, and the cat of berth four won't come out either.",
      ],
    ],
    [
      [
        "mila",
        "She's running at half. Of course now. Of course in the last winter. Let us see what you have built.",
      ],
    ],
    [],
  ],
  questions: [
    {
      asks: ["erik", "Do we break the ice for the oranges?"],
      answers: [
        {
          choice: "Break it",
          meaning: "Costs 5,000. The harbour is known as one that opens; shops do better.",
          after: [
            "erik",
            "Six thousand crates. One for each berth, says the cat. I've signed for it.",
          ],
        },
        {
          choice: "Wait for spring",
          meaning: "Costs nothing.",
          after: ["erik", "The crew plays cards. They play for oranges. The cook owns them all."],
        },
      ],
    },
    {
      asks: ["signe", "More ploughs, or shorter ways?"],
      answers: [
        {
          choice: "Two more ploughs",
          meaning: "Costs 12,000 and a little upkeep. Winters block the roads only half as much.",
          after: ["signe", "Three of us now. We sing in parts. I'm the bass, it's a big engine."],
        },
        {
          choice: "Clear only the main streets",
          meaning:
            "Costs nothing. It helps a little; those who live far out grumble, and some leave.",
          after: [
            "signe",
            "They ski to the bus now. One of them waved with the pole. I think it was waving.",
          ],
        },
      ],
    },
  ],
  endings: [
    {
      title: "The cats move out",
      lines: [
        [
          "",
          "One morning eleven cats walk down the road to the south, in a row, without looking back.",
        ],
        ["erik", "They are never wrong."],
      ],
    },
    {
      title: "Two pullovers",
      lines: [
        ["mila", "Most were warm most of the time. In this trade, that's called a love letter."],
        ["signe", "I've knitted while I waited for the snow. Who needs a third one?"],
      ],
    },
    {
      title: "Lights at noon",
      lines: [
        [
          "",
          "At noon the sun looks over the ridge for ten minutes. The town stands on its balconies in shirtsleeves, on principle.",
        ],
        ["mila", "I slept through a whole night in January. I woke up because it was so quiet."],
      ],
    },
    {
      title: "It smells of oranges",
      lines: [
        [
          "erik",
          "Midwinter, and the harbour is open. Four ships, all with oranges. We may have overdone it.",
        ],
        [
          "",
          "In every window there is a lamp, on every sill a peel, and Signe comes round the corner with all three voices.",
        ],
      ],
    },
    {
      title: "Cold cash",
      lines: [
        ["mila", "The money froze before the pipes did."],
        ["erik", "I've lent them the cats. As security. They looked at the bank in a certain way."],
      ],
    },
    {
      title: "Snowed in",
      lines: [
        [
          "",
          "Most went south with the last ship. In the streets the snow lies as it fell: nobody has walked on it.",
        ],
        ["signe", "I still plough. One lane, to the harbour. In case somebody changes their mind."],
      ],
    },
  ],
};
