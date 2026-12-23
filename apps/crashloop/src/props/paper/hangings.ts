/**
 * What hangs on the walls upstairs besides the props: posters, and cork walls where years of memes,
 * photos and post-its cover each other. Keys begin with "wall", `furnishing` model "sheet".
 */
import { between } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import { figure, type Name } from "./figures/library";
import { box, disc, fill, pen, pin, type } from "./kit";
import { tape } from "./stock";

type Mood = "happy" | "calm" | "panicking" | "smug" | "sleeping" | "crying";
/** A thing on a cork wall: left, top, width, height (mm) and degrees of tilt. */
type At = readonly [number, number, number, number, number];
type Item =
  | {
      is: "poster";
      at: At;
      head: string;
      foot: string;
      fig: Name;
      paper: string;
      ink?: string;
      mood?: Mood;
    }
  | { is: "note"; at: At; text: string; paper?: string }
  | { is: "photo"; at: At; fig: Name; text: string; sky: string; mood?: Mood }
  | { is: "chart"; at: At; head: string; foot: string; line: readonly number[] };

/** A headline, a picture and the small print that takes it back. */
function poster(c: Ctx, random: Random, w: number, h: number, p: Item & { is: "poster" }): void {
  const ink = p.ink ?? "#1d1a22";
  fill(c, box(0, 0, w, h), p.paper);
  c.strokeStyle = ink;
  c.lineWidth = w / 90;
  c.strokeRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
  const set = { align: "center", bold: true, colour: ink } as const;
  type(c, p.head, box(w * 0.08, h * 0.07, w * 0.84, h * 0.24), h * 0.11, set);
  const side = Math.min(w * 0.72, h * 0.45);
  figure(c, p.fig, (w - side) / 2, h * 0.33, side, random, { mood: p.mood ?? "happy" });
  type(c, p.foot, box(w * 0.08, h * 0.8, w * 0.84, h * 0.15), h * 0.055, {
    align: "center",
    colour: ink,
  });
}

function photo(c: Ctx, random: Random, w: number, h: number, p: Item & { is: "photo" }): void {
  fill(c, box(0, 0, w, h), "#f6f4ee");
  const inner = box(w * 0.06, w * 0.06, w * 0.88, h * 0.72);
  fill(c, inner, p.sky);
  fill(c, box(inner.x, inner.y + inner.height * 0.74, inner.width, inner.height * 0.26), "#7d8a5a");
  const side = Math.min(inner.width, inner.height) * 0.86;
  const x = inner.x + (inner.width - side) / 2;
  figure(c, p.fig, x, inner.y + inner.height - side, side, random, { mood: p.mood ?? "happy" });
  pen(c, p.text, box(w * 0.06, h * 0.79, w * 0.88, h * 0.19), {
    hand: "marker",
    random,
    most: h * 0.08,
    align: "center",
    down: 0.5,
  });
}

function chart(c: Ctx, random: Random, w: number, h: number, p: Item & { is: "chart" }): void {
  fill(c, box(0, 0, w, h), "#fbfaf4");
  type(c, p.head, box(w * 0.05, h * 0.05, w * 0.9, h * 0.16), h * 0.11, {
    align: "center",
    bold: true,
  });
  const [x0, y0, x1, y1] = [w * 0.1, h * 0.76, w * 0.92, h * 0.27];
  fill(c, box(x0, y0, x1 - x0, h * 0.008), "#2a2c33");
  fill(c, box(x0, y1, h * 0.008, y0 - y1), "#2a2c33");
  c.strokeStyle = "#c0271c";
  c.lineWidth = h * 0.018;
  c.lineJoin = "round";
  c.beginPath();
  for (const [i, v] of p.line.entries()) {
    const x = x0 + ((x1 - x0) * i) / (p.line.length - 1);
    c[i ? "lineTo" : "moveTo"](x, y0 - (y0 - y1) * v + between(random, -3, 3));
  }
  c.stroke();
  pen(c, p.foot, box(w * 0.05, h * 0.8, w * 0.9, h * 0.18), {
    hand: "ballpoint",
    random,
    most: h * 0.09,
    align: "center",
    down: 0.5,
  });
}

