/** Ingress: the sorting desk in the lobby. One pigeonhole for every host that has a rule. */
import { DOMAIN, type Manifest, type Ref } from "@vektor/cluster";
import { textWidth, type V3 } from "@vektor/shell";
import { roomOf } from "../building/plan";
import { refOf } from "../cluster/view";
import { Label } from "./lettering";
import { LOOKS } from "./looks";
import { boxes, CUBE, engrave, sculpt } from "./shapes";
import { type Fitting, Group, type Piece, Pose } from "./stage";
import type { Section, World } from "./world";

export interface Hole {
  host: string;
  /** The host without the domain of the company. */
  label: string;
  services: string[];
  namespace: string;
  /** The first Ingress with a rule for the host. */
  ref: Ref;
}

export function holesOf(ingresses: readonly Manifest[]): Hole[] {
  const holes = new Map<string, Hole>();
  for (const ingress of ingresses.toSorted((a, b) => refOf(a).localeCompare(refOf(b)))) {
    for (const rule of ingress["spec"]?.rules ?? []) {
      const host: string | undefined = rule.host;
      if (!host) continue;
      let hole = holes.get(host);
      if (!hole) {
        const label = host.endsWith(`.${DOMAIN}`) ? host.slice(0, -DOMAIN.length - 1) : host;
        const namespace = ingress.metadata.namespace ?? "default";
        holes.set(host, (hole = { host, label, services: [], namespace, ref: refOf(ingress) }));
      }
      for (const path of rule.http?.paths ?? []) {
        const service: string | undefined = path.backend?.service?.name;
        if (service && !hole.services.includes(service)) hole.services.push(service);
      }
    }
  }
  return [...holes.values()].toSorted((a, b) => a.host.localeCompare(b.host));
}

const COLUMNS = 6;
const HOLES = 2 * COLUMNS;
/** The last hole. */
const NO_RULE = HOLES - 1;
/** The last regular hole, where those go that do not fit. */
const MORE = NO_RULE - 1;

export function slotsOf(holes: readonly Hole[]): { shown: Hole[]; hidden: Hole[]; more: number } {
  const keep = holes.length > NO_RULE ? MORE : holes.length;
  const hidden = holes.slice(keep);
  return { shown: holes.slice(0, keep), hidden, more: hidden.length };
}

const good = (status: number): boolean => status > 0 && status < 400;
const word = (status: number): string => (status === 0 ? "TIMEOUT" : String(status));

const POSE = new Pose(0, 0, 11.5);
const WIDTH = 0.5;
const columnX = (i: number): number => ((i % COLUMNS) - (COLUMNS - 1) / 2) * WIDTH;
/** What a parcel stands on: the middle shelf, or the top of the desk. */
const floorOf = (i: number): number => (i < COLUMNS ? 1.525 : 1.1);
/** Where parcels rest, and the front of the enamel plates, as seen from the desk. */
const REST = -0.06;
const PLATE_Z = -0.094;
/** Flat letters stand this far behind where they are seen. */
const INK = PLATE_Z - 0.01;
const HALF = COLUMNS * WIDTH * 0.5;

const QUIET = { castsShadow: false } as const;

