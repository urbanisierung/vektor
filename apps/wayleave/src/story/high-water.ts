import type { Tale } from "./tale";

export const highWater: Tale = {
  title: "High Water",
  place: "Withy Bend",
  about: "Every spring the river comes a little higher. Five springs to teach a town to stand dry.",
  voices: {
    jon: { name: "Jon Keel", role: "ferryman" },
    samira: { name: "Dr. Samira Voss", role: "measures the snow" },
    adela: { name: "Adela Prynne", role: "has a piano, stays" },
  },
  opening: [
    [
      "jon",
      "See the marks on my door? The lowest is my grandfather's. The top one is from last year.",
    ],
    [
      "samira",
      "There is more snow in the hills every winter. All of it knows the way to your door.",
    ],
    [
      "adela",
      "I live in Lower Town, second house from the water. The river and I have an agreement.",
    ],
  ],
  places: ["Lower Town", "The hill"],
  steps: [],
  goals: [
    {
      title: "At most {want} people with wet feet",
      why: "All five springs together. A dike without a gap keeps dry what is behind it; high ground needs none. The view of the land shows heights.",
    },
    { title: "{want} people", why: "Moving a quarter is an art. Losing it is easy." },
  ],
  events: [
    [
      ["jon", "First spring. Up to the first step. I have cut the mark. 1.2 metres."],
      ["adela", "It came to the garden gate, saw me, and went home."],
    ],
    [],
    [["jon", "1.6 metres. That is above my grandfather. He would have been offended."]],
    [],
    [
      ["jon", "2.1. I had to stand on a chair to cut the mark, and the chair was afloat."],
      ["samira", "I would like to be wrong once. It would be good for all of us, and for me."],
    ],
    [],
    [["jon", "2.6 metres. The door is getting short."]],
    [],
    [
      ["samira", "This is the big one. 3.2 metres. Whatever is built is built."],
      ["", "The whole town stands on the hill with lanterns and listens to the water go by."],
    ],
    [],
    [
      [
        "samira",
        "I have measured the snow. Expect 1.2 metres in April. That is a warning, not a forecast. The forecast is worse.",
      ],
    ],
    [
      [
        "samira",
        "Second winter: 1.6 metres in April. The hills are very beautiful and I no longer trust them.",
      ],
    ],
    [
      [
        "samira",
        "Third winter: 2.1. My measuring pole was too short. I have ordered a longer one. I have ordered two.",
      ],
    ],
    [
      [
        "samira",
        "Fourth winter: 2.6 metres. Everything below that should be a park, a memory or a boat.",
      ],
    ],
    [
      [
        "samira",
        "Last measurement: 3.2 metres. After this the snow gets less. I have checked it four times and then once more.",
      ],
    ],
    [
      [
        "samira",
        "The county has money for one thing. Earth for a dike, or a wide meadow where the river may do what it likes.",
      ],
    ],
    [
      [
        "jon",
        "They would move up the hill, most of them. But nobody wants to be the first to give in to a river.",
      ],
      ["adela", "I am not giving in. I am asking who would carry the piano."],
    ],
    [
      [
        "",
        "Jon's ferry goes upstream with a piano on it. Adela plays all the way. On both banks people pack their boxes and hum.",
      ],
      [
        "jon",
        "Two hundred kilos of piano, sixty of Adela, and not one wrong note. I steered very straight.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["samira", "What shall the county pay for?"],
      answers: [
        {
          choice: "Earth. We build a dike.",
          meaning: "Brings 28,000 for shaping the land. Where you put it is up to you.",
          after: ["jon", "A wall against water. The water will come and read it with interest."],
        },
        {
          choice: "Room for the river",
          meaning: "Costs 12,000. Every flood from now on is half a metre lower.",
          after: ["samira", "The first swans are there already. They must have seen the plans."],
        },
      ],
    },
    {
      asks: ["adela", "If I go, the street goes with me. Who carries the piano?"],
      answers: [
        {
          choice: "The town does, on Jon's ferry",
          meaning:
            "Costs 3,000. Four in ten houses of Lower Town empty, and their families want to build higher up.",
          after: [
            "adela",
            "It must not stand near a stove. And not in a draught. And I want to see the river. From above.",
          ],
        },
        {
          choice: "She may stay where she is",
          meaning: "Costs nothing. Everybody else stays, too.",
          after: ["adela", "Sensible. I will put the piano on bricks."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "A taller door",
      lines: [
        [
          "jon",
          "I need a new door. A taller one. They don't make them that tall, so I have asked for two.",
        ],
        ["samira", "It is the first time that I would have given everything for a mistake."],
      ],
    },
    {
      title: "Damp, but there",
      lines: [
        [
          "",
          "They sweep the mud out, all together, down the street and back to the river, which it belongs to.",
        ],
        ["jon", "The mark is at my chin. The water was at theirs. We know each other better now."],
      ],
    },
    {
      title: "Dry socks",
      lines: [
        [
          "samira",
          "I walked through the whole town in ordinary shoes. I would like to put that into my report.",
        ],
        [
          "adela",
          "My cellar was dry. The river has kept its part of the agreement. With some encouragement.",
        ],
      ],
    },
    {
      title: "The news is ducks",
      lines: [
        [
          "",
          "Spring comes, 3.2 metres of it. The newspaper has one line about it, below the ducks: a duck has hatched nine.",
        ],
        [
          "jon",
          "I didn't cut a mark. The water never came to the door. I stood there with the knife like a fool. Best day in years.",
        ],
      ],
    },
    {
      title: "Under water, on paper",
      lines: [
        ["samira", "The town has run out of money before the river ran out of water."],
        [
          "jon",
          "The bank sent a man. I rowed him over. He said we were in deep. I said: two metres, here.",
        ],
      ],
    },
    {
      title: "The river's town",
      lines: [
        [
          "",
          "Most have moved away. The river goes through the streets, slowly, as if it were looking at houses.",
        ],
        ["adela", "I am still here. Somebody has to play when it comes."],
      ],
    },
  ],
};
