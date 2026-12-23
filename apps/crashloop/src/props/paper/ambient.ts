/** The wall of monitors: nobody reads them, all of them are slightly wrong. */
import { seeded } from "../random";
import type { Ctx, Drawing, Random } from "../types";
import {
  AMBER,
  bar,
  BLUE,
  card,
  DIM,
  glow,
  GREEN,
  H,
  monitor,
  RED,
  type Show,
  spark,
  TEXT,
  title,
  W,
} from "./screen-kit";
import { toastMark } from "./stock";

const mono = { family: "monospace" } as const;
const centre = { align: "center" } as const;
const walk = (random: Random, n: number, from: number, step: number) => {
  let v = from;
  return Array.from(
    { length: n },
    () => (v = Math.min(1, Math.max(0, v + (random() - 0.5) * step))),
  );
};

const big = (c: Ctx, value: string, under: string, colour: string) => {
  glow(c, value, W / 2, 150, 90, { ...centre, bold: true, colour, within: 480 });
  glow(c, under, W / 2, 188, 20, { ...centre, colour: DIM, within: 470 });
};

const latencyHeatmap: Show = (c) => {
  title(c, "p99 latency by hour", "ms, or minutes");
  const r = seeded("heat");
  const heat = ["#14314a", "#1d5d78", "#2f9a86", "#8cc050", "#ffbf3f", "#ff5d5d"];
  for (let x = 0; x < 32; x++)
    for (let y = 0; y < 10; y++) {
      const hot =
        x === 14 || (y < 2 && r() < 0.4) ? 4 + Math.floor(r() * 2) : Math.floor(r() * 3.4);
      bar(c, 44 + x * 14.6, 46 + y * 21, 13, 19, heat[hot]!);
    }
  for (const [i, v] of ["9 s", "1 s", "100", "10"].entries())
    glow(c, v, 36, 62 + i * 60, 12, { align: "right", colour: DIM });
  glow(c, "the red column is lunch", 258, 278, 14, { ...centre, colour: AMBER });
};

const podGrid: Show = (c) => {
  title(c, "pods · all namespaces", "318 of 331 fine-ish");
  const r = seeded("hex");
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 17; col++) {
      const x = 36 + col * 27.5 + (row % 2) * 13.7;
      const y = 56 + row * 25;
      const roll = r();
      c.beginPath();
      for (let i = 0; i < 6; i++)
        c.lineTo(x + Math.sin(i * 1.047) * 14, y + Math.cos(i * 1.047) * 14);
      c.fillStyle = roll < 0.05 ? RED : roll < 0.09 ? AMBER : "#23875a";
      c.fill();
    }
  glow(c, "the red ones are load-bearing", W / 2, 278, 15, { ...centre, colour: RED });
};

const LOG = [
  "INFO  toaster-api  request took 4 ms",
  "INFO  crumb-worker  swept 812 crumbs",
  "WARN  redis  memory is a social construct",
  "INFO  login  user 'kevin' (left 2021) signed in",
  "ERROR mailer  cannot send: sender has feelings",
  "DEBUG debug logging is on. it has been on since 2019",
  "INFO  healthz  200 OK (not checked)",
  "WARN  butter  level low",
  "INFO  cron  nothing to do, doing it anyway",
  "ERROR dns  it was not me",
  "INFO  operator  undid a human, again",
];
const logTail: Show = (c, _r, time) => {
  title(c, "kubectl logs -f --all-the-things", "following");
  const first = Math.floor(time);
  for (let i = 0; i < 14; i++) {
    const line = LOG[(first + i) % LOG.length]!;
    const colour = line.startsWith("ERROR") ? RED : line.startsWith("WARN") ? AMBER : GREEN;
    const stamp = `03:${String(((first + i) * 7) % 60).padStart(2, "0")}`;
    glow(c, `${stamp} ${line}`, 12, 52 + i * 17, 13, { ...mono, colour, within: 496 });
  }
};

const ciWall: Show = (c) => {
  title(c, "pipelines", "main is a suggestion");
  const rows: [string, string[], string][] = [
    ["console", [GREEN, GREEN, GREEN, GREEN], "passed"],
    ["toaster-api", [GREEN, AMBER, GREEN, GREEN], "flaky (re-run x7)"],
    ["billing", [GREEN, GREEN, RED, DIM], "it is the test's fault"],
    ["operator", [GREEN, GREEN, GREEN, AMBER], "allowed to fail: 412 days"],
    ["legacy", [DIM, DIM, DIM, DIM], "last run 1987"],
    ["docs", [RED, DIM, DIM, DIM], "no docs found"],
  ];
  rows.forEach(([name, stages, note], i) => {
    const y = 44 + i * 41;
    card(c, 10, y, 500, 35);
    glow(c, name, 22, y + 23, 16, { bold: true, within: 100 });
    stages.forEach((colour, k) => {
      c.beginPath();
      c.arc(142 + k * 38, y + 17.5, 10, 0, Math.PI * 2);
      c.fillStyle = colour;
      c.fill();
      if (k) bar(c, 114 + k * 38, y + 16, 18, 3, "#2b4156");
    });
    glow(c, note, 300, y + 23, 15, { colour: stages.includes(RED) ? RED : DIM, within: 200 });
  });
};

