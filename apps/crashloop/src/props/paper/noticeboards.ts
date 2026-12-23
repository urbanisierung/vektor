/** Cork boards as an office fills them: memos, offers and notes on top of each other's edges. */
import { between } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { box, disc, fill, pen, pin, type } from "./kit";
import { toastMark } from "./stock";

const [W, H] = [1130, 830];

/** Where it is pinned (middle), its size, its tilt in degrees, and what is on it. */
interface Sheet {
  at: readonly [number, number, number, number, number?];
  title: string;
  body?: string;
  as?: "memo" | "note" | "postit" | "tabs" | "photo";
  paper?: string;
}

function cork(c: Ctx, random: Random) {
  fill(c, box(0, 0, W, H), "#a9773f");
  for (let i = 0; i < 4200; i++)
    disc(
      c,
      random() * W,
      random() * H,
      2 + random() * 4,
      ["#8a5a2a", "#c29256", "#77491f", "#b98a50"][i % 4]!,
    );
  for (let i = 0; i < 90; i++) disc(c, random() * W, random() * H, 1.6, "rgba(40,20,5,0.65)");
}

function pinned(c: Ctx, random: Random, s: Sheet) {
  const [x, y, w, h, turn = 0] = s.at;
  const as = s.as ?? "memo";
  c.save();
  c.translate(x, y);
  c.rotate((turn * Math.PI) / 180);
  c.translate(-w / 2, -h / 2);
  fill(c, box(6, 9, w, h), "rgba(30,15,0,0.3)");
  fill(c, box(0, 0, w, h), s.paper ?? (as === "postit" ? "#f4d968" : "#f3f1e8"));
  const centre = { align: "center" } as const;
  if (as === "memo" || as === "tabs") {
    const tabs = as === "tabs" ? h * 0.22 : 0;
    const below = type(c, s.title, box(14, 24, w - 28, h * 0.3), 46, { ...centre, bold: true });
    type(c, s.body ?? "", box(20, below + 8, w - 40, h - below - 22 - tabs), 30, centre);
    for (let i = 0; i < (as === "tabs" ? 8 : 0); i++) {
      const at = (i * w) / 8;
      // Some are gone already.
      if (i === 2 || i === 5) {
        fill(c, box(at, h - tabs, w / 8, tabs), "#a9773f");
        continue;
      }
      fill(c, box(at, h - tabs, 1.5, tabs), "#8b8a84");
      c.save();
      c.translate(at + w / 16, h - tabs / 2);
      c.rotate(Math.PI / 2);
      type(c, "ext. 404", box(-tabs / 2, -11, tabs, 24), 19, centre);
      c.restore();
    }
  } else if (as === "photo") {
    fill(c, box(12, 12, w - 24, h * 0.66), "#3b4654");
    const mark = h * 0.38;
    toastMark(c, (w - mark) / 2, 12 + (h * 0.66 - mark) / 2, mark, "#d59a4a");
    pen(c, s.title, box(14, h * 0.71, w - 28, h * 0.27), {
      hand: "marker",
      random,
      most: 30,
      align: "center",
      down: 0.5,
    });
  } else {
    pen(c, s.title, box(16, 26, w - 32, h - 42), {
      hand: as === "postit" ? "marker" : "ballpoint",
      random,
      most: 44,
      align: "center",
      down: 0.5,
    });
  }
  pin(c, w / 2 + between(random, -20, 20), 14, 11, ["#c0271c", "#1f55a8", "#1e7a45"][w % 3]!);
  c.restore();
}

const board = (sheets: readonly Sheet[]): Drawing => ({
  width: W,
  height: H,
  density: 1.2,
  paint(c, random) {
    c.save();
    cork(c, random);
    for (const s of sheets) pinned(c, random, s);
    c.restore();
  },
});

