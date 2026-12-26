import type { Tale } from "./tale";

export const inTheRed: Tale = {
  title: "In the Red",
  place: "Nether Pell",
  about:
    "Six loans, empty towers, and a council that votes on every light bulb. Shrink well, or grow slowly.",
  voices: {
    agnes: { name: "Agnes Moth", role: "councillor, votes no" },
    ferdi: { name: "Ferdi Lusk", role: "treasurer" },
    walter: { name: "Walter Pim", role: "lives alone in Tower C" },
  },
  opening: [
    [
      "ferdi",
      "This is the treasury. It used to hold shoes. Size 43. They are gone, too, they were good shoes.",
    ],
    ["agnes", "I vote no. I don't know yet to what, but it saves time."],
    [
      "walter",
      "I live in Tower C. Sixty flats, one tenant. In the morning I say hello to all the doors. It takes until nine.",
    ],
  ],
  places: ["The towers"],
  steps: [],
  goals: [
    {
      title: "{want} of six loans paid",
      why: "10,000 each. Every loan takes 450 a month as long as it lives, so the early ones pay best. Ferdi asks when there are 14,000 in the box.",
    },
    {
      title: "{want} or more left over each month",
      why: "On the last day. A town is healthy when the shoebox gets heavier by itself.",
    },
    {
      title: "{want} people",
      why: "Fewer than there were. It need not be a sad number if the lights are on.",
    },
  ],
  events: [
    [
      [
        "agnes",
        "Anything above the small purse goes through the council. The council is five people. Four of them are afraid of me.",
      ],
      ["ferdi", "Every loan we pay back makes the purse a bit bigger. She respects paid things."],
    ],
    [
      [
        "",
        "The council debates for two hours about one light bulb for the town hall. At ten Walter goes home and brings one of his.",
      ],
      ["agnes", "I vote no. To the bulb. The gift I accept. Write that down separately."],
    ],
    [["ferdi", "I have counted it twice and shaken the box as well. We could pay back a loan."]],
    [
      [
        "walter",
        "They say the towers are too big for so few people. I can't deny it. I've heard my own echo cough.",
      ],
    ],
    [
      [
        "ferdi",
        "A gentleman wants to buy the waterworks. He has a very good umbrella, and he looks at the pipes the way others look at cake.",
      ],
    ],
    [
      [
        "ferdi",
        "One paid. I walked home along the main street and not behind the houses. Try it sometime.",
      ],
      ["agnes", "I noticed. I've voted 'hm'."],
    ],
    [
      [
        "walter",
        "A family has moved in on the fourth floor. I said hello to their door, and it said hello back. I had to sit down.",
      ],
    ],
    [
      [
        "",
        "The sixth loan is paid in the evening, the last coin is Walter's rent. Agnes says: yes. Then she hears what she has said, and lets it stand.",
      ],
      ["agnes", "It was a mistake. I make one every thirty years. Next item."],
    ],
    [
      [
        "ferdi",
        "Two years, six loans. Lower the costs before you raise the taxes: roads nobody drives on also want to be paid.",
      ],
    ],
  ],
  questions: [
    {
      asks: ["ferdi", "Shall we pay one back?"],
      answers: [
        {
          choice: "Pay it",
          meaning:
            "Costs 10,000. Saves 450 every month, and the council lets you spend more at once.",
          after: [
            "ferdi",
            "I've put the receipt under glass. It's the first decoration we could afford.",
          ],
        },
        {
          choice: "We need the money now",
          meaning: "Nothing changes. Ferdi will ask again.",
          after: ["agnes", "Then it had better become something."],
        },
      ],
    },
    {
      asks: ["agnes", "The towers. A third of the flats is empty, and we heat them all."],
      answers: [
        {
          choice: "Pull down the emptiest",
          meaning:
            "Costs 5,000. A third of the towers goes. All upkeep falls by 15 percent, for good.",
          after: [
            "walter",
            "They've left mine. I have a view now. I didn't know there was a lake.",
          ],
        },
        {
          choice: "Keep them. People will come.",
          meaning: "Costs nothing. Whoever looks for a cheap flat finds one.",
          after: ["walter", "I've written 'welcome' on fifty-nine mats."],
        },
      ],
    },
    {
      asks: ["ferdi", "He offers 24,000 for the waterworks. Then we would rent our own water."],
      answers: [
        {
          choice: "Sell",
          meaning: "Brings 24,000 now. Costs 650 every month, for good.",
          after: [
            "ferdi",
            "He shook my hand and then looked at his, as if some of us might have stuck to it.",
          ],
        },
        {
          choice: "The water is ours",
          meaning: "Nothing now. People like it here a little better.",
          after: ["agnes", "I voted no, and for once everybody was glad."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "Interest",
      lines: [
        [
          "ferdi",
          "We have paid for five years and owe about the same. I can't find the mistake. I think it is the system.",
        ],
        ["agnes", "Motion to continue. I vote... Oh, continue."],
      ],
    },
    {
      title: "Out of the cellar",
      lines: [
        ["ferdi", "I've put the shoebox on a shelf. It has a lid now."],
        [
          "walter",
          "There are nine of us in Tower C. We have a list for the stairs. I'm on it every week, by choice.",
        ],
      ],
    },
    {
      title: "A proper safe",
      lines: [
        ["ferdi", "We have bought a safe. Small. The council talked about it for only one hour."],
        ["agnes", "I proposed the colour. Red, as a reminder."],
      ],
    },
    {
      title: "Carried",
      lines: [
        [
          "",
          "Nether Pell owes nothing to anybody. The council votes on a party. It is so quiet that you can hear the light bulb.",
        ],
        ["agnes", "Yes. On purpose, this time. Don't get used to it."],
      ],
    },
    {
      title: "Lot 1: one shoebox",
      lines: [
        [
          "",
          "The auction takes a morning. The shoebox goes for four coins to a collector, who asks whether there is anything inside.",
        ],
        ["walter", "He got a good price. It was a very honest box."],
      ],
    },
  ],
};