const worldMap: Show = (c) => {
  title(c, "toasters online, worldwide", "7 continents, 1 plug");
  const r = seeded("world");
  // Continents as clouds of dots; good enough for a status meeting.
  for (const [x, y, rx, ry] of [
    [96, 100, 60, 42],
    [142, 200, 26, 52],
    [262, 92, 34, 24],
    [278, 172, 36, 52],
    [372, 104, 82, 46],
    [430, 218, 36, 22],
  ] as const)
    for (let i = 0; i < rx * 4; i++) {
      const [a, d] = [r() * 6.28, Math.sqrt(r())];
      bar(c, x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 3.4, 3.4, "#27506e");
    }
  for (const [x, y] of [
    [80, 84],
    [118, 112],
    [150, 184],
    [262, 80],
    [350, 90],
    [420, 210],
  ] as const)
    toastMark(c, x, y, 20, "#ffbf3f");
  glow(c, "Antarctica: 1 (frozen bread)", W / 2, 276, 15, { ...centre, colour: BLUE });
};

const errorBudget: Show = (c) => {
  title(c, "error budget · this quarter");
  big(c, "-340 %", "remaining. we are borrowing from 2029", RED);
  spark(c, [0.9, 0.86, 0.6, 0.58, 0.3, 0.28, 0.12, 0.02], 30, 206, 460, 68, RED);
};

const burnRate: Show = (c) => {
  title(c, "burn rate", "slow window / fast window");
  big(c, "14.4x", "also the burn rate of the toast", AMBER);
  spark(c, walk(seeded("burn"), 60, 0.5, 0.4), 30, 204, 460, 72, AMBER);
};

const uptime: Show = (c) => {
  title(c, "availability, as sold", "SLA");
  big(c, "99.9 % *", "* measured on Tuesdays, between outages", GREEN);
  for (let i = 0; i < 46; i++) bar(c, 30 + i * 10, 214, 7, 44, i % 7 === 3 ? RED : GREEN);
  glow(c, "the red ones are not Tuesdays", W / 2, 280, 13, { ...centre, colour: DIM });
};

const alertList: Show = (c) => {
  title(c, "firing alerts", "1,204 silenced");
  const rows: [string, string, string][] = [
    ["P1", "DiskFull on the disk-full alerter", "ack 2021"],
    ["P1", "CertExpires in -3 days", "ack 2021"],
    ["P2", "ToasterOnFire (simulated?)", "ack 2021"],
    ["P1", "KubePodCrashLooping x 40", "ack 2021"],
    ["P3", "Watchdog: all is well", "ignored"],
    ["P1", "NobodyReadsThisPanel", "new!"],
  ];
  rows.forEach(([level, name, ack], i) => {
    const y = 42 + i * 41;
    card(c, 10, y, 500, 35);
    bar(c, 10, y, 6, 35, level === "P1" ? RED : AMBER);
    glow(c, level, 28, y + 23, 15, { bold: true, colour: level === "P1" ? RED : AMBER });
    glow(c, name, 64, y + 23, 16, { within: 340 });
    glow(c, ack, 498, y + 23, 14, { align: "right", colour: DIM });
  });
};

const costChart: Show = (c) => {
  title(c, "cloud cost by thing", "USD / month, approx.");
  const bars: [string, number][] = [
    ["node-1", 0.2],
    ["node-2", 0.22],
    ["node-5", 1],
    ["logs", 0.7],
    ["NAT", 0.55],
    ["coffee", 0.34],
  ];
  bars.forEach(([name, v], i) => {
    const x = 36 + i * 78;
    bar(c, x, 250 - v * 180, 56, v * 180, name === "node-5" ? RED : BLUE);
    glow(c, name, x + 28, 270, 15, { ...centre });
  });
  glow(c, "node-5 is the coffee machine", 300, 60, 16, { colour: AMBER, within: 200 });
};

const bounce = (v: number, span: number) =>
  Math.abs((((v % (span * 2)) + span * 2) % (span * 2)) - span);
const screensaver: Show = (c, _r, time) => {
  const x = bounce(time * 47, W - 90);
  const y = bounce(time * 31 + 60, H - 90);
  toastMark(c, x, y, 90, "#b9741f");
};

