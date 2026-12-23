/** Office people, a grandma, the CEO, a robot, Kevin's ghost and the skeleton who is still waiting. */
import { face, hand } from "./face";
import { ellipse, HUE, INK, PAPER_WHITE, type Pen, type Pt, rrect, smooth } from "./ink";
import { type Figure, type Look, mugShape } from "./mascot";

interface Person {
  top: string;
  hair: string;
  style: "short" | "long" | "bun" | "curly" | "bald" | "spiky";
  skin: string;
  trousers: string;
  tie?: boolean;
  hoodie?: boolean;
  glasses?: boolean;
}

type Arm = readonly [Pt, Pt, number?];
/** Elbow and hand of the left and the right arm, shoulders at (36, 49) and (64, 49). */
const ARMS: Record<string, readonly [Arm, Arm]> = {
  stand: [
    [
      [30, 60],
      [30, 71],
    ],
    [
      [70, 60],
      [70, 71],
    ],
  ],
  walk: [
    [
      [27, 58],
      [21, 67],
    ],
    [
      [73, 59],
      [78, 66],
    ],
  ],
  run: [
    [
      [22, 50],
      [20, 39],
    ],
    [
      [74, 62],
      [84, 55],
    ],
  ],
  point: [
    [
      [30, 60],
      [34, 69],
    ],
    [[77, 49], [88, 42], -0.05],
  ],
  facepalm: [
    [
      [30, 60],
      [30, 71],
    ],
    [
      [75, 46],
      [57, 29],
    ],
  ],
  cheer: [
    [
      [23, 40],
      [22, 21],
    ],
    [
      [77, 40],
      [78, 21],
    ],
  ],
  carry: [
    [
      [25, 62],
      [33, 66],
    ],
    [
      [75, 62],
      [67, 66],
    ],
  ],
  sign: [
    [
      [26, 60],
      [37, 62],
    ],
    [
      [76, 52],
      [79, 36],
    ],
  ],
  hold: [
    [
      [30, 60],
      [30, 71],
    ],
    [
      [75, 62],
      [74, 52],
    ],
  ],
  shrug: [
    [
      [24, 60],
      [18, 48],
    ],
    [
      [76, 60],
      [82, 48],
    ],
  ],
  salute: [
    [
      [30, 60],
      [30, 71],
    ],
    [
      [82, 40],
      [63, 22],
    ],
  ],
  sit: [
    [
      [28, 60],
      [38, 66],
    ],
    [
      [72, 60],
      [62, 66],
    ],
  ],
};

function hairdo(pen: Pen, p: Person, behind: boolean): void {
  const { style, hair } = p;
  if (behind) {
    if (style === "long")
      pen.form(
        smooth([
          [35, 26],
          [33, 14],
          [50, 6],
          [67, 14],
          [66, 28],
          [69, 46],
          [50, 40],
          [31, 46],
        ]),
        hair,
      );
    if (style === "bun") pen.form(ellipse(50, 8, 8.5), hair);
    return;
  }
  if (style === "bald")
    for (const d of [-1, 1])
      pen.form(
        smooth([
          [50 + 16 * d, 22],
          [50 + 13 * d, 18],
          [50 + 17 * d, 28],
        ]),
        hair,
      );
  else if (style === "curly")
    for (const [x, y, r] of [
      [35, 21, 7],
      [39, 13, 8],
      [50, 10, 8.5],
      [61, 13, 8],
      [65, 21, 7],
    ] as const)
      pen.form(ellipse(x, y, r), hair, { w: pen.w * 0.8 });
  else if (style === "spiky")
    pen.form(
      [
        [34, 24],
        [31, 13],
        [39, 14],
        [40, 5],
        [49, 10],
        [56, 3],
        [59, 11],
        [70, 10],
        [66, 24],
        [58, 17],
        [44, 18],
      ],
      hair,
    );
  else
    pen.form(
      smooth([
        [34, 27],
        [34, 14],
        [48, 7],
        [63, 11],
        [67, 25],
        [62, 19],
        [52, 17],
        [42, 20],
        [37, 19],
      ]),
      hair,
    );
}