export const NOTICE_BOARDS: Readonly<Record<string, Drawing>> = {
  lostAndFound: board([
    {
      at: [230, 250, 330, 390, -4],
      title: "LOST",
      body: "My will to deploy on Fridays. Answers to 'maybe Monday'. No reward, only peace.",
      as: "tabs",
    },
    {
      at: [600, 200, 340, 280, 2],
      title: "FOUND",
      body: "14 USB sticks in the car park. DO NOT plug them in. Yes, Marvin, you too.",
      paper: "#dcebf4",
    },
    { at: [940, 250, 270, 330, 5], title: "Employee of the month: the backup UPS", as: "photo" },
    { at: [520, 560, 220, 210, -6], title: "whoever took my mouse: it squeaks now", as: "postit" },
    {
      at: [855, 620, 420, 300, -2],
      title: "FIRE DRILL",
      body: "Thursday, 11:00. Please do not take your laptop. Please do not finish the deploy first.",
      paper: "#f6d7cf",
    },
    { at: [195, 645, 250, 220, 6], title: "the printer can smell fear", as: "note" },
  ]),
  clubs: board([
    {
      at: [270, 220, 420, 320, 3],
      title: "DNS SUPPORT GROUP",
      body: "Tuesdays, room 2. If you cannot find the room, that is also DNS.",
      paper: "#e2f0d8",
    },
    {
      at: [720, 270, 360, 440, -3],
      title: "SOURDOUGH SITTER",
      body: "Feed twice a day during my leave. It has a name. It has root access.",
      as: "tabs",
      paper: "#f4ead0",
    },
    { at: [1010, 190, 190, 190, 7], title: "on call is a state of mind", as: "postit" },
    {
      at: [250, 610, 360, 310, -2],
      title: "Yoga for on-call",
      body: "Breathe in. Breathe out. Acknowledge the alert. Cry.",
    },
    { at: [545, 650, 200, 250, 5], title: "team offsite (server room)", as: "photo" },
    {
      at: [890, 640, 380, 270, 2],
      title: "Table football",
      body: "Loser writes the postmortem.",
      paper: "#dcebf4",
    },
  ]),
  safety: board([
    {
      at: [565, 190, 640, 270, -1],
      title: "THIS SITE HAS GONE 0 DAYS",
      body: "without somebody saying 'it works on my machine'.",
      paper: "#f7e7a4",
    },
    {
      at: [210, 530, 340, 440, 3],
      title: "IN CASE OF OUTAGE",
      body: "1. Do not panic.\n2. Panic quietly.\n3. Check DNS.\n4. Check DNS again.\n5. Blame the moon.",
    },
    {
      at: [590, 500, 310, 270, -5],
      title: "Cable colours",
      body: "Blue: network. Yellow: also network. Red: nobody knows. Do not touch red.",
    },
    { at: [930, 420, 250, 240, 6], title: "who unplugged 'do not unplug'??", as: "note" },
    {
      at: [880, 680, 380, 230, -3],
      title: "First aider",
      body: "Ute. For production: nobody.",
      paper: "#d9efd9",
    },
    { at: [560, 720, 210, 170, 4], title: "it was me. sorry", as: "postit" },
  ]),
  menu: board([
    {
      at: [240, 300, 370, 510, -3],
      title: "PIZZA PAGER",
      body: "Margherita 8\nPepperoni 9\nThe P1 (extra coffee) 12\nThe Rollback (yesterday's) 4\n\nDelivery faster than our CI.",
      paper: "#f6d7cf",
    },
    {
      at: [660, 220, 390, 330, 2],
      title: "CANTEEN THIS WEEK",
      body: "Mon toast. Tue toast. Wed toast. Thu surprise (toast). Fri we order out.",
    },
    { at: [975, 260, 240, 290, 5], title: "the good toaster, 2019 - 2023", as: "photo" },
    { at: [570, 610, 300, 270, -4], title: "PLEASE label your yoghurt. with a UUID.", as: "note" },
    { at: [900, 620, 260, 250, 3], title: "the milk is in staging", as: "postit" },
  ]),
  rota: board([
    {
      at: [360, 370, 560, 520, -1],
      title: "ON-CALL ROTA",
      body: "week 49: Bruno\nweek 50: Bruno\nweek 51: Bruno (swapped with Bruno)\nweek 52: Bruno\nweek 1: we should talk",
    },
    { at: [840, 230, 330, 260, 4], title: "I did not agree to this. - Bruno", as: "note" },
    {
      at: [890, 570, 340, 350, -3],
      title: "OVERTIME",
      body: "is paid in experience and one (1) sticker.",
      paper: "#dcebf4",
    },
    { at: [200, 700, 230, 180, -7], title: "swap? anyone?? pls", as: "postit" },
    { at: [580, 710, 200, 180, 5], title: "no", as: "postit", paper: "#f2a9b8" },
  ]),
  legacy: board([
    {
      at: [310, 250, 440, 360, 2],
      title: "DO NOT REBOOT",
      body: "the grey box. We do not know what it does. Last person who found out has left.",
      paper: "#efe0b4",
    },
    {
      at: [780, 230, 380, 320, -4],
      title: "Migration party",
      body: "Friday 1 March 2019. Bring snacks.\n(postponed)",
      paper: "#e9dfc3",
    },
    {
      at: [260, 620, 310, 270, -3],
      title: "password is in the drawer. drawer is locked",
      as: "note",
    },
    { at: [620, 590, 230, 290, 6], title: "the team, before the rewrite", as: "photo" },
    {
      at: [930, 620, 300, 310, 1],
      title: "FOR SALE",
      body: "Floppy disks, 200 pcs. One has the source code. Which one? Exciting!",
      as: "tabs",
    },
  ]),
};
