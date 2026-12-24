/**
 * What hangs on the walls of the back rooms besides the props: groups of posters, notes and stickers
 * that cover each other, on the bare wall or on cork. Keys begin with "bk", `furnishing` model "sheet".
 */
import { seeded } from "../random";
import type { Drawing } from "../types";
import { postit } from "./postit";
import { poster, type PosterLayout, sticker } from "./posters";
import { sign, type SignStyle } from "./sign";
import { tape } from "./stock";

/** A drawing, its left and top and width in millimetres of the group, and degrees of tilt. */
type Item = readonly [Drawing, number, number, number, number];

const group = (
  width: number,
  height: number,
  items: readonly Item[],
  ground?: "cork" | "slate",
): Drawing => ({
  width,
  height,
  density: 0.9,
  paint(c, random) {
    if (ground) {
      c.fillStyle = ground === "cork" ? "#a9773f" : "#222927";
      c.fillRect(0, 0, width, height);
      if (ground === "cork") {
        for (let i = 0; i < (width * height) / 400; i++) {
          c.fillStyle = i % 2 ? "#8a5a2a" : "#c29256";
          c.fillRect(random() * width, random() * height, 5, 5);
        }
      }
      c.strokeStyle = "#6b4a2a";
      c.lineWidth = 34;
      c.strokeRect(17, 17, width - 34, height - 34);
    }
    for (const [drawing, x, y, w, turn] of items) {
      const k = w / drawing.width;
      const h = drawing.height * k;
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate((turn * Math.PI) / 180);
      c.translate(-w / 2, -h / 2);
      // Die-cut stickers throw their own outline, a rectangle would show behind them.
      if (drawing.width !== drawing.height) {
        c.fillStyle = "rgba(20,10,0,0.3)";
        c.fillRect(6, 8, w, h);
      }
      c.save();
      c.scale(k, k);
      drawing.paint(c, random, 0);
      c.restore();
      if (w < 250 || turn % 2) tape(c, w / 2, 6, Math.min(w * 0.45, 120), turn / 60);
      c.restore();
    }
  },
});

const bill = (text: string, picture: string, layout?: PosterLayout): Drawing =>
  poster(text, picture, seeded(text), undefined, layout);
const note = (text: string): Drawing => postit(text, seeded(text));
const dot = (text: string, picture: string): Drawing => sticker(text, picture, seeded(text));
const plate = (text: string, style: SignStyle): Drawing => sign(text, seeded(text), style);

/** One poster alone, `width` millimetres wide. */
const framed = (width: number, drawing: Drawing): Drawing =>
  group(width, (width * drawing.height) / drawing.width, [[drawing, 0, 0, width, 0]]);

