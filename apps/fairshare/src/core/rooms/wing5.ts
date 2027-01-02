/** The long account: twins, springs, a trolley, and the measure that was missing. */
import type { RoomData, Slip } from "../room";

export const WING5: readonly RoomData[] = [
  {
    id: "twins",
    name: "The Same for Both",
    wing: 5,
    size: [16, 11, 18],
    start: { x: 8, z: 15.5 },
    things: [
      {
        id: "left",
        kind: "parcel",
        s: 2,
        at: [4, 0.25, 6],
        tint: "orange",
        twin: "pair",
        bolted: true,
      },
      {
        id: "right",
        kind: "parcel",
        s: 2,
        at: [12, 0.25, 6],
        tint: "orange",
        twin: "pair",
        bolted: true,
      },
      { id: "blue", kind: "parcel", s: 5, at: [3, 0, 12], tint: "blue", bolted: true },
    ],
    plates: [
      { id: "west", at: [4, 0, 6], needs: 4, exact: true },
      { id: "east", at: [12, 0, 6], needs: 4, exact: true },
    ],
    exit: { side: "n", at: 8, needs: ["west", "east"] },
    par: 2,
    slips: [
      ["halm", "Twins. What one gets, the other gets. It costs double."],
      ["varga", "We were two at one counter, once. They only ever paid for one chair."],
    ],
    solve: ["flow blue left 2", "until exit", "exit"],
    shut: [["flow blue left 1", "wait 1", "exit"]],
  },
  {
    id: "both",
    name: "Both or Neither",
    wing: 5,
    size: [14, 11, 32],
    start: { x: 7, z: 29.5 },
    solids: [{ kind: "wall", at: [0, 0, 22], by: [14, 11, 1] }],
    pits: [[0, 4, 14, 13]],
    things: [
      { id: "hole", kind: "hole", s: 2, at: [7, 0, 22.5], tint: "orange", way: "n", twin: "pair" },
      {
        id: "ruler",
        kind: "ruler",
        s: 1,
        at: [7, 0, 17],
        tint: "orange",
        way: "n",
        twin: "pair",
        max: 6,
      },
      { id: "blue", kind: "parcel", s: 7, at: [3.7, 0, 26.5], tint: "blue", bolted: true },
    ],
    exit: { side: "n", at: 7 },
    par: 3,
    slips: [
      ["halm", "An opening and a ruler. I do not know who thought these were related."],
      ["varga", "What lets you in, and what carries you over. I did, Halm."],
    ],
    solve: ["flow blue hole 3", "go 7 25", "go 7 18", "go 7 9.8", "hop 7 2.6", "exit"],
    shut: [["flow blue hole 2", "go 7 25", "go 7 18", "go 7 11.5", "hop 7 2.6", "exit"]],
  },
  {
    id: "spring",
    name: "Letting Go",
    wing: 5,
    size: [14, 16, 18],
    start: { x: 7, z: 15.5 },
    solids: [{ kind: "wall", at: [0, 0, 0], by: [14, 8, 5] }],
    things: [
      { id: "spring", kind: "spring", s: 1, at: [7, 0, 7.5], tint: "red", bolted: true },
      { id: "blue", kind: "parcel", s: 4, at: [2.8, 0, 12], tint: "blue", bolted: true },
    ],
    exit: { side: "n", at: 7, y: 8 },
    par: 3,
    slips: [
      ["varga", "Everything you put in, it gives back at once. I had a colleague like that."],
      ["halm", "I am sitting right here."],
    ],
    solve: ["flow blue spring 3", "go 7 11", "jump", "go 7 7.5 0.6", "high 8", "go 7 3", "exit"],
    shut: [["flow blue spring 2", "go 7 11", "jump", "go 7 7.5 0.6", "high 8", "go 7 3", "exit"]],
  },
  {
    id: "thrown",
    name: "Easily Thrown",
    wing: 5,
    size: [14, 16, 18],
    start: { x: 7, z: 15.5 },
    self: true,
    solids: [{ kind: "wall", at: [0, 0, 0], by: [14, 8, 5] }],
    things: [
      {
        id: "spring",
        kind: "spring",
        s: 2,
        at: [7, 0, 7.5],
        tint: "red",
        bolted: true,
        min: 2,
        max: 2,
      },
      { id: "green", kind: "parcel", s: 1, at: [11.5, 0, 12], tint: "green", bolted: true },
    ],
    exit: { side: "n", at: 7, y: 8 },
    par: 2,
    slips: [
      ["varga", "The same push. What it does to one depends on how much of one there is."],
      ["halm", "I went through your file, Varga. You came to us as a six."],
    ],
    solve: ["flow me green 2", "go 7 10.6", "jump", "go 7 7.5 0.6", "high 6", "go 7 3", "exit"],
    shut: [
      ["go 7 11", "jump", "go 7 7.5 0.6", "wait 0.5", "go 7 3", "exit"],
      ["flow me green 1", "go 7 11", "jump", "go 7 7.5 0.6", "wait 0.5", "go 7 3", "exit"],
    ],
  },
  {
    id: "trolley",
    name: "The Eleven O'Clock Trolley",
    wing: 5,
    size: [16, 11, 28],
    start: { x: 8, z: 25.5 },
    pits: [[0, 7, 16, 12]],
    things: [
      { id: "red", kind: "parcel", s: 2, at: [12.5, 0, 22.5], tint: "red" },
      { id: "blue", kind: "parcel", s: 3, at: [3, 0, 3], tint: "blue", bolted: true },
    ],
    plates: [{ id: "scale", at: [12.5, 0, 3.5], needs: 4 }],
    trolleys: [{ id: "cart", from: [8, 17], to: [8, 9], y: 0, w: 4 }],
    exit: { side: "n", at: 7.5, needs: ["scale"] },
    par: 2,
    slips: [
      ["halm", "The trolley waits for nobody. It is the only thing here that has never been late."],
      ["varga", "There used to be tea on it."],
    ],
    solve: [
      "go 11 24",
      "pick red",
      "go 8 20.6",
      "deck cart 8 17",
      "go 8 17",
      "deck cart 8 9",
      "go 8 5.3",
      "put 12.5 0 3.5",
      "flow blue red 2",
      "until exit",
      "exit",
    ],
  },
  {
    id: "last",
    name: "Even",
    wing: 5,
    size: [18, 14, 26],
    start: { x: 9, z: 23.5 },
    self: true,
    solids: [
      { kind: "wall", at: [0, 0, 13], by: [18, 14, 1] },
      { kind: "wall", at: [0, 0, 0], by: [18, 4, 5] },
    ],
    things: [
      { id: "hole", kind: "hole", s: 3, at: [9, 0, 13.5], tint: "green", way: "n" },
      { id: "halm", kind: "parcel", s: 2, at: [5, 0.25, 9], tint: "blue" },
      {
        id: "step",
        kind: "parcel",
        s: 2,
        at: [9, 0, 6.2],
        tint: "white",
        bolted: true,
        min: 2,
        max: 2,
      },
      { id: "varga", kind: "parcel", s: 1, at: [13, 0.25, 9], tint: "green" },
    ],
    plates: [
      { id: "windowOne", at: [5, 0, 9], needs: 2 },
      { id: "windowTwo", at: [13, 0, 9], needs: 2 },
    ],
    exit: { side: "n", at: 9, y: 4, needs: ["windowOne", "windowTwo"] },
    par: 1,
    slips: [
      [
        "halm",
        "It was she. The missing measure. She gave it over the counter, a little every year, and wrote nothing down.",
      ],
      ["varga", "They needed it more than the sheet did."],
      [
        "halm",
        "I would have signed for it. You only had to ask. Adjuster: at least two for each window. The rest is up to you.",
      ],
    ],
    solve: [
      "go 9 17",
      "go 6.8 16",
      "flow me varga 1",
      "go 9 16",
      "go 9 10.5",
      "until exit",
      "go 9 9.4",
      "hop 9 6.2",
      "hop 9 3",
      "exit",
    ],
  },
];

/** The last word depends on how the measures lie in the end. Every way is a good one, and none is the only one. */
export function farewell(halm: number, varga: number, me: number): readonly Slip[] {
  if (me <= 2)
    return [
      [
        "varga",
        "You kept hardly anything for yourself. I know how that begins. Please do not do it for years.",
      ],
      [
        "halm",
        "I have put a form on your desk. It says: ask for it back. It is already signed, by both of us.",
      ],
    ];
  if (halm === varga)
    return [
      ["varga", `${halm} and ${varga}. You did it his way.`],
      ["halm", "Curious. I had just written on the slip that for once it need not be."],
    ];
  if (varga > halm)
    return [
      ["halm", "She has more than I have. I went through it three times. It is correct."],
      ["varga", "Come over to window 2, Halm. There is room for your chair now."],
    ];
  return [
    [
      "halm",
      "I have more than she has. That will not do. Varga, take this across. No, without a form.",
    ],
    ["varga", "Twenty years, and he reaches over the counter."],
  ];
}