const BODY = boxes([[0, 0.565, 0], [2.42, 0.485, 0.44], 0.02]);
const PLINTH = boxes([[0, 0.04, 0], [2.45, 0.04, 0.46], 0.008]);
const TOP = boxes([[0, 1.075, 0], [2.5, 0.025, 0.5], 0.01]);
const PANELS = boxes(
  ...[-1.8, -0.6, 0.6, 1.8].map((x) => [[x, 0.53, 0.445], [0.52, 0.34, 0.012], 0.01] as const),
);
const TRIM = boxes([[0, 0.96, 0.445], [2.4, 0.012, 0.01], 0.004]);
const SHELVES = boxes(
  [[0, 1.525, -0.435], [HALF + 0.012, 0.425, 0.012], 0.004],
  [[0, 1.51, -0.245], [HALF, 0.015, 0.205], 0.005],
  [[0, 1.938, -0.265], [HALF + 0.02, 0.012, 0.18], 0.005],
  ...Array.from(
    { length: COLUMNS + 1 },
    (_, i) => [[i * WIDTH - HALF, 1.513, -0.265], [0.013, 0.413, 0.17], 0.005] as const,
  ),
);
/** Brass on the front edges. */
const FRAMES = boxes(
  ...Array.from(
    { length: COLUMNS + 1 },
    (_, i) =>
      [
        [i * WIDTH - HALF, 1.525, -0.092],
        [0.009, 0.425, 0.004],
      ] as const,
  ),
  [
    [0, 1.51, -0.037],
    [HALF, 0.008, 0.004],
  ],
  [
    [0, 1.938, -0.082],
    [HALF + 0.02, 0.008, 0.004],
  ],
);
const PLATE = boxes([
  [0, 0, PLATE_Z - 0.006],
  [0.228, 0.065, 0.006],
]);
/** Turned to the front when placed. */
const LAMP = sculpt((m) =>
  m.lathe(
    [
      [0, 0.015],
      [0.007, 0.013],
      [0.012, 0.007],
      [0.013, 0],
    ],
    8,
    [0, 0, 0],
    "y",
  ),
);
/** The belt: rubber rollers between two rails of steel. */
const ROLLERS = sculpt((m) => {
  for (let i = 0; i < 28; i++) {
    const x = -2.3 + i * 0.135;
    m.pipe(
      [
        [x, 1.118, 0.15],
        [x, 1.118, 0.39],
      ],
      0.022,
      6,
    );
  }
});
const RAILS = boxes(
  [[-0.45, 1.12, 0.14], [1.9, 0.02, 0.01], 0.004],
  [[-0.45, 1.12, 0.4], [1.9, 0.02, 0.01], 0.004],
);
/** The desk lamp at the right end. */
const STEM = sculpt((m) => {
  m.lathe(
    [
      [1.1, 0.08],
      [1.12, 0.07],
      [1.13, 0],
    ],
    12,
    [2.25, 0, -0.25],
    "y",
  );
  m.pipe(
    [
      [2.25, 1.12, -0.25],
      [2.25, 1.42, -0.25],
      [2.2, 1.49, -0.2],
      [2.12, 1.49, -0.13],
    ],
    0.009,
    8,
  );
});
const SHADE = sculpt((m) =>
  m.lathe(
    [
      [1.41, 0.1],
      [1.46, 0.085],
      [1.5, 0.045],
      [1.51, 0],
    ],
    14,
    [2.09, 0, -0.11],
    "y",
  ),
);
const BULB = sculpt((m) =>
  m.lathe(
    [
      [1.4, 0],
      [1.415, 0.035],
      [1.43, 0],
    ],
    8,
    [2.09, 0, -0.11],
    "y",
  ),
);
/** The stamp: rubber below, oak above. */
const STAMP_PAD = boxes([[1.75, 1.112, -0.2], [0.08, 0.012, 0.04], 0.004]);
const STAMP = sculpt((m) => {
  m.box([1.75, 1.149, -0.2], [0.075, 0.025, 0.035], 0.008);
  m.lathe(
    [
      [1.17, 0.022],
      [1.22, 0.015],
      [1.245, 0.032],
      [1.27, 0.028],
      [1.28, 0],
    ],
    10,
    [1.75, 0, -0.2],
    "y",
  );
});
const BELL = sculpt((m) => {
  m.lathe(
    [
      [1.115, 0.075],
      [1.135, 0.068],
      [1.165, 0.045],
      [1.18, 0.018],
      [1.182, 0],
    ],
    14,
    [2.05, 0, 0.18],
    "y",
  );
  m.lathe(
    [
      [1.18, 0.012],
      [1.205, 0.012],
      [1.21, 0],
    ],
    8,
    [2.05, 0, 0.18],
    "y",
  );
});
const BELL_FOOT = boxes([[2.05, 1.108, 0.18], [0.085, 0.008, 0.085], 0.004]);

