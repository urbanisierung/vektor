// Incidents 1 and 2 on an emulated phone, from the menu to the postmortem, with fingers only.
//   pnpm --filter @vektor/crashloop build && pnpm --filter @vektor/crashloop phone out/ [first-day|friday-deploy] [portrait]
// Commands are put together from the chips, words tapped in the output and the keys of the bar; only what
// none of them has is typed into the field of the phone's keyboard. Every command prints what it cost:
// where many letters are typed, the chips fail. The 3D picture is not drawn, so the pictures show the
// UI. `PICTURES=0` leaves them out. `DIST` serves another build. `FROM=3` starts at the third problem.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { preview } from "vite-plus";
import { fingers, phonePage } from "../../../packages/shell/phone.mjs";
import { launch, mute } from "./browser.mjs";

const out = resolve(process.env.INIT_CWD ?? ".", process.argv[2] ?? "phone");
const rest = process.argv.slice(3);
const only = rest.find((a) => a === "first-day" || a === "friday-deploy");
mkdirSync(out, { recursive: true });

const n = "-n console";
const backend = "-l app=console-backend";
/** An answer on the phone: who, and how it begins. */
const say = (who, words) => ({ who, words });
/**
 * The problems by their titles, each with the solution of its pack. `{0/1}` is the name of the pod that
 * is not ready, read off the screen. An object with `edit` works in the editor.
 */