function body(pen: Pen, p: Person, { mood, pose }: Look): void {
  const walking = pose === "walk" || pose === "run";
  const sitting = pose === "sit";
  const legs: Pt[][] = walking
    ? [
        [
          [45, 68],
          [37, 80],
          [25, 88],
        ],
        [
          [55, 68],
          [65, 80],
          [68, 93],
        ],
      ]
    : sitting
      ? [
          [
            [44, 68],
            [30, 72],
            [30, 93],
          ],
          [
            [56, 68],
            [70, 72],
            [70, 93],
          ],
        ]
      : [
          [
            [44, 68],
            [43, 93],
          ],
          [
            [56, 68],
            [57, 93],
          ],
        ];
  if (sitting) pen.form(rrect(27, 68, 46, 6, 2), HUE.brown);
  legs.forEach((leg, i) => {
    pen.limb(leg, 6.5, p.trousers);
    const [x, y] = leg.at(-1)!;
    const d = i === 0 && !walking ? -1 : 1;
    pen.form(
      smooth([
        [x - 3 * d, y - 3],
        [x + 5 * d, y - 2.5],
        [x + 9 * d, y + 2.5],
        [x - 4 * d, y + 3],
      ]),
      HUE.dark,
    );
  });
  hairdo(pen, p, true);
  pen.form(
    smooth([
      [41, 44],
      [50, 42],
      [59, 44],
      [66, 50],
      [63, 70],
      [50, 72],
      [37, 70],
      [34, 50],
    ]),
    p.top,
  );
  if (p.tie) {
    pen.form(
      [
        [43, 43],
        [50, 53],
        [57, 43],
      ],
      PAPER_WHITE,
      { flat: true, w: pen.w * 0.7 },
    );
    pen.form(
      [
        [48.3, 47],
        [51.7, 47],
        [54, 62],
        [50, 66],
        [46, 62],
      ],
      HUE.red,
      { w: pen.w * 0.7 },
    );
  }
  if (p.hoodie) {
    pen.line(
      smooth(
        [
          [39, 45],
          [44, 53],
          [50, 54],
          [56, 53],
          [61, 45],
        ],
        false,
      ),
    );
    for (const d of [-3.5, 3.5])
      pen.line(
        [
          [50 + d, 54],
          [50 + d * 1.2, 61],
        ],
        pen.w * 0.7,
      );
    pen.line(
      smooth(
        [
          [42, 70],
          [44, 62],
          [56, 62],
          [58, 70],
        ],
        false,
      ),
      pen.w * 0.7,
    );
  }
  // Head, ears, nose.
  for (const x of [34, 66]) pen.form(ellipse(x, 29, 3.4, 4.2), p.skin, { w: pen.w * 0.8 });
  pen.form(ellipse(50, 27, 16.5, 17.5), p.skin);
  hairdo(pen, p, false);
  face(pen, 50, 26, 11.5, mood, pose === "point" || walking ? 0.9 : 0);
  pen.line(
    smooth(
      [
        [50.5, 28],
        [53.5, 31.5],
        [50, 32.5],
      ],
      false,
    ),
    pen.w * 0.65,
  );
  if (p.glasses) {
    for (const x of [44.2, 55.8]) pen.line(ellipse(x, 26, 6), pen.w * 0.8, INK, true);
    pen.line(
      [
        [49.5, 25],
        [50.5, 25],
      ],
      pen.w,
    );
  }
}

function arms(pen: Pen, p: Person, pose: string): void {
  (ARMS[pose] ?? ARMS["stand"]!).forEach(([elbow, [x, y], point], i) => {
    pen.limb([[i ? 62 : 38, 49], elbow, [x, y]], 5.2, p.top);
    hand(pen, x, y, pose === "facepalm" && i ? 6 : 3.8, p.skin, point);
  });
}