/** The board over the wall: x -1.6 to 0.6, y 2 to 2.35. */
const BOARD_Z = -0.3;
const BOARD = boxes([[-0.5, 2.175, BOARD_Z], [1.085, 0.16, 0.02], 0.006]);
const BOARD_FRAME = boxes(
  [[-0.5, 2.338, BOARD_Z], [1.1, 0.012, 0.028], 0.005],
  [[-0.5, 2.012, BOARD_Z], [1.1, 0.012, 0.028], 0.005],
  [[-1.588, 2.175, BOARD_Z], [0.012, 0.151, 0.028], 0.005],
  [[0.588, 2.175, BOARD_Z], [0.012, 0.151, 0.028], 0.005],
);
const POSTS = sculpt((m) => {
  for (const x of [-1.35, 0.35])
    m.pipe(
      [
        [x, 1.94, BOARD_Z],
        [x, 2.01, BOARD_Z],
      ],
      0.018,
      8,
    );
});
const LINES = [2.235, 2.14, 2.045] as const;

const FURNITURE: readonly Fitting[] = [
  [BODY, LOOKS.graphite],
  [PLINTH, LOOKS.black, QUIET],
  [TOP, LOOKS.steel],
  [PANELS, LOOKS.graphiteLight, QUIET],
  [TRIM, LOOKS.brass, QUIET],
  [SHELVES, LOOKS.oak],
  [FRAMES, LOOKS.brass, QUIET],
  [ROLLERS, LOOKS.rubber, QUIET],
  [RAILS, LOOKS.steel, QUIET],
  [STEM, LOOKS.brass, QUIET],
  [SHADE, LOOKS.green],
  [BULB, LOOKS.white, QUIET],
  [STAMP_PAD, LOOKS.rubber, QUIET],
  [STAMP, LOOKS.oak, QUIET],
  [BELL, LOOKS.brass, QUIET],
  [BELL_FOOT, LOOKS.black, QUIET],
  [BOARD, LOOKS.black],
  [BOARD_FRAME, LOOKS.brass, QUIET],
  [POSTS, LOOKS.brass, QUIET],
];

/** What is written on a hole, and its lamp. */
interface Front {
  host: Label;
  services: Label;
  status: Label;
  good: Piece;
  bad: Piece;
  off: Piece;
}

export interface Desk extends Section {
  /** World position where a parcel for this host rests, in front of its pigeonhole (NO RULE hole for unknown hosts). */
  hole(host: string): V3;
  /** An answer has come back to the desk: lamp, status, board. */
  answer(host: string, status: number): void;
}