const INCIDENTS = {
  "first-day": {
    upright: true,
    problems: [
      [
        "You Have No Mail",
        `kubectl get pods ${n}`,
        `kubectl get deployments ${n}`,
        `kubectl scale deployment mailer ${n} --replicas=1`,
      ],
      [
        "One of Us Is Not Like the Others",
        `kubectl describe pods ${n} ${backend}`,
        `kubectl logs ${n} ${backend} --tail=20`,
        `kubectl get configmap console-config ${n} -o yaml`,
        `kubectl get pods ${n}`,
        `kubectl delete pod ${n} {0/1}`,
      ],
      [
        "Everything Is Green and Nothing Works",
        `kubectl get pods ${n}`,
        `kubectl logs ${n} deployment/billing-worker --tail=5`,
        `kubectl rollout restart deployment billing-worker ${n}`,
        `kubectl rollout status deployment billing-worker ${n}`,
      ],
      [
        "Every Second Mail",
        "kubectl get namespaces",
        "kubectl get pods -A | grep mailer",
        "kubectl logs -n default deployment/mailer-test --tail=5",
        say("bob", "Hello Bob. I need"),
        "kubectl delete deployment mailer-test -n default",
      ],
      [
        "The Fourth Musketeer",
        `kubectl get pods ${n} --show-labels`,
        `kubectl get pods ${n} ${backend}`,
        `kubectl describe pod kevin-debug ${n}`,
        `kubectl delete pod kevin-debug ${n}`,
      ],
      [
        "The CEO Has Read an Article",
        `kubectl get pods ${n}`,
        `kubectl describe pods ${n} ${backend} | grep -A 5 Events`,
        `kubectl get events ${n} | grep FailedScheduling`,
        `kubectl get deployments ${n}`,
        `kubectl logs ${n} deployment/toast-gpt`,
        `kubectl scale deployment toast-gpt toast-gpt-opinions ${n} --replicas=0`,
      ],
      [
        "It Was Alive a Moment Ago",
        `kubectl get pods ${n} -l app=badge-printer`,
        `kubectl logs ${n} deployment/badge-printer`,
        `kubectl logs ${n} deployment/badge-printer --previous`,
        `kubectl get configmap badge-printer-lock ${n} -o yaml`,
        `kubectl delete configmap badge-printer-lock ${n}`,
        `kubectl delete pod ${n} -l app=badge-printer`,
      ],
      [
        "Grandma Is on Line One",
        "kubectl get pods -n loaf-grandma",
        "kubectl get statefulsets -n loaf-grandma",
        "kubectl get deployments -A | grep 0/0",
        say("bob", "Bob, `?edit`? in `?loaf-system"),
        "kubectl scale deployment loaf-operator -n loaf-system --replicas=1",
        "kubectl get pods -n loaf-grandma",
      ],
      [
        "Everything, Everywhere, 80 Cents",
        "kubectl get pods -A | grep -v Completed",
        `kubectl logs ${n} deployment/billing-worker --tail=4`,
        `kubectl logs ${n} deployment/console-backend --tail=10`,
        "kubectl get deployments -n kube-system",
        say("bob", "Bob\\. `?edit"),
        "kubectl scale deployment coredns -n kube-system --replicas=2",
        "kubectl get pods -A | grep 0/1",
      ],
    ],
  },
  "friday-deploy": {
    upright: false,
    problems: [
      [
        '"One tiny change"',
        `kubectl get pods ${n}`,
        `kubectl describe pods ${n} -l app=console-frontend | grep -i image`,
        `kubectl set image deployment/console-frontend console-frontend=registry.hyperloaf.example/hyperloaf/console-frontend:5.13.0 ${n}`,
        `kubectl rollout status deployment/console-frontend ${n}`,
      ],
      [
        '"Two, if you count the backend"',
        `kubectl get pods ${n}`,
        `kubectl describe pods ${n} ${backend} | grep Error`,
        `kubectl get configmap console-config ${n} -o yaml`,
        say("marvin", "Marvin, what is TOAST_THEME"),
        {
          edit: `kubectl edit configmap console-config ${n}`,
          above: "TOAST_SHADES:",
          line: "TOAST_THEME: dark",
        },
        `kubectl rollout status deployment/console-backend ${n}`,
      ],
      [
        '"And a small security improvement"',
        `kubectl logs ${n} deployment/console-backend --tail=20`,
        `kubectl get secret console-secrets ${n} -o jsonpath='{.data.DB_PASSWORD}' | base64 -d | wc -c`,
        "echo -n butter-side-up | base64",
        {
          edit: `kubectl edit secret console-secrets ${n}`,
          end: "YnV0dGVyLXNpZGUtdXAK",
          back: 1,
          add: "=",
        },
        `kubectl rollout restart deployment/console-backend ${n}`,
      ],
      [
        '"Oh, and I made it prettier"',
        `kubectl logs ${n} deployment/console-backend --tail=5`,
        `kubectl describe pods ${n} ${backend} | grep -i liveness`,
        {
          edit: `kubectl edit deployment console-backend ${n}`,
          below: "livenessProbe:",
          line: "initialDelaySeconds: 60",
        },
      ],
      [
        '"Ute asked nicely, so"',
        `kubectl get pods ${n}`,
        `kubectl describe pods ${n} ${backend} | grep -A 3 'Last State'`,
        `kubectl logs ${n} deployment/console-backend --previous --tail=3`,
        `kubectl set resources deployment console-backend ${n} --requests=memory=256Mi --limits=memory=384Mi`,
      ],
      [
        '"I was careful with the last one"',
        "curl -s https://console.hyperloaf.example/",
        `kubectl get deployment console-frontend ${n} -o wide`,
        `kubectl get pods ${n} -l app=console-frontend`,
        `kubectl describe deployment console-frontend ${n} | grep -A 5 Conditions`,
        `kubectl rollout resume deployment/console-frontend ${n}`,
        `kubectl rollout status deployment/console-frontend ${n}`,
      ],
      [
        '"Six. Seven, with the loop"',
        `kubectl get pods ${n}`,
        `kubectl logs ${n} deployment/billing-worker --tail=15`,
        `kubectl get deployments ${n} -o wide`,
        `kubectl rollout history deployment/billing-worker ${n}`,
        `kubectl rollout undo deployment/billing-worker ${n}`,
        `kubectl rollout undo deployment/mailer ${n}`,
      ],
      [
        '"I never said that it stops"',
        `kubectl get pods ${n} -l app=console-frontend`,
        `kubectl describe deployment console-frontend ${n} | grep release-train`,
        "kubectl get deployments -A | grep train",
        "kubectl logs -n argocd deployment/release-train --tail=5",
        say("bob", "Bob, I need edit rights in argocd"),
        say("bob", "Section 7b"),
        "kubectl scale deployment release-train -n argocd --replicas=0",
        `kubectl rollout undo deployment/console-frontend ${n}`,
        `kubectl rollout status deployment/console-frontend ${n}`,
      ],
    ],
  },
};
const LESSONS = [
  "walk",
  "run",
  "look",
  "laptop",
  "pods",
  "leave",
  "handbook",
  "page",
  "talk",
  "board",
];

