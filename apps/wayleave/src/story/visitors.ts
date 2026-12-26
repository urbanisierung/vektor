import type { Tale } from "./tale";

export const visitors: Tale = {
  title: "The Visitors",
  place: "Port Linden",
  about:
    "The summer games come in four years, for two weeks. What stays after them stays for good.",
  voices: {
    victor: { name: "Victor Blanc", role: "of the games committee" },
    hanna: { name: "Hanna Reuss", role: "keeps the books" },
    kofi: { name: "Kofi Brandt", role: "hurdler" },
  },
  opening: [
    [
      "victor",
      "Port Linden! The most magnificent choice in the most magnificent vote of my life! We need a stadium.",
    ],
    ["hanna", "And after?"],
    ["victor", "After what?"],
  ],
  places: ["The old town"],
  steps: [],
  goals: [
    {
      title: "A stadium before the games",
      why: "It has to stand on the day the visitors come, four years from the start.",
    },
    {
      title: "{want} people",
      why: "Counted two years after the games. Visitors do not count, however loud they are.",
    },
    {
      title: "{want} or more left over each month",
      why: "Two years after the games. Big things cost money every month, also on days when nobody runs in them.",
    },
    {
      title: "{want} percent happy",
      why: "Two years after the games. Trams, parks and flats are still there when the flags are gone.",
    },
  ],
  events: [
    [
      ["victor", "Four years! It is nothing! It is an eternity! I have brought a brochure!"],
      ["hanna", "I have weighed the brochure. If it had numbers in it, it would be useful."],
    ],
    [
      [
        "kofi",
        "Hello. I train in the car park behind the supermarket. The hurdles are trolleys. On Saturdays I have to stop, it's full.",
      ],
    ],
    [
      [
        "victor",
        "A thought came to me in the bath! One stadium is good. Two stadiums are twice as good!",
      ],
    ],
    [
      [
        "victor",
        "One year left, and I look at a meadow where I expected a stadium! It is a superb meadow! It is not a stadium!",
      ],
      ["hanna", "It is the first thing he has said that I can sign."],
    ],
    [
      [
        "",
        "The last seat is screwed in. Kofi runs one lap alone, and the builders sit down on all the seats they can and cheer.",
      ],
      ["kofi", "Forty-one builders. It sounded like more."],
    ],
    [
      ["", "The games are open. The whole world has come, and it has forgotten its umbrella."],
      ["victor", "Unforgettable! I have forgotten what I wanted to say!"],
    ],
    [
      [
        "",
        "Closing night, and it pours. The visitors run for their trains. The town stays, picks up brooms and sweeps the stadium itself. Somebody starts to sing.",
      ],
      [
        "hanna",
        "I swept row F. Nobody ordered it, nobody paid for it. I don't know where to enter that.",
      ],
    ],
    [["hanna", "So. It is after. What do we do with fifty thousand seats?"]],
    [
      [
        "hanna",
        "One year after. The flags are curtains now. I am looking at what is left over each month. You should, too.",
      ],
    ],
  ],
  questions: [
    {
      asks: [
        "kofi",
        "Could there be a plain running track? For everybody. It needn't have a roof.",
      ],
      answers: [
        {
          choice: "There can",
          meaning: "Costs 3,000. Families like a town where children run.",
          after: ["kofi", "I hit the first real hurdle with my shin. It was wonderful."],
        },
        {
          choice: "After the games, perhaps",
          meaning: "Costs nothing.",
          after: ["kofi", "All right. The trolleys have learned a lot, too."],
        },
      ],
    },
    {
      asks: ["victor", "Will you do it? A second arena? The committee pays! For the building!"],
      answers: [
        {
          choice: "Yes, the bigger the better",
          meaning: "Brings 45,000 now. Costs 1,300 every month from now on.",
          after: ["hanna", "He said 'for the building'. I have underlined the full stop."],
        },
        {
          choice: "One is enough",
          meaning: "Costs nothing.",
          after: ["victor", "Modest! Boldly modest! The most modest games of all time!"],
        },
      ],
    },
    {
      asks: ["hanna", "And after?"],
      answers: [
        {
          choice: "Flats for athletes become flats for families",
          meaning: "Costs 20,000. Many people want to move in.",
          after: [
            "hanna",
            "The beds are two metres twenty long. The children sleep across them, three at a time.",
          ],
        },
        {
          choice: "Clubs and schools use it all",
          meaning: "Costs 4,000, and 250 a month. Families like it.",
          after: ["kofi", "Monday judo, Tuesday choir, Wednesday judo against choir."],
        },
        {
          choice: "Sell what can be sold",
          meaning: "Brings 35,000. It feels a bit empty afterwards.",
          after: [
            "victor",
            "They have bought my podium! A man wants to put tomatoes on it! Splendid tomatoes!",
          ],
        },
      ],
    },
  ],
  endings: [
    {
      title: "The most expensive pigeon house",
      lines: [
        [
          "",
          "Two hundred pigeons live in the stadium. They have the best view in the country and all the seats.",
        ],
        ["hanna", "I asked it four years ago. It was only two words."],
      ],
    },
    {
      title: "It was a nice fortnight",
      lines: [
        ["victor", "I have seen the most beautiful games of my life here! Again!"],
        [
          "hanna",
          "We will have paid for them soon. In the meantime, the trams are really quite good.",
        ],
      ],
    },
    {
      title: "And after: this",
      lines: [
        ["hanna", "The numbers are black. I have shown them to my mother."],
        [
          "kofi",
          "They have asked me to open the season. I'm to cut a ribbon. I'm going to jump over it.",
        ],
      ],
    },
    {
      title: "No more car park",
      lines: [
        [
          "",
          "On Saturday mornings sixty children stand on the track in a crooked line, and Kofi Brandt says: ready.",
        ],
        [
          "hanna",
          "In the car park, there are cars now. Nobody understands why I find that moving.",
        ],
      ],
    },
    {
      title: "Closed for ever",
      lines: [
        [
          "hanna",
          "The town is broke. I have added it up in three ways. The third was with my eyes shut.",
        ],
        ["victor", "The most dramatic bankruptcy I have ever attended!"],
      ],
    },
    {
      title: "The games are elsewhere",
      lines: [
        [
          "",
          "The visitors arrive, look for a stadium, and find a town that is just having dinner. Some stay for dinner.",
        ],
        ["victor", "I have no words! That has never happened to me! It is a record!"],
      ],
    },
  ],
};