function pinned(c: Ctx, random: Random, item: Item): void {
  const [x, y, w, h, turn] = item.at;
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate((turn * Math.PI) / 180);
  c.translate(-w / 2, -h / 2);
  fill(c, box(7, 10, w, h), "rgba(30,15,0,0.32)");
  if (item.is === "poster") poster(c, random, w, h, item);
  else if (item.is === "photo") photo(c, random, w, h, item);
  else if (item.is === "chart") chart(c, random, w, h, item);
  else {
    fill(c, box(0, 0, w, h), item.paper ?? "#f6dc62");
    fill(c, box(0, 0, w, h * 0.14), "rgba(255,255,255,0.22)");
    pen(c, item.text, box(w * 0.07, h * 0.12, w * 0.86, h * 0.8), {
      hand: "marker",
      random,
      most: h * 0.22,
      align: "center",
      down: 0.5,
    });
  }
  if (item.is === "note") tape(c, w / 2, 4, w * 0.4, between(random, -0.1, 0.1));
  else pin(c, w / 2, h * 0.035, 9, ["#c0271c", "#1f55a8", "#1e7a45"][Math.floor(random() * 3)]!);
  c.restore();
}

function cork(c: Ctx, random: Random, w: number, h: number): void {
  fill(c, box(0, 0, w, h), "#a9773f");
  for (let i = 0; i < (w * h) / 260; i++)
    disc(
      c,
      random() * w,
      random() * h,
      2 + random() * 4,
      ["#8a5a2a", "#c29256", "#77491f", "#b98a50"][i % 4]!,
    );
}

/** A framed cork wall with things on it. */
const wallOf = (width: number, height: number, items: readonly Item[]): Drawing => ({
  width,
  height,
  density: 1,
  paint(c, random) {
    cork(c, random, width, height);
    for (const item of items) pinned(c, random, item);
    c.strokeStyle = "#6b4a2a";
    c.lineWidth = 36;
    c.strokeRect(18, 18, width - 36, height - 36);
  },
});

/** One poster, the whole sheet. */
const bill = (
  width: number,
  height: number,
  head: string,
  foot: string,
  fig: Name,
  paper: string,
  o: { mood?: Mood; ink?: string } = {},
): Drawing => ({
  width,
  height,
  density: 1.3,
  paint: (c, random) =>
    poster(c, random, width, height, {
      is: "poster",
      at: [0, 0, width, height, 0],
      head,
      foot,
      fig,
      paper,
      ...o,
    }),
});

const note = (at: At, text: string, paper?: string): Item => ({
  is: "note",
  at,
  text,
  ...(paper && { paper }),
});
const flyer = (
  at: At,
  head: string,
  foot: string,
  fig: Name,
  paper: string,
  mood?: Mood,
): Item => ({ is: "poster", at, head, foot, fig, paper, ...(mood && { mood }) });
const snap = (at: At, fig: Name, text: string, sky: string, mood?: Mood): Item => ({
  is: "photo",
  at,
  fig,
  text,
  sky,
  ...(mood && { mood }),
});
const graph = (at: At, head: string, foot: string, line: readonly number[]): Item => ({
  is: "chart",
  at,
  head,
  foot,
  line,
});

const [PINK, MINT, SKY, LILAC] = ["#f4a9bd", "#b9e3b0", "#a9d4ef", "#cdb8ea"];