function props(pen: Pen, pose: string, text: string | undefined): void {
  if (pose === "carry") {
    for (const [x, y, w] of [
      [31, 58, 38],
      [35, 43, 28],
    ] as const) {
      pen.form(rrect(x, y, w, 15, 1), HUE.tan);
      pen.form(rrect(x + w / 2 - 3, y, 6, 6, 0.5), HUE.cream, { flat: true, w: pen.w * 0.6 });
    }
    for (const x of [31, 69]) hand(pen, x, 68, 3.8, HUE.skin);
  }
  if (pose === "sign") {
    pen.limb(
      [
        [79, 40],
        [79, 16],
      ],
      2.4,
      HUE.brown,
    );
    pen.form(rrect(61, 2, 37, 20, 2), PAPER_WHITE);
    pen.text(text ?? "NO.", 79.5, 16, 10, { width: 32 });
    hand(pen, 79, 36, 3.8, HUE.skin);
  }
  if (pose === "hold") mugShape(pen, 74, 48, 9, HUE.teal);
}

function person(base: Partial<Person>): Figure {
  return (pen, look) => {
    const p: Person = {
      top: HUE.blue,
      hair: "#5a3825",
      style: "short",
      skin: HUE.skin,
      trousers: HUE.navy,
      ...base,
      ...(look.color && { top: look.color }),
    };
    body(pen, p, look);
    arms(pen, p, look.pose);
    props(pen, look.pose, undefined);
  };
}

export const dev = person({ hoodie: true, top: HUE.violet, style: "spiky", glasses: true });
export const manager = person({ tie: true, top: HUE.grey, style: "bald", hair: "#7c6a5a" });
export const colleague = person({ style: "long", hair: "#b8552e", top: HUE.teal });
export const coworker = person({
  style: "curly",
  hair: "#2b2024",
  skin: "#b9784f",
  top: HUE.orange,
});
export const grandma: Figure = (pen, look) => {
  person({ style: "bun", hair: "#d9d8e0", glasses: true, top: HUE.pink, trousers: HUE.violet })(
    pen,
    look,
  );
  pen.limb(
    [
      [24, 68],
      [20, 95],
    ],
    2.2,
    HUE.brown,
  );
  pen.limb(
    [
      [24, 68],
      [30, 66],
    ],
    2.2,
    HUE.brown,
  );
};

export const ceo: Figure = (pen, look) => {
  person({ tie: true, top: HUE.navy, hair: "#4a4a55" })(pen, { ...look, pose: "hold" });
};
export const ceoPlane: Figure = (pen, { mood }) => {
  pen.form(
    smooth([
      [58, 52],
      [82, 26],
      [92, 26],
      [80, 56],
    ]),
    HUE.steel,
  );
  pen.form(
    smooth([
      [2, 62],
      [14, 44],
      [50, 40],
      [84, 46],
      [98, 58],
      [84, 72],
      [40, 76],
      [8, 72],
    ]),
    HUE.white,
  );
  pen.form(
    smooth([
      [86, 50],
      [88, 30],
      [97, 30],
      [97, 56],
    ]),
    HUE.red,
  );
  pen.form(ellipse(34, 57, 15, 14), "#bfe3f2");
  pen.form(ellipse(34, 56, 9.5, 10), HUE.skin, { w: pen.w * 0.8 });
  pen.form(
    smooth([
      [24, 53],
      [27, 45],
      [41, 45],
      [44, 53],
      [34, 50],
    ]),
    "#4a4a55",
    { w: pen.w * 0.8 },
  );
  face(pen, 34, 55, 7, mood);
  for (const x of [58, 70]) pen.form(ellipse(x, 56, 4, 5), "#bfe3f2", { w: pen.w * 0.8 });
  pen.form(
    smooth([
      [48, 66],
      [64, 90],
      [78, 90],
      [70, 66],
    ]),
    HUE.steel,
  );
  pen.form(
    smooth([
      [6, 90],
      [10, 82],
      [22, 84],
      [30, 80],
      [38, 90],
      [24, 95],
    ]),
    PAPER_WHITE,
  );
};