const failures = [];
/** What a thumb does not like: said once each. */
const clumsy = new Set();
const note = (what) => {
  if (!clumsy.has(what)) console.log(`note ${what}`);
  clumsy.add(what);
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

let page;
let hands;
let cdp;
/** What the command being put together has cost so far. */
let cost;
const free = () => ({ chips: 0, words: 0, keys: 0, typed: 0, swipes: 0 });

/** A swipe goes over most of a pane at most. */
const within = (d, size) => Math.max(-size * 0.7, Math.min(size * 0.7, d));

async function tapAt(x, y) {
  await hands.down(1, x, y);
  await sleep(40);
  await hands.up(1);
  await sleep(60);
}

async function swipe(x, y, dx, dy) {
  await hands.down(1, x, y);
  for (let i = 1; i <= 8; i++) {
    await hands.move(1, x + (dx * i) / 8, y + (dy * i) / 8);
    await sleep(25);
  }
  // At rest before it lifts, so that nothing glides on.
  await sleep(150);
  await hands.up(1);
  await sleep(150);
  cost.swipes++;
}

/** Taps the middle of an element, after swiping it into sight as a finger would. */
async function tap(locator, what, timeout = 60_000) {
  await locator.waitFor({ timeout });
  for (let i = 0, swiped = 0; i < 40; i++) {
    const seen = await locator.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      let [left, top, right, bottom] = [0, 0, innerWidth, innerHeight];
      let pane;
      for (let up = node.parentElement; up; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (style.overflowX === "visible" && style.overflowY === "visible") continue;
        const r = up.getBoundingClientRect();
        left = Math.max(left, r.left);
        top = Math.max(top, r.top);
        right = Math.min(right, r.right);
        bottom = Math.min(bottom, r.bottom);
        const scrolls = up.scrollWidth > up.clientWidth || up.scrollHeight > up.clientHeight;
        if (!pane && scrolls && style.overflow !== "hidden")
          pane = { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      }
      const dx = x < left + 4 ? left - x + 30 : x > right - 4 ? right - x - 30 : 0;
      const dy = y < top + 4 ? top - y + 30 : y > bottom - 4 ? bottom - y - 30 : 0;
      const over = document.elementFromPoint(x, y);
      return {
        // Drawn anew while it was looked for.
        gone: box.width === 0,
        x,
        y,
        dx,
        dy,
        pane,
        small: box.width < 43.5 || box.height < 43.5,
        size: `${Math.round(box.width)}x${Math.round(box.height)}`,
        covered: over && !node.contains(over) ? String(over.className || over.tagName) : "",
      };
    });
    if (seen.gone) {
      await sleep(300);
      continue;
    }
    if ((seen.dx || seen.dy) && seen.pane) {
      const { w, h } = seen.pane;
      const [dx, dy] = [within(seen.dx, w), within(seen.dy, h)];
      // Begin on the far side of the pane, to have room.
      if (++swiped === 3) note(`far: ${what} needs more than two swipes`);
      await swipe(seen.pane.x - dx / 2, seen.pane.y - dy / 2, dx, dy);
      continue;
    }
    if (seen.covered) {
      note(`covered: ${what} lies under "${seen.covered}"`);
      await sleep(1000);
      if (i < 36) continue;
    }
    if (seen.small) note(`small: ${what} is ${seen.size}`);
    return tapAt(seen.x, seen.y);
  }
  throw new Error(`cannot reach ${what}`);
}

const field = () => page.locator(".machine .field");
const go = () => page.locator(".machine .thumbs .go");
const bar = (name) => page.locator(`.machine .thumbs .bar button[aria-label="${name}"]`);
const line = () => field().inputValue();
const chipsNow = () =>
  page.locator(".machine .chips > *").evaluateAll((all) => all.map((c) => c.textContent));

/** The chips, once they have stopped changing; at once when a wanted one is there. */
async function chips(wanted) {
  let was = "";
  let since = Date.now();
  const began = Date.now();
  for (;;) {
    const now = await chipsNow();
    if (now.some(wanted)) return now;
    const key = JSON.stringify(now);
    if (key !== was) [was, since] = [key, Date.now()];
    const loading = now.some((c) => c.startsWith("kubectl is loading"));
    const still = Date.now() - since;
    if (!loading && still > (now.length > 0 ? 900 : 2500)) return now;
    if (Date.now() - began > 90_000) return now;
    await sleep(120);
  }
}

async function keyboard(target) {
  if (await target.evaluate((node) => node === document.activeElement)) return;
  await tap(page.locator('.machine .thumbs button[aria-label="Keyboard"]'), "⌨");
  cost.keys++;
}

/** Letters of the phone's own keyboard. */
async function type(text) {
  await keyboard(field());
  for (const letter of text) {
    await cdp.send("Input.insertText", { text: letter });
    cost.typed++;
  }
}