export const HANGINGS: Readonly<Record<string, Drawing>> = {
  // The upper corridor: nine frames, sizes as the building made them.
  wallUptime: bill(630, 480, "99.999 %", "of this poster is up", "rocket", "#dbe9f6"),
  wallRestart: bill(
    480,
    680,
    "HAVE YOU TRIED\nRESTARTING IT?",
    "Now try telling why that helped.",
    "toaster",
    "#f7e6b8",
    { mood: "smug" },
  ),
  wallCache: bill(830, 550, "IT'S NOT THE CACHE", "It was the cache.", "snail", "#e4efd8"),
  wallCalm: bill(380, 380, "STAY\nPENDING", "and nobody gets hurt", "sloth", "#ecdcf2", {
    mood: "sleeping",
  }),
  wallEmployee: bill(630, 830, "EMPLOYEE\nOF THE MONTH", "cron (again)", "robot", "#f3ead8", {
    mood: "smug",
  }),
  wallLegacy: bill(
    730,
    530,
    "RESPECT YOUR ELDERS",
    "This server is older than your CV.",
    "dinosaur",
    "#e9dcc3",
  ),
  wallLogs: bill(530, 530, "READ THE\nLOGS", "they miss you", "cat", "#f6d9d0", { mood: "calm" }),
  wallFriday: bill(680, 480, "FRIDAY DEPLOY?", "Brave. Alone. But brave.", "skeleton", "#2f416b", {
    ink: "#f8e6bb",
  }),
  wallMeeting: bill(
    480,
    630,
    "THIS COULD\nHAVE BEEN\nA COMMENT",
    "in the YAML",
    "manager",
    "#d9e7ea",
    { mood: "panicking" },
  ),

  // Mustard wall of the kitchen.
  wallKitchen: wallOf(1900, 1100, [
    flyer(
      [70, 70, 420, 580, -4],
      "WHO ATE\nMY POD?",
      "It had my name on a label.",
      "donut",
      "#f7e6b8",
      "crying",
    ),
    snap([540, 60, 400, 360, 3], "toaster", "offsite 2025", SKY),
    flyer(
      [1000, 90, 390, 540, 2],
      "COFFEE IS A\nDEPENDENCY",
      "Pin your version.",
      "mug",
      "#e4efd8",
    ),
    graph(
      [1440, 70, 390, 320, -3],
      "MILK IN FRIDGE",
      "Monday  ->  Tuesday",
      [1, 0.9, 0.3, 0.12, 0.05, 0.02],
    ),
    note([520, 470, 220, 210, -6], "label your\nfood!\n(we have\nselectors)"),
    note([770, 480, 200, 200, 5], "the spoon\nis NOT\nephemeral", PINK),
    snap([80, 690, 390, 350, 3], "penguin", "our intern, Linus-ish", "#cfe0ee"),
    flyer([520, 710, 360, 340, -2], "BAKE OFF", "Friday. Bring a rollback.", "toast", LILAC),
    note([920, 700, 230, 220, 4], "who keeps\ndeploying\nfish?", MINT),
    flyer(
      [1200, 660, 340, 390, -5],
      "DISHWASHER\nSTATUS",
      "Terminating since 2023",
      "snail",
      SKY,
      "calm",
    ),
    snap([1500, 440, 340, 320, 6], "cat", "not an employee", "#f1d9c8", "smug"),
    note([1560, 800, 260, 230, -4], "toast is\nstateless.\nEat it."),
  ]),
  wallSnack: bill(
    1400,
    750,
    "SNACK SHELF",
    "honour system. the system has no honour.",
    "donut",
    "#f7e6b8",
    {
      mood: "smug",
    },
  ),
  // Over the bar.
  wallSpecials: {
    width: 1500,
    height: 750,
    density: 1,
    paint(c, random) {
      fill(c, box(0, 0, 1500, 750), "#232a2a");
      c.strokeStyle = "#8a5a2a";
      c.lineWidth = 44;
      c.strokeRect(22, 22, 1456, 706);
      const chalk = (text: string, x: number, y: number, w: number, h: number, colour: string) =>
        pen(c, text, box(x, y, w, h), { hand: "capitals", random, most: h * 0.8, colour });
      chalk("TODAY'S SPECIALS", 80, 70, 1100, 130, "#f8e6bb");
      const menu = [
        ["Toast Hawaii-as-a-Service", "3.20"],
        ["Cold brew, cold start", "2.10"],
        ["Spaghetti code, al dente", "4.04"],
        ["Soup of the day (cached)", "5.03"],
        ["Yesterday's build, reheated", "free"],
      ] as const;
      for (const [i, [dish, price]] of menu.entries()) {
        chalk(dish, 90, 230 + i * 92, 960, 64, "#eef1ea");
        chalk(price, 1100, 230 + i * 92, 200, 64, "#f7c53d");
      }
      figure(c, "toast", 1210, 60, 220, random, { mood: "happy" });
    },
  },
  // The long mustard wall beside your corner.
  wallMemes: wallOf(2400, 1150, [
    flyer(
      [80, 80, 480, 660, -3],
      "WORKS ON\nMY MACHINE",
      "So we shipped the machine.",
      "laptop",
      "#f7e6b8",
      "smug",
    ),
    snap([620, 70, 440, 390, 2], "duck", "senior consultant", SKY, "calm"),
    graph(
      [1100, 80, 500, 400, -2],
      "MEETINGS vs. CODE",
      "guess which line is which",
      [0.1, 0.2, 0.35, 0.3, 0.6, 0.75, 0.95],
    ),
    flyer([1650, 60, 440, 620, 3], "DNS", "It is always. Even now.", "ghost", LILAC, "smug"),
    note([2120, 110, 210, 200, -5], "TODO:\nremove\nTODOs"),
    note([620, 500, 240, 230, 6], "git push\n--force\n--regret", PINK),
    flyer(
      [900, 510, 420, 560, -2],
      "THIS IS\nFINE (v2)",
      "Now with monitoring.",
      "fire",
      "#f6d9d0",
    ),
    snap([1370, 540, 430, 400, 4], "dog", "good boy, bad backups", "#dce8c8"),
    note([90, 790, 260, 240, 3], "I am the\nbus factor", MINT),
    flyer([390, 780, 430, 300, -4], "404", "Weekend not found", "skeleton", "#dbe9f6"),
    graph(
      [1840, 720, 480, 340, 2],
      "CONFIDENCE",
      "before / after deploy",
      [0.9, 0.95, 1, 0.15, 0.08, 0.2],
    ),
    note([2130, 340, 200, 200, 4], "ask me\nabout\nvim", SKY),
    note([2120, 560, 210, 200, -6], "I can not\nexit it"),
  ]),
  wallSprint: bill(900, 1200, "SPRINT 47\nHOPE\nDRIVEN", "Velocity: yes.", "unicorn", "#f4d6e4"),
  wallMap: bill(1100, 800, "YOU ARE HERE", "The bug is one desk further.", "iceberg", "#d5e8f2", {
    mood: "calm",
  }),

  // The empty cork board of the control room.
  wallNoc: wallOf(2900, 1200, [
    flyer(
      [90, 80, 500, 680, -3],
      "ON CALL",
      "Sleep is a best-effort service.",
      "pager",
      "#f7e6b8",
      "panicking",
    ),
    snap([650, 90, 480, 420, 2], "database", "our primary (RIP)", "#c9d2e4", "sleeping"),
    graph(
      [1190, 80, 560, 440, -2],
      "ALERTS PER NIGHT",
      "we muted it. graph is lovely now",
      [0.3, 0.5, 0.45, 0.8, 1, 0.02, 0.02],
    ),
    flyer([1810, 90, 470, 650, 3], "DON'T\nPANIC", "Panic is rate limited.", "rocket", "#dbe9f6"),
    snap([2330, 80, 470, 410, -4], "fire", "the Tuesday", "#3b4654"),
    note([640, 560, 260, 250, -5], "who paged\nat 3:07\nfor a\ntypo??"),
    note([940, 570, 250, 240, 4], "ACK is not\nFIX", PINK),
    note([1230, 570, 260, 250, -3], "runbook:\nstep 1\nfind the\nrunbook", MINT),
    flyer([1540, 560, 260, 420, 5], "LOST", "one heartbeat. answers to etcd", "cloud", "#f3ead8"),
    snap([90, 800, 420, 340, 4], "pipe", "the legacy pipeline", SKY, "crying"),
    flyer(
      [560, 850, 600, 290, -2],
      "NIGHT SHIFT SNACKS",
      "take one, file a ticket",
      "donut",
      LILAC,
    ),
    note([2330, 540, 250, 240, 6], "it is NOT\nthe network\n- network"),
    note([2580, 800, 240, 230, -4], "it was\nthe network", SKY),
    graph(
      [1880, 780, 480, 360, 2],
      "COFFEE / HOUR",
      "correlates with everything",
      [0.2, 0.3, 0.4, 0.55, 0.7, 0.85, 1],
    ),
  ]),
  wallSleep: bill(700, 990, "99.9 %\nASLEEP", "The other 0.1 % is paged.", "sloth", "#d9e7ea", {
    mood: "sleeping",
  }),

  // War room.
  wallWar: wallOf(2400, 1300, [
    flyer(
      [90, 90, 500, 700, -4],
      "BLAME\nTHE\nPROCESS",
      "The process is called Kevin.",
      "bug",
      "#f7e6b8",
      "smug",
    ),
    graph(
      [660, 80, 640, 480, 2],
      "PEOPLE IN THE CALL",
      "people who can fix it: flat",
      [0.1, 0.25, 0.5, 0.7, 0.9, 0.97, 1],
    ),
    snap([1370, 90, 470, 420, -3], "ceo", "“quick question”", "#d6dce6", "happy"),
    flyer(
      [1900, 80, 430, 620, 3],
      "DO NOT\nTOUCH",
      "Somebody will. It's you.",
      "button",
      "#f6d9d0",
    ),
    note([650, 620, 270, 260, -6], "did\nanyone\nchange\nanything?"),
    note([960, 610, 270, 260, 4], "no.\n(yes)", PINK),
    note([1270, 580, 260, 250, -3], "can you\nshare your\nscreen", MINT),
    snap([1580, 560, 420, 380, 5], "elephant", "in the room", "#e7ddd0", "calm"),
    flyer([100, 860, 620, 370, 3], "ROLL BACK FIRST", "be a hero later", "wheel", SKY),
    flyer([790, 930, 600, 310, -2], "PIZZA IS\nON THE WAY", "ETA: after the fix", "pyramid", LILAC),
    note([1450, 990, 250, 240, -5], "who is\nscribe?\n\nnot me", SKY),
    graph([2030, 760, 300, 440, -2], "HOPE", "by hour", [1, 0.8, 0.6, 0.35, 0.15, 0.05]),
    note([1740, 980, 240, 230, 6], "mute\nyourself,\nGreg"),
  ]),
  wallTried: bill(
    900,
    1200,
    "KEEP CALM\nAND kubectl\nGET EVENTS",
    "they are gone after an hour. hurry.",
    "warning",
    "#c94a37",
    { ink: "#fff6e0", mood: "panicking" },
  ),
  wallBridge: bill(
    1200,
    800,
    "LOAD TESTED",
    "once. on a Sunday. by one user.",
    "bridge",
    "#dbe9f6",
  ),

  // Security.
  wallRogues: wallOf(2000, 1100, [
    snap([80, 80, 340, 420, -3], "dev", "WANTED: admin123", "#cfd3da", "smug"),
    snap([460, 70, 340, 420, 2], "penguin", "tailgated twice", "#cfd3da", "calm"),
    snap([840, 90, 340, 420, -2], "cat", "walked on keyboard", "#cfd3da", "smug"),
    snap([1220, 70, 340, 420, 3], "grandma", "shares passwords", "#cfd3da"),
    snap([1600, 80, 330, 420, -4], "duck", "no badge. ever.", "#cfd3da", "calm"),
    note([110, 560, 280, 240, 5], "THE USUAL\nSUSPECTS\n  ^^^^"),
    flyer([440, 550, 380, 500, -3], "LOCK YOUR\nSCREEN", "or you buy cake", "lock", "#f6d9d0"),
    graph(
      [870, 580, 500, 420, 2],
      "STICKY NOTES\nWITH PASSWORDS",
      "since the new policy",
      [0.1, 0.12, 0.15, 0.7, 0.85, 1],
    ),
    note([1390, 560, 240, 230, -5], "hunter2\n(do not\nsteal)", PINK),
    flyer([1655, 610, 300, 440, 4], "FOUND: USB STICK", "do NOT plug it in, Kevin", "key", MINT),
  ]),
  wallSeeSomething: bill(
    900,
    1200,
    "SEE SOMETHING?\nSAY YAML.",
    "RBAC: because trust does not scale",
    "lock",
    "#f2c94c",
  ),
  wallClickbait: bill(
    900,
    1200,
    "THINK\nBEFORE\nYOU CLICK",
    "it is not a free toaster",
    "toaster",
    "#1f2a44",
    { ink: "#f8e6bb", mood: "smug" },
  ),

  // The stairs.
  wallSteps: bill(600, 850, "TAKE THE\nSTAIRS", "the lift is deprecated", "ladder", "#f7e6b8"),
  wallClimb: bill(600, 850, "KEEP\nSCALING", "horizontally is cheating here", "balloon", "#dbe9f6"),
  wallTop: bill(600, 850, "ALMOST\nTHE CLOUD", "bring a jacket", "moon", "#2f416b", {
    ink: "#f8e6bb",
  }),
};