export function createDesk(world: World): Desk {
  const { stage, view, things } = world;
  const room = roomOf("lobby");
  const group = new Group(stage, room);
  for (const fitting of FURNITURE) group.put(fitting, POSE, 0, 0, 0);
  engrave(group, LOOKS.red, POSE, "404", 0.032, [1.75, 1.149, -0.164]);

  const fronts: Front[] = Array.from({ length: HOLES }, (_, i) => {
    const x = columnX(i);
    const y = floorOf(i);
    group.put([PLATE, LOOKS.cream, QUIET], POSE, x, y + 0.31, 0);
    const label = (
      dy: number,
      size: number,
      look: (typeof LOOKS)["ink" | "red"] = LOOKS.ink,
    ): Label =>
      new Label(stage, room, look, POSE, [x, y + dy, INK], size, { width: 0.43, middle: true });
    const lamp = (look: (typeof LOOKS)["good" | "bad" | "off"]): Piece =>
      group.add([LAMP, look, QUIET]);
    return {
      host: label(0.33, 0.036, i === NO_RULE ? LOOKS.red : LOOKS.ink),
      services: label(0.299, 0.018),
      status: new Label(stage, room, LOOKS.ink, POSE, [x - 0.04, y + 0.257, INK], 0.026),
      good: lamp(LOOKS.good),
      bad: lamp(LOOKS.bad),
      off: lamp(LOOKS.off),
    };
  });
  fronts[NO_RULE]!.host.write("no rule");

  /** The font has no plus: two bars, before the number of those that do not fit. */
  const plus = [group.add([CUBE, LOOKS.ink, QUIET]), group.add([CUBE, LOOKS.ink, QUIET])] as const;

  const board = LINES.map((y) => {
    const at = [-0.5, y, BOARD_Z + 0.01] as const;
    const options = { width: 2.05, middle: true };
    return {
      fine: new Label(stage, room, LOOKS.white, POSE, at, 0.06, options),
      failed: new Label(stage, room, LOOKS.bad, POSE, at, 0.06, options),
    };
  });

  let slots = slotsOf([]);
  /** The last status by host, the latest at the end. */
  const answers = new Map<string, number>();
  const recent: { host: string; status: number }[] = [];

  const indexOf = (host: string): number => {
    const { shown, hidden } = slots;
    const is = (h: Hole): boolean => h.host === host;
    const under = (h: Hole): boolean => h.host.startsWith("*.") && host.endsWith(h.host.slice(1));
    for (const fits of [is, under]) {
      const at = shown.findIndex(fits);
      if (at >= 0) return at;
      if (hidden.some(fits)) return MORE;
    }
    return NO_RULE;
  };

  const lastAt = (index: number): number | undefined => {
    let last: number | undefined;
    for (const [host, status] of answers) if (indexOf(host) === index) last = status;
    return last;
  };

  const light = (i: number): void => {
    const front = fronts[i]!;
    const used = i < slots.shown.length || i === NO_RULE || (i === MORE && slots.more > 0);
    const status = used ? lastAt(i) : undefined;
    const x = columnX(i) - 0.075;
    const y = floorOf(i) + 0.27;
    const lit = status === undefined ? front.off : good(status) ? front.good : front.bad;
    for (const piece of [front.good, front.bad, front.off])
      if (used && piece === lit) piece.set(POSE, x, y, PLATE_Z, 1, 1, 1, 0, Math.PI / 2);
      else piece.hide();
    front.status.write(status === undefined ? "" : word(status));
  };

  const layout = (): void => {
    slots = slotsOf(holesOf(view.list("ingress")));
    const { shown, more } = slots;
    for (let i = 0; i < NO_RULE; i++) {
      const hole = shown[i];
      const front = fronts[i]!;
      const rest = i === MORE && more > 0;
      front.host.write(rest ? String(more) : (hole?.label ?? ""));
      front.services.write(hole?.services.join(" ") ?? "");
      const key = `desk ${i}`;
      if (!hole && !rest) {
        things.delete(key);
        continue;
      }
      const x = columnX(i);
      const y = floorOf(i);
      things.set(key, {
        pose: POSE,
        min: [x - 0.24, y, -0.43],
        max: [x + 0.24, y + 0.4, -0.08],
        describe() {
          if (!hole) return null;
          const status = answers.get(hole.host);
          return {
            title: hole.host,
            kind: "Ingress",
            namespace: hole.namespace,
            ref: hole.ref,
            state: status === undefined ? "no answer yet" : `last answer ${word(status)}`,
            skill: "ingress",
            bad: status !== undefined && !good(status),
          };
        },
      });
    }
    if (more > 0) {
      const x = columnX(MORE) - textWidth(String(more), 0.036) / 2 - 0.022;
      const y = floorOf(MORE) + 0.348;
      plus[0].set(POSE, x, y, PLATE_Z, 0.026, 0.006, 0.002);
      plus[1].set(POSE, x, y, PLATE_Z, 0.006, 0.026, 0.002);
    } else for (const bar of plus) bar.hide();
    for (let i = 0; i < HOLES; i++) light(i);
  };

  things.set(`desk ${NO_RULE}`, {
    pose: POSE,
    min: [columnX(NO_RULE) - 0.24, floorOf(NO_RULE), -0.43],
    max: [columnX(NO_RULE) + 0.24, floorOf(NO_RULE) + 0.4, -0.08],
    describe: () => null,
  });
  layout();

  return {
    change: layout,
    hole(host) {
      const i = indexOf(host);
      return POSE.point(columnX(i), floorOf(i), REST);
    },
    answer(host, status) {
      answers.delete(host);
      answers.set(host, status);
      light(indexOf(host));
      recent.unshift({ host, status });
      recent.length = Math.min(recent.length, board.length);
      for (let i = 0; i < board.length; i++) {
        const entry = recent[i];
        const line = entry ? `${entry.host}  ${word(entry.status)}` : "";
        board[i]!.fine.write(entry && good(entry.status) ? line : "");
        board[i]!.failed.write(entry && !good(entry.status) ? line : "");
      }
    },
  };
}