const kernelpanic: Show = (c) => {
  const rows = [
    "[    0.000000] Linux version 2.6.9-hyperloaf (kevin@under-desk)",
    "[  412.000013] toaster0: bread jammed, attempting fork",
    "[  412.000420] Unable to handle kernel paging request at crumb 0x2A",
    "[  412.000431] CPU: 0 PID: 1 Comm: systemd-toastd Tainted: G  BUTTER",
    "[  412.000502] Call Trace:",
    "[  412.000507]  toast_bread+0x42/0x42 [heating_element]",
    "[  412.000511]  do_friday_deploy+0x1/0x1",
    "[  412.000519]  ? ask_kevin+0x0/0x0 (left company)",
    "[  412.000601] ---[ end trace 0000000000000000 ]---",
    "[  412.000602] Kernel panic - not syncing: attempted to kill init",
    "[  412.000603] Rebooting in 2147483647 seconds..",
  ];
  rows.forEach((row, i) => glow(c, row, 10, 26 + i * 25, 13, { ...mono, within: 500 }));
};

const weather: Show = (c) => {
  title(c, "weather · server room", "sensor under the coffee machine");
  c.fillStyle = AMBER;
  c.beginPath();
  c.arc(92, 126, 44, 0, Math.PI * 2);
  c.fill();
  glow(c, "41 °C", 170, 154, 84, { bold: true });
  glow(c, "tropical, chance of fans", 170, 186, 20, { colour: DIM });
  for (const [i, [day, t]] of [
    ["Thu", "43°"],
    ["Fri", "58°"],
    ["Sat", "toast"],
    ["Sun", "?"],
  ].entries()) {
    card(c, 20 + i * 122, 208, 110, 70);
    glow(c, day!, 75 + i * 122, 232, 16, { ...centre, colour: DIM });
    glow(c, t!, 75 + i * 122, 264, 26, { ...centre, colour: AMBER });
  }
};

const sprintBurndown: Show = (c) => {
  title(c, "sprint 41 burndown", "day 9 of 10");
  c.setLineDash([8, 6]);
  c.strokeStyle = DIM;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(40, 80);
  c.lineTo(490, 250);
  c.stroke();
  c.setLineDash([]);
  spark(c, [0.3, 0.34, 0.33, 0.45, 0.52, 0.5, 0.68, 0.8, 0.98], 40, 50, 450, 200, RED);
  glow(c, "scope: discovered", 56, 70, 18, { colour: RED });
  glow(c, "ideal (fiction)", 486, 270, 14, { align: "right", colour: DIM });
};

const noData: Show = (c) => {
  title(c, "the important one", "last edited by: nobody");
  glow(c, "No data", W / 2, 158, 46, { ...centre, colour: DIM });
  glow(c, "it has said this since the migration", W / 2, 194, 16, { ...centre, colour: DIM });
};

const HISTORY = [
  "kubectl get pods",
  "kubectl get pods",
  "kubectl get pods -A | grep -v Running",
  "kubectl delete pod --all  # no",
  "history -c",
  "how to exit vim",
  ":q!",
  "kubectl rollout undo deploy/everything",
  "git push --force  # sorry",
  "sudo !!",
  "kubectl get pods",
];
const shellHistory: Show = (c) => {
  title(c, "bash — kevin@jumphost (left open)", "since March");
  HISTORY.forEach((row, i) => {
    glow(c, `${490 + i}  ${row}`, 14, 56 + i * 20, 15, { ...mono, within: 490 });
  });
  glow(c, "$ _", 14, 280, 15, { ...mono, colour: GREEN });
};

const queueDepth: Show = (c) => {
  title(c, "rabbit queue · orders", "messages");
  big(c, "48,211", "now serving: 1", TEXT);
  spark(c, [0.05, 0.1, 0.18, 0.3, 0.41, 0.55, 0.7, 0.86, 1], 30, 200, 460, 76, BLUE);
};

const still = (show: Show) => monitor(show);
export const AMBIENT: Readonly<Record<string, Drawing>> = {
  latencyHeatmap: still(latencyHeatmap),
  podGrid: still(podGrid),
  logTail: monitor(logTail, 1, "#05080b"),
  ciWall: still(ciWall),
  worldMap: still(worldMap),
  errorBudget: still(errorBudget),
  burnRate: still(burnRate),
  uptime: still(uptime),
  alertList: still(alertList),
  costChart: still(costChart),
  screensaver: monitor(screensaver, 0.1, "#000"),
  kernelpanic: monitor(kernelpanic, undefined, "#000"),
  weather: still(weather),
  sprintBurndown: still(sprintBurndown),
  noData: still(noData),
  shellHistory: monitor(shellHistory, undefined, "#05080b"),
  queueDepth: still(queueDepth),
};