/** The delete key of the phone's keyboard. */
async function rub(times) {
  for (let i = 0; i < times; i++) {
    const key = { key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 };
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
    cost.typed++;
  }
}

/** The words that can be seen on the screen, above the line being typed, the newest first. */
const screenWords = () =>
  page.evaluate(() => {
    const body = document.querySelector(".machine .body:not([hidden])");
    const rows = [...body.querySelectorAll(".xterm-rows > div")];
    const cursor = rows.findIndex((r) => r.querySelector(".xterm-cursor"));
    const found = [];
    for (let row = cursor < 0 ? rows.length - 1 : cursor - 1; row >= 0; row--) {
      const nodes = [];
      const walker = document.createTreeWalker(rows[row], NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) nodes.push(walker.currentNode);
      const text = nodes
        .map((node) => node.data)
        .join("")
        .replaceAll("\u00a0", " ");
      const at = (index) => {
        for (const node of nodes) {
          if (index <= node.length) return [node, index];
          index -= node.length;
        }
      };
      for (const match of text.matchAll(/[^\s"'`,;()[\]{}<>|]+/g)) {
        const word = match[0].replace(/[:.]+$/, "");
        if (!word) continue;
        const range = document.createRange();
        range.setStart(...at(match.index));
        range.setEnd(...at(match.index + word.length));
        const r = range.getBoundingClientRect();
        found.push({ word, x: r.x + r.width / 2, y: r.y + r.height / 2 });
      }
    }
    return found;
  });

/** Taps a word in the output, panning to it. False: it is not on the screen. */
async function tapWord(word) {
  const body = await page.locator(".machine .body:not([hidden])").boundingBox();
  for (let i = 0; i < 6; i++) {
    const found = (await screenWords()).find((w) => w.word === word);
    if (!found) return false;
    const left = body.x + 8;
    const right = body.x + body.width - 8;
    if (found.x >= left && found.x <= right) {
      // A message may have come up over the word: it goes by itself.
      await page.waitForFunction(
        ([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest(".machine")),
        [found.x, found.y],
        { timeout: 30_000 },
      );
      await tapAt(found.x, found.y);
      cost.words++;
      return true;
    }
    const want = found.x < left ? body.width * 0.6 : -body.width * 0.6;
    await swipe(body.x + body.width / 2 - want / 2, body.y + body.height / 2, want, 0);
  }
  return false;
}

/** kubectl takes either: a chip of the one does for the other. */
const other = (text) =>
  text.replace(/^(pod|deployment|configmap|statefulset|secret)(\/|$)/, "$1s$2");
const same = (made, meant) => made === meant || made === other(meant);
const chipButton = (label) =>
  page.locator(".machine .chips button").getByText(label, { exact: true }).first();
/** How many widths of the row a chip is to the right of it; 0 when it can be tapped. */
const away = (locator) =>
  locator.evaluate((node) => {
    // Drawn anew meanwhile: the tap looks again.
    if (!node.parentElement) return 0;
    const [a, b] = [node.getBoundingClientRect(), node.parentElement.getBoundingClientRect()];
    const x = a.x + a.width / 2;
    const right = Math.min(b.right, innerWidth) - 4;
    return x > right ? (x - right) / b.width : 0;
  });

/** One word of a command, the line ending where it begins. */
async function enter(token) {
  const before = await line();
  if (token === "|" || token === "-" || token === "/") {
    await tap(bar(token), `bar ${token}`);
    cost.keys++;
    return;
  }
  let have = "";
  while (have !== token && have !== other(token)) {
    const left = token.slice(have.length);
    // A chip is the whole word, a value after `=`, or a beginning such as `deployment/`.
    const whole = (c) => same(c, token) || (have.endsWith("=") && c === left);
    const list = await chips(whole);
    // `--tail=20` is also `--tail 20`.
    const flag = /^(--[a-z-]+)=(.+)$/.exec(token);
    const chip =
      list.find(whole) ??
      list.find((c) => /[/=]$/.test(c) && c.length > have.length && token.startsWith(c)) ??
      list.find((c) => c.endsWith("/") && same(c.slice(0, -1), token.split("/")[0])) ??
      (have === "" && flag ? list.find((c) => c === flag[1]) : undefined);
    // `deployment name` is `deployment/name`, where only the type has a chip.
    const [typed, name] = token.split("/");
    const kind = name && have === "" && chip === undefined && list.find((c) => same(c, typed));
    if (kind) {
      await tap(chipButton(kind), `chip ${kind}`);
      cost.chips++;
      return void (await enter(name));
    }
    const far = chip === undefined ? Infinity : await away(chipButton(chip));
    if (far > 0 && have === "" && (await tapWord(token))) return;
    if (far > 0 && have.endsWith("=") && (await tapWord(left))) return;
    // Letters narrow the row faster than a thumb swipes it.
    if (chip !== undefined && far > 2 && left.length > 1) {
      await type(left[0]);
      have += left[0];
      continue;
    }
    if (chip !== undefined) {
      await tap(chipButton(chip), `chip ${chip}`);
      cost.chips++;
      if (flag && chip === flag[1]) return void (await enter(flag[2]));
      const made = (await line()).slice(before.length).trim();
      // A chip after `deployments/` replaces the whole of `deployments/name`.
      have = made;
      if (!token.startsWith(have) && !other(token).startsWith(have))
        throw new Error(`the chip ${chip} made "${await line()}"`);
      // `deployments/` for `deployment/`: the rest of the word follows it.
      if (!token.startsWith(have)) token = other(token);
      continue;
    }
    // A long word that is on the screen with another end: tap it and correct the end.
    const sought = have.endsWith("=") || have === "" ? left : "";
    const close =
      sought.length > 12
        ? (await screenWords()).find(
            (w) => w.word.length === sought.length && w.word.startsWith(sought.slice(0, -2)),
          )
        : undefined;
    if (close && (await tapWord(close.word))) {
      let kept = 0;
      while (close.word[kept] === sought[kept]) kept++;
      // The space that came with the word goes, too.
      await keyboard(field());
      await rub(close.word.length - kept + 1);
      await type(sought.slice(kept));
      return;
    }
    await type(left[0]);
    have += left[0];
  }
}

/** `-n` behind the verb and the type: only then are the names of that namespace offered. */
function namespaceFirst(tokens) {
  const at = tokens.indexOf("-n");
  if (at < 0 || tokens[0] !== "kubectl") return tokens;
  const without = tokens.toSpliced(at, 2);
  const verb = without[1];
  let to = verb === "rollout" || verb === "set" ? 3 : 2;
  if (/^(get|describe|delete|edit|scale)$/.test(verb) && !without[2]?.includes("/")) to = 3;
  return at > to ? without.toSpliced(to, 0, "-n", tokens[at + 1]) : tokens;
}

const rows = () => page.locator(".machine .body:not([hidden]) .xterm-rows > div").allInnerTexts();
const screenText = async () => (await rows()).join("\n").replaceAll("\u00a0", " ");

const total = {};
let incident;
const commands = [];
const count = (what) => {
  const sum = (total[incident] ??= { commands: 0, ...free() });
  sum.commands++;
  for (const key in cost) sum[key] += cost[key];
  commands.push({ incident, what, ...cost });
  const c = cost;
  console.log(
    `     ${c.chips} chips, ${c.words} words, ${c.keys} keys, ${c.swipes} swipes, ${c.typed} typed`,
  );
};

/** The same command in one spelling. */
const spelled = (words) =>
  words
    .join(" ")
    .replace(/(--[a-z-]+)=(?=\S)/g, "$1 ")
    .replace(/\b(pod|deployment|configmap|statefulset|secret)s\b/g, "$1")
    .replace(/\b(deployment)\//g, "$1 ");

/** Puts a command together on the line. */
async function compose(command) {
  cost = free();
  const stale = await line();
  if (stale !== "") throw new Error(`the line is not empty: "${stale}"`);
  const tokens = namespaceFirst(command.match(/(?:[^\s']|'[^']*')+/g));
  for (let i = 0; i < tokens.length; i++) {
    let token = tokens[i];
    if (token === "{0/1}") {
      token = /^(\S+)\s+0\/1\s/m.exec(await screenText())?.[1];
      if (!token) throw new Error("no pod with 0/1 on the screen");
    }
    await enter(token);
    const now = await line();
    if (i < tokens.length - 1 && !/[\s/|=]$/.test(now)) await type(" ");
  }
  const made = (await line()).trim().split(/\s+/);
  const meant = tokens.map((t) => (t === "{0/1}" ? made.at(-1) : t));
  if (spelled(made) !== spelled(meant))
    throw new Error(`the line is "${made.join(" ")}", not "${meant.join(" ")}"`);
}

/** Runs the line and waits until it is done. */
async function run(typed) {
  await tap(go(), "▶");
  cost.keys++;
  await page.waitForFunction(
    () => document.querySelector(".machine .thumbs .go").textContent === "▶",
    null,
    { timeout: 240_000, polling: 150 },
  );
  await sleep(300);
  const text = await screenText();
  const from = text.lastIndexOf(typed.slice(0, 24));
  const said = text.slice(Math.max(0, from));
  if (/^(error:|Error from server|bash: |Unknown )/m.test(said)) {
    failures.push(`${typed}: ${said.slice(0, 600)}`);
    console.log(said);
  }
}

async function shell(text) {
  console.log(`> ${text}`);
  await compose(text);
  await run(text);
  count(text);
}

/** Puts the cursor behind a line of the editor with a finger, swiping it into sight first. */
async function cursorBehind(area, needle, down) {
  for (let i = 0; i < 12; i++) {
    const at = await area.evaluate(
      (node, { sought, further }) => {
        const lines = node.value.split("\n");
        const row = lines.findIndex((l) => l.includes(sought)) + further;
        const style = getComputedStyle(node);
        const pen = document.createElement("canvas").getContext("2d");
        pen.font = `${style.fontSize} ${style.fontFamily}`;
        const high = parseFloat(style.lineHeight);
        const box = node.getBoundingClientRect();
        const end = parseFloat(style.paddingLeft) + pen.measureText(lines[row]).width;
        return {
          box: { x: box.x, y: box.y, w: box.width, h: box.height },
          x: box.x + end - node.scrollLeft,
          y: box.y + parseFloat(style.paddingTop) + (row + 0.5) * high - node.scrollTop,
          want: lines.slice(0, row + 1).join("\n").length,
        };
      },
      { sought: needle, further: down },
    );
    const { box } = at;
    const dy =
      at.y < box.y + 10
        ? box.y + 40 - at.y
        : at.y > box.y + box.h - 10
          ? box.y + box.h - 40 - at.y
          : 0;
    if (dy) {
      const by = Math.max(-box.h * 0.7, Math.min(box.h * 0.7, dy));
      await swipe(box.x + box.w / 2, box.y + box.h / 2 - by / 2, 0, by);
      continue;
    }
    await tapAt(Math.min(at.x + 12, box.x + box.w - 6), at.y);
    cost.keys++;
    await sleep(400); // or the next tap is a double one
    const got = await area.evaluate((node) => node.selectionStart);
    if (got === at.want) return;
    // The arrows of the bar make up for it.
    const way = got < at.want ? "right" : "left";
    for (let left = Math.abs(at.want - got); left > 0; left--) {
      await tap(page.locator(`.editor .bar button[aria-label="${way}"]`), way);
      cost.keys++;
    }
    note(`editor: the tap missed the end of "${needle}" by ${at.want - got} letters`);
    return;
  }
  throw new Error(`cannot reach "${needle}" in the editor`);
}

async function edit({ edit: open, above, below, line: added, end, back, add }, shot) {
  console.log(`> ${open}`);
  await compose(open);
  await tap(go(), "▶");
  cost.keys++;
  const area = page.locator(".machine .editor textarea");
  await area.waitFor({ timeout: 90_000 });
  if (end) {
    await cursorBehind(area, end, 0);
    await rub(back);
    for (const letter of add) await cdp.send("Input.insertText", { text: letter });
    cost.typed += add.length;
  } else {
    await cursorBehind(area, above ?? below, above ? -1 : 0);
    const value = await area.inputValue();
    const beside = value.split("\n").find((l) => l.includes(above ?? below));
    const depth = beside.search(/\S/) / 2 + (below ? 1 : 0);
    await cdp.send("Input.insertText", { text: "\n" });
    cost.typed++;
    for (let i = 0; i < depth; i++) {
      await tap(page.locator('.editor .bar button[aria-label="Indent"]'), "indent");
      cost.keys++;
    }
    for (const letter of added) await cdp.send("Input.insertText", { text: letter });
    cost.typed += added.length;
    const lines = (await area.inputValue()).split("\n");
    const written = `${"  ".repeat(depth)}${added}`;
    if (!lines.includes(written)) throw new Error(`the editor does not have "${written}"`);
  }
  if (shot) await picture(shot);
  await tap(page.locator(".editor button.save"), "Save");
  cost.keys++;
  await area.waitFor({ state: "detached" });
  await page.waitForFunction(
    () => document.querySelector(".machine .thumbs .go").textContent === "▶",
    null,
    { timeout: 90_000 },
  );
  count(open);
}

const pictured = new Set();
async function picture(name) {
  if (process.env.PICTURES === "0" || pictured.has(name)) return;
  pictured.add(name);
  await page.screenshot({ path: join(out, `${name}.png`), timeout: 60_000 });
}

const openTerminal = () => page.locator(".machine").isVisible();

async function walkToLaptop() {
  const pad = await page.locator("#hud .pad-move").boundingBox();
  const [x, y] = [pad.x + pad.width / 2, pad.y + pad.height * 0.6];
  await hands.down(1, x, y);
  await hands.move(1, x, y - 45);
  await page.waitForFunction(
    () => /use the terminal/.test(document.querySelector(".quest-prompt").textContent),
    null,
    { timeout: 120_000, polling: 100 },
  );
  await hands.up(1);
}

async function sit() {
  await tap(page.locator("#hud .pad-hold.do-use"), "Use");
  await field().waitFor({ state: "attached", timeout: 60_000 });
  await page.locator(".machine .chips button").first().waitFor({ timeout: 120_000 });
}

async function openPhone() {
  if (await page.locator(".side .phone").isVisible()) return;
  const button = (await openTerminal())
    ? page.locator(".machine header").getByRole("button", { name: "Phone" })
    : page.locator("#hud .pad-tap.do-phone");
  await tap(button, "Phone");
}

const closeSide = () => tap(page.locator(".side .side-close"), "✕ of the phone");

/** Answers somebody on the phone. */
async function answer({ who, words }, shot) {
  console.log(`> phone: ${who}: ${words}`);
  cost = free();
  await openPhone();
  const option = page.locator(".phone-answer").filter({ hasText: new RegExp(words) });
  if (!(await option.isVisible())) {
    const crumbs = page.locator(".phone-tab").first();
    if ((await crumbs.getAttribute("aria-pressed")) !== "true") await tap(crumbs, "Crumbs tab");
    const back = page.locator(".phone-back");
    if (await back.isVisible()) await tap(back, "back");
    await tap(page.locator(`.phone-row[data-key="@${who}"]`), `chat with ${who}`);
  }
  await option.waitFor({ timeout: 90_000 });
  if (shot) await picture(shot);
  await tap(option, `answer to ${who}`);
  // Gone once it is said.
  await option.waitFor({ state: "detached", timeout: 90_000 });
  await page
    .locator(".phone-thinking")
    .waitFor({ state: "detached", timeout: 120_000 })
    .catch(() => {});
  await sleep(2000);
  await closeSide();
}

const problemNow = () =>
  page.evaluate(() => ({
    phase: document.querySelector(".quest-card")?.dataset.phase,
    title: document.querySelector(".quest-problem")?.textContent,
    results: !!document.querySelector(".result-screen:not([hidden])"),
  }));

const broken = (named) =>
  page.waitForFunction(
    (wanted) =>
      document.querySelector(".quest-card")?.dataset.phase === "broken" &&
      document.querySelector(".quest-problem").textContent === wanted,
    named,
    { timeout: 300_000, polling: 500 },
  );

/** Takes the pager's offer on the phone. */
async function takeIt() {
  cost = free();
  await openPhone();
  const take = page.locator(".phone-take");
  const pager = page.locator(".phone-tab").nth(1);
  await pager.waitFor();
  if (!(await take.isVisible())) await tap(pager, "Pager tab");
  await take.waitFor({ timeout: 120_000 });
  await picture(`${incident}-pager`);
  await tap(take, "Take it");
  await closeSide();
}

/** For \`FROM\`: to the incident board, without the walk, and on with the incident there. */
async function continueAtBoard(name) {
  cost = free();
  // The spot before the board in the control room.
  await page.evaluate(() => window.drive.stand([-25, 4, 12.8], Math.PI, 0));
  await page.waitForFunction(() =>
    /incident board/.test(document.querySelector(".quest-prompt").textContent),
  );
  await tap(page.locator("#hud .pad-hold.do-use"), "Use");
  await tap(page.locator(`.board-card[data-id="${name}"]`), "card");
  await tap(page.locator(".board-take"), "Continue");
}

async function play(browser, url, name) {
  incident = name;
  const { problems } = INCIDENTS[name];
  const upright = rest.includes("portrait") || INCIDENTS[name].upright;
  const from = Number(process.env.FROM ?? 1) - 1;
  console.log(`=== ${name}, ${upright ? "upright" : "sideways"}`);
  page = await phonePage(browser, { landscape: !upright, dpr: 2 });
  try {
    hands = await fingers(page);
    cdp = await page.context().newCDPSession(page);
    page.setDefaultTimeout(30_000);
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => m.type() === "error" && failures.push(m.text()));
    await page.addInitScript(mute);
    const score = { hints: 0, commands: 1, par: 1, seconds: 1, harmed: [] };
    const done = name === "friday-deploy" ? { "first-day": score } : {};
    if (name === "friday-deploy" || from > 0) {
      const current = from > 0 ? { incident: name, problem: from, score } : null;
      const save = {
        story: { done, current, errands: {}, badges: [] },
        pages: [],
        lessons: LESSONS,
      };
      await page.addInitScript((text) => {
        if (!sessionStorage.getItem("seeded")) localStorage.setItem("crashloop.save", text);
        sessionStorage.setItem("seeded", "1");
      }, JSON.stringify(save));
    }
    await page.goto(`${url}?tex=64&fixed${from > 0 ? "&drive" : ""}`, { timeout: 180_000 });
    const start = page.locator("#hud .menu .play");
    await start.waitFor({ timeout: 180_000 });
    await picture(`${name}-menu`);
    cost = free();
    await tap(start, "Start your shift", 180_000);
    await page.locator("#hud .menu").waitFor({ state: "hidden" });
    await picture(`${name}-walk`);
    if (from > 0) {
      await continueAtBoard(name);
      // Back to where the shift starts, before the desk.
      await page.evaluate(() => window.drive.stand([24, 4, 7], Math.PI, 0));
    }
    await walkToLaptop();
    await picture(`${name}-desk`);
    await sit();
    if (from === 0) await takeIt();

    for (let p = from; p < problems.length; p++) {
      const [title, ...steps] = problems[p];
      await broken(title);
      console.log(`--- problem ${p + 1}: ${title}`);
      for (const step of steps) {
        if (typeof step !== "string") {
          if (step.edit) await edit(step, `${name}-editor`);
          else await answer(step, `${name}-answers`);
          continue;
        }
        await shell(step);
        if (p === from) await picture(`${name}-terminal`);
      }
      await page.waitForFunction(
        (wanted) =>
          document.querySelector(".result-screen:not([hidden])") ||
          document.querySelector(".quest-card").dataset.phase !== "broken" ||
          document.querySelector(".quest-problem").textContent !== wanted,
        title,
        { timeout: 300_000, polling: 500 },
      );
      console.log(`ok   solved ${title}`);
    }
    await page.locator(".result-screen").waitFor({ timeout: 300_000 });
    await sleep(9000);
    await picture(`${name}-postmortem`);
    cost = free();
    await tap(page.locator(".result-button").getByText("Walk around"), "Walk around");
    await page.locator(".result-screen").waitFor({ state: "hidden" });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("crashloop.save")));
    if (!saved.story.done[name]) throw new Error("the result is not saved");
    console.log(`ok   ${name} is done, ${saved.story.done[name].seconds | 0} s on shift`);
  } catch (e) {
    failures.push(`${name}: ${e.message}`);
    console.log(`FAIL ${e.stack}`);
    console.log(JSON.stringify(await problemNow().catch(() => null)));
    if (await openTerminal().catch(() => false)) console.log(await screenText());
    await page.screenshot({ path: join(out, `${name}-failed.png`) }).catch(() => {});
  } finally {
    await page.context().close();
  }
}

const build = process.env.DIST ? { build: { outDir: resolve(process.env.DIST) } } : {};
const server = await preview({ root: process.cwd(), preview: { port: 0 }, ...build });
const browser = await launch();
try {
  for (const name of Object.keys(INCIDENTS))
    if (!only || only === name) await play(browser, server.resolvedUrls.local[0], name);
} finally {
  await browser.close();
  await server.close();
}
for (const [name, sum] of Object.entries(total)) {
  console.log(`${name}: ${JSON.stringify(sum)}`);
  const worst = commands
    .filter((c) => c.incident === name)
    .toSorted((a, b) => b.typed + b.swipes - (a.typed + a.swipes))
    .slice(0, 5);
  for (const c of worst) console.log(`  ${c.typed} typed, ${c.swipes} swipes: ${c.what}`);
}
if (failures.length > 0) {
  console.error(failures.slice(0, 10).join("\n"));
  process.exit(1);
}
