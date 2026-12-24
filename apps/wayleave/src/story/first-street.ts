import type { Tale } from "./tale";

export const firstStreet: Tale = {
  title: "First Street",
  place: "Larkmeadow",
  about: "Forty families, one coffee van, no street. Learn the game by founding a town.",
  voices: {
    odile: { name: "Odile Farrow", role: "speaks for the families" },
    benno: { name: "Benno Quill", role: "land surveyor" },
    rosa: { name: "Rosa Timm", role: "owns the coffee van" },
  },
  opening: [
    [
      "",
      "The highway ends in a meadow. So do forty families in five buses, one coffee van and a surveyor.",
    ],
    ["odile", "We were promised a town. The driver says this is the right address."],
    ["benno", "It is. I have put in the pegs. The rest is a detail, and the detail is you."],
  ],
  places: ["End of the highway"],
  steps: [
    {
      wish: [
        "benno",
        "Everything begins with a road. Start at the end of the highway, or nobody will ever find us.",
      ],
      help: "Take the street, press at the end of the highway and pull it into the meadow.",
    },
    {
      wish: [
        "benno",
        "Good. Now a few that turn off it. The small squares along them are plots: that is where houses go.",
      ],
      help: "Draw streets that branch off the first one, about 100 metres apart.",
    },
    {
      wish: [
        "odile",
        "Then show us where we may live. We build the houses ourselves, we only need to know where.",
      ],
      help: "Take the zone for houses and paint over the squares along a quiet street.",
    },
    {
      wish: ["odile", "My brother-in-law owns eleven lamps and nothing to plug them into."],
      help: "Place a wind turbine at a street. Power runs under the roads, so there are no lines to draw.",
    },
    {
      wish: [
        "rosa",
        "I make coffee from bottled water. I also make coffee from the brook, but we don't talk about that.",
      ],
      help: "Place a water tower at a street. Water runs under the roads, too.",
    },
    {
      wish: [
        "benno",
        "Now the hardest part of town planning: wait and look. You may turn up the speed.",
      ],
      help: "Let the game run until 40 people have moved in. Speeds are at the edge of the screen.",
    },
    {
      wish: [
        "odile",
        "The houses are lovely. Now everybody sits in them and wonders how to pay for them.",
      ],
      help: "Paint a zone for industry. Smoke and noise carry, so keep it away from the houses.",
    },
    {
      wish: [
        "rosa",
        "People ask me for bread, screws and a birthday card. I sell coffee. Give them shops.",
      ],
      help: "Paint a zone for shops where many people pass, for example along the first street.",
    },
    {
      wish: [
        "odile",
        "Forty jobs would be a start. Click a house and ask who lives there: people tell you what they miss.",
      ],
      help: "Let it run until there are 40 jobs. If nobody builds, look at what the wishes of the zones say.",
    },
    {
      wish: [
        "odile",
        "The children play on the building site. The builders have started to join in. We need a park.",
      ],
      help: "Place a small park near the houses. Land beside it is worth more.",
    },
    {
      wish: [
        "benno",
        "It grows. More streets, more plots, and an eye on the money: taxes pay for all of this.",
      ],
      help: "Reach 250 people. Taxes are in the budget: high ones fill the purse and empty the houses.",
    },
    {
      wish: [
        "odile",
        "Forty families, sixty-one children. They can all count to sixty-one now. They need a school.",
      ],
      help: "Place a primary school among the houses. It costs money every month, so check the budget first.",
    },
  ],
  goals: [
    { title: "{want} people", why: "Below that, the bus company will not put up a sign." },
    {
      title: "{want} or more left over each month",
      why: "A town that lives on its savings is a holiday. Hold it for a month.",
    },
  ],
  events: [
    [
      [
        "",
        "At nine in the evening the first lamp goes on, in a kitchen without walls. All forty families stand around it and applaud a light bulb.",
      ],
      ["odile", "The bulb took a bow. I may have imagined that. It has been a long week."],
    ],
    [
      ["benno", "There is a goat on the best plot in town. I showed her the plan. She ate it."],
      ["odile", "The children call her Mayor. She has kept every promise so far."],
    ],
    [
      [
        "rosa",
        "They want my corner for a proper square. I have stood here since there was no corner.",
      ],
    ],
    [
      [
        "",
        "One thousand people. The sign at the highway is changed by hand, and then again an hour later: twins.",
      ],
      ["benno", "One thousand and one. I'll fetch the ladder."],
    ],
  ],
  questions: [
    {
      asks: ["rosa", "May the van stay?"],
      answers: [
        {
          choice: "It stays. Build the square around it.",
          meaning: "Costs 500. Shops like to open near a place where people meet.",
          after: ["rosa", "First coffee is free. The second one pays for the first."],
        },
        {
          choice: "Sell the corner to a shop.",
          meaning: "Brings 800 now.",
          after: ["rosa", "I'll park at the highway, then. People leaving need coffee, too."],
        },
      ],
    },
  ],
  endings: [
    {
      title: "Five buses, one way",
      lines: [
        ["", "The buses come back. Nobody is angry; they fold the tents and leave the lamp on."],
        ["benno", "The pegs stay in. So does the Mayor. She was re-elected without a rival."],
      ],
    },
    {
      title: "A village",
      lines: [
        ["odile", "It is small, and everybody knows what everybody had for dinner. We like it."],
        ["rosa", "Soup. It was soup, all of them."],
      ],
    },
    {
      title: "A town with a balance",
      lines: [
        [
          "benno",
          "The books are straight, the streets nearly. I have pulled out the last peg and kept it.",
        ],
        ["odile", "The bus company has put up a sign. The bus stops at it. We have arrived."],
      ],
    },
    {
      title: "Second coffee",
      lines: [
        [
          "",
          "Rosa opens a café with a door, chairs and a bell. The van stands in front of it with a brass plate: First House of Larkmeadow.",
        ],
        ["odile", "We were promised a town. I'd like to report that it has been delivered."],
      ],
    },
    {
      title: "The goat takes over",
      lines: [
        [
          "benno",
          "The town is broke. The bank asked who is in charge, and forty families pointed at the goat.",
        ],
        ["rosa", "She has not spent a single coin. Think about that."],
      ],
    },
  ],
};
