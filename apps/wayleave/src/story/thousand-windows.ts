import type { Tale } from "./tale";

export const thousandWindows: Tale = {
  title: "Thousand Windows",
  place: "Middlemark",
  about:
    "Two countries need one capital and agree on nothing. Build it on the line between them, from nothing.",
  voices: {
    corvina: { name: "Dame Corvina Ash", role: "envoy of the east" },
    lucien: { name: "Lucien Thorne", role: "envoy of the west" },
    zofia: { name: "Zofia Lindt", role: "draws the city" },
  },
  opening: [
    [
      "zofia",
      "A plain, a border, and a clean sheet of paper. I have dreamed of this. In the dream, there were no envoys.",
    ],
    ["corvina", "We are glad to be here. We were here first."],
    ["lucien", "By four minutes. We had the longer way, as we have had for centuries."],
  ],
  places: ["Where the line is"],
  steps: [],
  goals: [
    {
      title: "{want} people",
      why: "On the last day, ten years from now. Begin with a town, and leave room for the city.",
    },
    {
      title: "Both envoys content: {want}",
      why: "What counts is the one who likes it less. A town hall, a court and fair answers please both.",
    },
    {
      title: "{want} percent happy",
      why: "A capital that nobody likes to live in is an office with a flag.",
    },
  ],
  events: [
    [
      [
        "zofia",
        "Don't start with the square. Start with the bakery. The square comes by itself, where people stand about eating.",
      ],
      ["corvina", "It looks like rain."],
    ],
    [
      [
        "lucien",
        "It does look like rain. Now that we have agreed on something: where will the parliament stand?",
      ],
    ],
    [
      [
        "",
        "Three thousand people live in Middlemark now. The street signs are written in two languages, which differ in one letter.",
      ],
      ["corvina", "It is an important letter."],
    ],
    [
      [
        "",
        "The town hall has two main entrances. The envoys enter at the same time and meet in the cloakroom.",
      ],
      ["zofia", "I drew only one cloakroom. It is the best idea in the building."],
    ],
    [
      [
        "lucien",
        "A court for both our countries. We have the same law, by the way. Nobody ever compared.",
      ],
    ],
    [
      [
        "zofia",
        "Ten thousand. This is where one stops drawing houses and starts to draw the space between them.",
      ],
      ["corvina", "There is to be a banquet. There is a difficulty with the table."],
    ],
    [
      [
        "",
        "In the evening the lamps fail on the great square. In the dark a child counts lit windows, aloud. At one thousand both envoys applaud, at the same moment, and are embarrassed.",
      ],
      ["zofia", "I've rubbed out the monument that was to stand there. It has happened already."],
    ],
    [
      [
        "zofia",
        "They are coming, by the trainload. They've heard about the windows. I need paper, and you need water, power and schools.",
      ],
    ],
    [
      [
        "lucien",
        "Twenty-eight thousand. My government asks me to say something unfriendly. I've asked for time.",
      ],
      ["corvina", "Mine too. We might write it together."],
    ],
    [],
    [
      [
        "zofia",
        "Three years, and it's still a village with two flags. Don't be afraid of flats. A capital may have stairs.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["zofia", "Where shall the parliament stand?"],
      answers: [
        {
          choice: "In the east",
          meaning: "Dame Corvina's country pays 15,000. Lucien will remember it.",
          after: [
            "lucien",
            "I have made a note. It is a short note. I shall keep it for a long time.",
          ],
        },
        {
          choice: "In the west",
          meaning: "Lucien's country pays 15,000. Dame Corvina will remember it.",
          after: [
            "corvina",
            "How charming. One will have the sun in one's eyes, in the west. Every evening.",
          ],
        },
        {
          choice: "On the line, through the middle of the hall",
          meaning: "Costs 12,000. Both like it.",
          after: [
            "zofia",
            "The line goes through the speaker's desk. Whoever speaks has one foot in each country. It helps, I think.",
          ],
        },
      ],
    },
    {
      asks: ["corvina", "Whose holiday does the city keep?"],
      answers: [
        {
          choice: "The eastern one, in May",
          meaning: "Pleases Dame Corvina. Offices like it: it's a Monday.",
          after: ["lucien", "We shall work that day. Loudly."],
        },
        {
          choice: "The western one, in June",
          meaning: "Pleases Lucien. Shops like it: one gives presents.",
          after: ["corvina", "Presents. Well. If one has to."],
        },
        {
          choice: "Both, and the days between",
          meaning: "Costs 9,000. Pleases everybody.",
          after: ["zofia", "Four weeks. I've drawn a garden for it. With many benches."],
        },
      ],
    },
    {
      asks: [
        "zofia",
        "The banquet. A long table has two ends, and only one of them is near the kitchen.",
      ],
      answers: [
        {
          choice: "A round table",
          meaning: "Costs 5,000, because it doesn't go through the door. Both are content.",
          after: [
            "lucien",
            "We've been sitting opposite each other since. One sees more that way. She takes sugar.",
          ],
        },
        {
          choice: "They can eat in the kitchen",
          meaning: "Costs nothing. Neither is amused.",
          after: ["corvina", "The cook was the only person there with manners."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "Two halves",
      lines: [
        [
          "",
          "There are two capitals in the end, half a mile apart, each half finished. Between them is a very good meadow.",
        ],
        ["zofia", "I have started to draw the meadow. It's the only part that everybody uses."],
      ],
    },
    {
      title: "A capital, somewhat",
      lines: [
        [
          "lucien",
          "It is small for a capital. We say 'handy'. The word is the same in both languages.",
        ],
        ["corvina", "But for one letter."],
      ],
    },
    {
      title: "One city",
      lines: [
        [
          "",
          "The children in Middlemark draw the border as a tree-lined street, because that is what it is.",
        ],
        ["zofia", "I have put the rubber away. One has to know when."],
      ],
    },
    {
      title: "Next door",
      lines: [
        [
          "",
          "After ten years the envoys' term is over. Both stay. They have taken houses next to each other. The fence is lovely.",
        ],
        ["corvina", "It looks like rain."],
        ["lucien", "Then you had better come in."],
      ],
    },
    {
      title: "The bill",
      lines: [
        ["zofia", "The money is gone. Both countries say that it was the other's turn to pay."],
        ["lucien", "On that, at least, they agree. We should build on it. Not literally."],
      ],
    },
  ],
};