export const BACK_WALLS: Readonly<Record<string, Drawing>> = {
  // The platform: queues, pipes and the fridge that is a database.
  bkQueue: group(1900, 1150, [
    [bill("PLEASE TAKE A NUMBER\nYOUR MESSAGE IS 48,211", "snail", "meme"), 40, 120, 640, -3],
    [bill("BACKPRESSURE: it is not nagging. It is love.", "pipe"), 610, 30, 560, 2],
    [
      bill("LOST PARCEL\nlast seen in the dead letter queue", "ghost", "wanted"),
      1190,
      130,
      610,
      -2,
    ],
    [note("who is eating\nmy messages??"), 560, 820, 270, 6],
    [note("ACK it or\nit comes back"), 900, 900, 230, -7],
    [dot("I BRAKE FOR RETRIES", "button"), 1750, 30, 130, 8],
    [plate("MIND THE CONVEYOR\nand the conveyor's feelings", "warning"), 1140, 900, 560, 1],
  ]),
  bkPipes: group(1500, 1100, [
    [
      bill("IT'S ALWAYS THE PIPELINE\nexcept when it is DNS", "pipe duck", "propaganda"),
      30,
      40,
      600,
      -2,
    ],
    [
      bill("14 DAYS SINCE SOMEBODY TOUCHED PRODUCTION BY HAND", "warning", "safety"),
      580,
      170,
      620,
      3,
    ],
    [note("this valve does\nnothing. DO NOT\nturn it."), 1220, 110, 260, 5],
    [note("turned it.\nsorry. - M"), 1190, 470, 260, -9],
    [dot("GITOPS", "wheel"), 140, 930, 150, -12],
    [dot("certified plumber", "pipe"), 340, 890, 130, 10],
  ]),
  // Storage: hoarding as a way of life.
  bkHoard: group(1700, 1200, [
    [
      bill("KEEP EVERYTHING: you never know when you need the logs of 2019", "database elephant"),
      40,
      60,
      620,
      -2,
    ],
    [bill("DISK FULL\nHEART ALSO FULL", "bucket", "meme"), 640, 140, 560, 3],
    [bill("WANTED\nwhoever wrote 40 GB of debug logs", "dev", "wanted"), 1180, 50, 480, -4],
    [note("df -h\n\n100%\n:("), 720, 960, 250, 5],
    [note("rm -rf is not\na cleanup\nstrategy"), 1330, 790, 300, -5],
    [dot("I LOVE MY DATA", "database"), 120, 1010, 170, -10],
  ]),
  bkBackup: group(1300, 1000, [
    [bill("SCHRODINGER'S BACKUP: it is fine until you restore it", "cat"), 40, 50, 560, -3],
    [
      bill("THE 3-2-1 RULE\n3 copies, 2 media, 1 person who knows where", "crown", "diploma"),
      620,
      90,
      600,
      2,
    ],
    [note("tested restore:\nnever"), 500, 800, 280, -6],
  ]),
  // Operator: a robot that reconciles.
  bkRobot: group(1700, 1150, [
    [bill("DESIRED STATE\nACTUAL STATE", "robot", "meme"), 40, 70, 600, -2],
    [
      bill(
        "EMPLOYEE OF THE LOOP: reconciled 4,000,000 times without complaining",
        "robot medal",
        "diploma",
      ),
      620,
      40,
      520,
      2,
    ],
    [
      bill("WARNING\nrobot may rebuild what you deleted", "robot domino", "propaganda"),
      1130,
      140,
      530,
      -3,
    ],
    [note("be nice to\nthe robot.\nit remembers."), 560, 800, 300, 7],
    [note("it put my mug\nback. twice."), 930, 840, 290, -4],
    [dot("I for one welcome", "robot"), 1430, 930, 170, 12],
  ]),
  bkBlueprints: group(1500, 1000, [
    [plate("ASSEMBLY AREA\nhands off the suites, they are tiny", "notice"), 40, 40, 700, -1],
    [bill("MEASURE TWICE: apply once", "ladder crane"), 790, 40, 540, 3],
    [note("who took the\n4 mm glass wall?"), 80, 520, 330, -5],
    [note("suite 7 has no\ndoor. feature."), 430, 600, 330, 4],
    [bill("NO SNOWFLAKES\nall suites are cattle", "moon", "minimal"), 1010, 640, 250, -4],
  ]),
  // The vault and its passwords.
  bkSecrets: group(1100, 900, [
    [bill("LOOSE LIPS LEAK KEYS", "lock key", "propaganda"), 30, 30, 500, -3],
    [
      bill("HAVE YOU ROTATED TODAY?\nyour secret is older than the intern", "calendar", "meme"),
      540,
      90,
      510,
      2,
    ],
    [note("password is NOT\non this note\n(it is under it)"), 340, 620, 320, 6],
  ]),
  // The chapel of the control plane.
  bkSaint: framed(
    620,
    bill("SAINT ETCD: keeper of all keys, pray for our quorum", "crown database", "diploma"),
  ),
  bkCommand: framed(
    620,
    bill("THOU SHALT NOT kubectl edit on a Friday", "trophy warning", "diploma"),
  ),
  bkAmen: framed(
    620,
    bill("BLESSED ARE THE IDEMPOTENT: for they may apply twice", "sun cloud", "motivational"),
  ),
  bkPrayers: group(1100, 800, [
    [note("please let the\nupgrade be quiet"), 20, 60, 320, -5],
    [note("thank you for\nthe three nodes"), 340, 20, 300, 3],
    [note("I only ran it\nonce, forgive me"), 690, 90, 330, -2],
    [note("may my pod\nbe Ready"), 120, 420, 300, 4],
    [note("dear API server,\nanswer me"), 470, 380, 340, -4],
    [note("for those\nwe evicted"), 790, 440, 280, 7],
  ]),
  // Legacy: everything here is from 2021 or before.
  bkLegacyWall: group(1800, 1200, [
    [bill("Y2K SURVIVOR: this machine did not notice", "toaster", "diploma"), 30, 80, 520, -5],
    [bill("SUMMER PARTY 2019\nbring your own cable", "toast sun", "tour"), 560, 30, 560, 3],
    [bill("DO NOT UNPLUG\nnobody knows what it does", "skeleton", "meme"), 1140, 120, 600, -2],
    [note("kevin's\nDO NOT EAT"), 430, 830, 280, 8],
    [note("docs: see\nkevin"), 800, 900, 260, -6],
    [note("kevin: see\ndocs"), 1090, 870, 260, 5],
    [plate("THIS SERVER IS LOAD BEARING\n+ seriously", "warning"), 1180, 900, 580, 3],
  ]),
  // The corridor to Legacy gets more worried with every step.
  bkWarn1: framed(700, bill("TURN BACK\nthe coffee is the other way", "mug", "meme")),
  bkWarn2: framed(700, bill("SERIOUSLY: nothing down there has a README", "ghost", "motivational")),
  bkWarn3: framed(
    700,
    bill("HAVE YOU SEEN KEVIN?\nanswers to 'it worked before'", "dev", "wanted"),
  ),
  bkWarn4: framed(
    700,
    bill("LAST CHANCE\nto open a ticket instead", "skeleton warning", "propaganda"),
  ),
  bkFallen: group(2100, 900, [
    [plate("IN MEMORIAM\nservices that were only deprecated", "notice"), 620, 20, 800, 0],
    [bill("THE FAX GATEWAY: 1998 to 2019", "tombstone", "diploma"), 40, 250, 420, -3],
    [
      bill("cron-on-a-laptop: unplugged by cleaning", "laptop tombstone", "diploma"),
      520,
      310,
      400,
      2,
    ],
    [
      bill("THE INTRANET: nobody noticed for a year", "cloud tombstone", "diploma"),
      1090,
      300,
      400,
      -2,
    ],
    [bill("PAGER No. 1: still beeping somewhere", "pager tombstone", "diploma"), 1600, 240, 430, 4],
  ]),
  // Second round: what was still bare.
  bkArm: group(1600, 1100, [
    [bill("KUBERNETES: you describe it, it argues", "robot wheel", "tour"), 40, 40, 520, -3],
    [
      bill("AUTOMATE THE BORING PARTS\nthen debug the automation", "robot bug", "meme"),
      560,
      100,
      560,
      2,
    ],
    [plate("DAYS WITHOUT A ROLLBACK: 0\n+ new record!", "notice"), 1100, 80, 470, 3],
    [
      bill("SELF-HEALING: not to be confused with self-aware", "robot heart", "propaganda"),
      1140,
      460,
      420,
      -4,
    ],
    [note("sync wave 3\nis where hope\nwaves back"), 160, 840, 270, 5],
    [note("do not feed\nthe controller"), 620, 790, 300, -6],
    [dot("apply -f life.yaml", "cloud"), 960, 830, 170, 14],
  ]),
  bkShelfLife: group(1600, 800, [
    [
      bill("RETAIN POLICY\nwe keep it. we keep all of it.", "tombstone database", "meme"),
      40,
      30,
      500,
      -2,
    ],
    [bill("OBJECT OF THE MONTH: a PVC nobody claims", "medal bucket", "diploma"), 560, 60, 470, 2],
    [plate("DO NOT STACK\nSTACK TRACES", "warning"), 1060, 90, 500, -2],
    [note("whoever took\nvolume 7:\nbring it back"), 1150, 450, 300, 6],
  ]),
  bkLost: group(1300, 900, [
    [bill("MISSING\none sidecar, very quiet, last seen 3 AM", "snail", "wanted"), 30, 40, 420, -4],
    [
      bill("MISSING\nthe documentation. reward: eternal gratitude", "duck", "wanted"),
      450,
      90,
      420,
      2,
    ],
    [bill("MISSING\nrollback plan of Friday", "ghost", "wanted"), 860, 30, 410, 5],
    [note("seen it.\nit was in /tmp"), 220, 650, 290, -5],
    [note("tell Kevin\nthe coast is\nnot clear"), 780, 670, 280, 8],
  ]),
  bkGraveyard: group(1500, 900, [
    [bill("ASK ME ABOUT THE MIGRATION\nbut not today", "elephant", "meme"), 40, 40, 520, 3],
    [
      bill("TOASTMASTER-2000 USERS CLUB: members 1, meetings daily", "toaster crown", "tour"),
      560,
      20,
      500,
      -3,
    ],
    [note("IT RUNS.\nDo not ask\nwhy."), 1100, 60, 340, 6],
    [note("uptime:\n2,190 days\n(do not sneeze)"), 1120, 450, 330, -4],
    [dot("certified antique", "clock"), 140, 700, 170, -15],
  ]),
};
