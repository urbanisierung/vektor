/** All pages of paper: the title, a call, a result, a break, the scrapbook, the map, what can be bought, the settings. */
import { isPhone, learned } from "@vektor/shell";
import { clockText, scoreOf, shareText, today } from "../core/day";
import type { Job, Run } from "../core/job";
import { type Kept, NAME, strokesOf } from "../core/keep";
import { buy, GOODS } from "../core/shop";
import { ORDERS } from "../core/side";
import { ACTS, actOf, JOBS, ringing } from "../core/story";
import { KINDS, kindOf, PAINTS, paint } from "../core/tuning";
import type { World } from "../core/world";
import { el } from "./dom";
import { face, stroke } from "./faces";
import { mapPage, type Pin } from "./map";
import { cap, hexOf, VOICES } from "./words";

export interface Menu {
  readonly open: boolean;
  /** The page that is open can be put away with Esc. */
  readonly light: boolean;
  home(): void;
  pause(): void;
  call(job: Job, take: () => void, later: () => void): void;
  won(run: Run, more: { opened: string[]; best: boolean; date?: string | undefined }): void;
  lost(run: Run): void;
  map(): void;
  finale(): void;
  close(): void;
}
interface Acts {
  readonly world: World;
  readonly chart: HTMLCanvasElement;
  mark: Pin | null;
  readonly inDay: boolean;
  play(): void;
  resume(): void;
  again(): void;
  giveUp(): void;
  replay(job: Job): void;
  day(): void;
  learn(): void;
  keys(): void;
  leave(): void;
  wipe(): void;
  changed(): void;
  pressed(): void;
}
type Child = Node | string | false | null | undefined;
const row = (...nodes: Child[]): HTMLElement => el("div", { cls: "row" }, ...nodes); // prettier-ignore

const spoken = (lines: Job["call"]): HTMLElement =>
  el(
    "div",
    { cls: "spoken" },
    ...lines.map(([who, text], i) => {
      // A name only when somebody else speaks.
      const p = el(
        "p",
        {},
        lines[i - 1]?.[0] !== who && VOICES[who].name && el("b", {}, VOICES[who].name),
        text,
      );
      p.style.setProperty("--who", VOICES[who].hex);
      return p;
    }),
  );
const strokes = (run: Run): HTMLElement =>
  el(
    "ul",
    { cls: "strokes" },
    ...["Done", run.job.strokes[0].text, run.job.strokes[1].text].map((text, i) =>
      el("li", { cls: run.strokes[i] ? "done" : "" }, stroke(run.strokes[i]!, i), text),
    ),
  );

export function createMenu(root: HTMLElement, kept: Kept, acts: Acts): Menu {
  const plate = el("div", { cls: "plate" });
  const all = el("div", { cls: "menu", hidden: true }, plate);
  root.append(all);
  let back = (): void => menu.home();
  let light = false;
  const button = (text: string, run: () => void, cls = "", off = false): HTMLButtonElement =>
    el("button", { type: "button", cls: `btn ${cls}`.trim(), disabled: off, onclick() { acts.pressed(); run(); } }, text); // prettier-ignore
  const show = (kind: string, ...nodes: Child[]): void => {
    plate.replaceChildren(...nodes.filter((n): n is Node | string => Boolean(n)));
    all.className = `menu ${kind}`;
    all.hidden = false;
    light = kind.includes("light");
    plate.scrollTop = 0;
    if (!isPhone()) plate.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true });
  };
  const range = (text: string, key: "sound" | "music"): HTMLElement =>
    el("label", { cls: "slider" }, text, el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(kept[key]), oninput(e) {
      kept[key] = Number((e.target as HTMLInputElement).value);
      acts.changed();
    } })); // prettier-ignore
  const tick = (text: string, says: string, key: "calm" | "compass"): HTMLElement =>
    el("label", { cls: "tick" }, el("input", { type: "checkbox", checked: kept[key], onchange(e) {
      kept[key] = (e.target as HTMLInputElement).checked;
      acts.changed();
    } }), el("span", {}, el("b", {}, text), says)); // prettier-ignore
  const settings = (): void =>
    show(
      "",
      el("h2", {}, "Settings"),
      range("Sound", "sound"),
      range("Radio", "music"),
      tick("Steer by pointing", "Keys and stick say where to on the map, not how to turn the wheel. Thumbs always do.", "compass"), // prettier-ignore
      tick("Quiet camera", "It keeps its height and does not shake.", "calm"),
      row(
        button("Done", () => back(), "main"),
        button("Start all over", wiping, "quiet"),
      ),
    );
  const wiping = (): void =>
    show(
      "",
      el("h2", {}, "Start all over?"),
      el("p", {}, `${Object.keys(kept.jobs).length} jobs, ${kept.city.money} florins and everything else would be painted over. Grey.`), // prettier-ignore
      row(button("Keep it", settings, "main"), button("Paint it over", acts.wipe)),
    );
  const shop = (): void => {
    const w = acts.world;
    show(
      "wide",
      el("h2", {}, "Things that help", el("small", {}, `${w.money} florins`)),
      el(
        "ul",
        { cls: "goods" },
        ...GOODS.map((g) =>
          el(
            "li",
            { cls: w.owned[g.id] ? "has" : "" },
            el("div", {}, el("b", {}, g.name), el("span", {}, g.says)),
            w.owned[g.id]
              ? el("em", {}, "Yours")
              : button(`${g.price} florins`, () => {
                  if (buy(w, g.id)) acts.changed();
                  shop();
                }, "small", w.money < g.price), // prettier-ignore
          ),
        ),
      ),
      row(button("Done", () => back(), "main")),
    );
  };
  const book = (): void => {
    const w = acts.world;
    let marks = 0;
    for (const n of Object.values(kept.jobs)) marks += strokesOf(n);
    const list = JOBS.map((job) => {
      const n = kept.jobs[job.id] ?? 0;
      const open = n > 0 || (w.done.size >= ACTS[actOf(job)]! && ringing(w.done).includes(job));
      return el(
        "li",
        { cls: n ? "done" : open ? "open" : "shut" },
        el("i", { cls: "who" }),
        el("b", {}, open ? job.title : "Not yet"),
        n > 0 && el("span", { cls: "small-strokes", aria: { label: `${strokesOf(n)} of 3 strokes` } }, stroke(true, 0), stroke((n & 2) > 0, 1), stroke((n & 4) > 0, 2)), // prettier-ignore
        n > 0 && !acts.inDay && button("Again", () => acts.replay(job), "small quiet"),
        n === 0 && open && el("span", {}, w.city.place(job.phone).name.replace("Phone, ", "Rings at: ")), // prettier-ignore
      );
    });
    for (const [i, li] of list.entries()) li.style.setProperty("--who", VOICES[JOBS[i]!.giver].hex);
    show(
      "wide",
      el("h2", {}, "The scrapbook", el("small", {}, `${marks} of ${JOBS.length * 3} strokes`)),
      el("ul", { cls: "jobs" }, ...list),
      el("h3", {}, "Wanted at the docks", el("small", {}, "Bring them under the crane on Long Quay. Cannon paint is half price.")), // prettier-ignore
      el(
        "ul",
        { cls: "orders" },
        ...ORDERS.map((o, i) => {
          const dot = el("i", { cls: "dot" });
          dot.style.background = hexOf(PAINTS[paint(o.paint)]!.hex);
          return el("li", { cls: w.shipped.has(i) ? "done" : "" }, dot, `${cap(o.paint)} ${KINDS[kindOf(o.kind)]!.says}`, el("em", {}, w.shipped.has(i) ? "shipped" : String(o.pay))); // prettier-ignore
        }),
      ),
      el("h3", {}, "Around town"),
      el(
        "p",
        { cls: "facts" },
        `Faded pictures brought back: ${w.restored.size} of ${w.city.murals.length}. Boards jumped: ${w.jumped.size} of ${w.city.ramps.length}${w.farthest > 0 ? `, the furthest ${w.farthest.toFixed(1)} metres` : ""}. Shaken off: ${w.stats.escapes}. Caught: ${w.stats.caught}. Innocent drivers stopped in your place: ${w.stats.wrong}.`, // prettier-ignore
      ),
      row(button("Done", () => back(), "main")),
    );
  };

  const menu: Menu = {
    get open() {
      return !all.hidden;
    },
    get light() {
      return light;
    },
    home() {
      back = menu.home;
      const best = kept.days[today()];
      const n = Object.keys(kept.jobs).length;
      show(
        "home",
        el("h1", { aria: { label: "Hue and Cry" } }, el("span", {}, "Hue"), el("i", {}, "and"), el("span", {}, "Cry")), // prettier-ignore
        el("p", { cls: "lead" }, "The police do not know who you are. They only know what somebody saw."), // prettier-ignore
        row(
          button(n || kept.taught ? "Go on" : "Play", acts.play, "main"),
          n > 0 && el("span", { cls: "says" }, `${n} of ${JOBS.length} jobs`),
        ),
        row(button("Learn to play", acts.learn, learned(NAME) ? "quiet" : "")),
        row(
          button("Errand of the day", acts.day),
          el("span", { cls: "says" }, best === undefined ? "The same for everybody until midnight" : `Your best today: ${clockText(best)}`), // prettier-ignore
        ),
        row(button("Scrapbook", book, "quiet"), button("Things that help", shop, "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet")), // prettier-ignore
      );
    },
    pause() {
      back = menu.pause;
      const { run } = acts.world;
      const job = run && !run.job.side ? run.job : null;
      show(
        "light",
        el("h2", {}, job ? job.title : "Behind a newspaper"),
        el(
          "p",
          { cls: "says" },
          job ? run!.at.text : "Nobody looks behind a newspaper. The town waits.",
        ),
        row(button("Go on", acts.resume, "main"), job && button("Begin it again", acts.again), job && button(acts.inDay ? "Leave it" : "Give it up", acts.giveUp)), // prettier-ignore
        row(button("Map", menu.map), !acts.inDay && button("Things that help", shop), !acts.inDay && button("Scrapbook", book)), // prettier-ignore
        row(button("Learn to play", acts.learn, "quiet"), button("Keys", acts.keys, "quiet"), button("Settings", settings, "quiet"), button("To the title", acts.leave, "quiet")), // prettier-ignore
      );
    },
    call(job, take, later) {
      back = () => menu.call(job, take, later);
      const { giver } = job;
      show(
        "call",
        face(giver),
        el("h2", {}, job.title, el("small", {}, job.id === "day" ? "Errand of the day" : `${VOICES[giver].name} is on the line`)), // prettier-ignore
        spoken(job.call),
        el("ul", { cls: "aims" }, el("li", {}, job.strokes[0].text), el("li", {}, job.strokes[1].text)), // prettier-ignore
        row(button("I'm on my way", take, "main"), button("Not now", later, "quiet")),
      );
    },
    won(run, { opened, best, date }) {
      back = () => menu.won(run, { opened, best, date });
      const said = el("p", { cls: "says", aria: { live: "polite" } });
      const share = async (): Promise<void> => {
        const text = shareText(date!, run);
        try {
          if (isPhone() && navigator.share)
            await navigator.share({ text, url: location.origin + location.pathname }); // prettier-ignore
          else {
            await navigator.clipboard.writeText(`${text}\n${location.origin}${location.pathname}`);
            said.textContent = "Copied.";
          }
        } catch (e) {
          if ((e as Error).name !== "AbortError") said.textContent = text;
        }
      };
      const last = run.job.after.at(-1)?.[0] ?? run.job.giver;
      show(
        "call won",
        face(last === "vane" ? "ottilie" : last),
        el("h2", {}, run.job.title, el("small", {}, date ? `${clockText(run.time / 60)} on the clock, ${run.statements} ${run.statements === 1 ? "description" : "descriptions"}: ${clockText(scoreOf(run))}${best ? ". Your best today" : ""}` : `${clockText(run.time / 60)}, ${run.statements === 0 ? "and nobody saw a thing" : `${run.statements} ${run.statements === 1 ? "description" : "descriptions"} of you`}`)), // prettier-ignore
        strokes(run),
        spoken(run.job.after),
        ...opened.map((t) => el("p", { cls: "opened" }, t)),
        date
          ? row(button("Once more", acts.again, "main"), button("Tell a friend", () => void share()), button("Done", acts.leave, "quiet")) // prettier-ignore
          : row(button("Into town", acts.resume, "main"), button("Once more", acts.again, "quiet")),
        said,
      );
    },
    lost(run) {
      back = () => menu.lost(run);
      show(
        "call lost",
        face(run.job.giver),
        el("h2", {}, "It happens", el("small", {}, run.job.title)),
        el("p", { cls: "reason" }, run.reason),
        el("p", { cls: "says" }, acts.world.mercy === 3 ? "Bruno has sent the police a cake. Their hands will be a little slower now." : HINTS[run.time % HINTS.length]!), // prettier-ignore
        row(button("Once more", acts.again, "main"), button("Another time", acts.giveUp, "quiet")),
      );
    },
    map() {
      const before = back;
      show(
        "chart light",
        mapPage(acts.world, acts.chart, acts.mark, (pin) => {
          acts.mark = pin;
          acts.pressed();
        }),
        el(
          "aside",
          {},
          el("h2", {}, "Palmouth", el("small", {}, "as the tourist office sees it")),
          el(
            "ul",
            { cls: "legend" },
            el("li", {}, el("i", { cls: "pin spray" }), "Sprayer"),
            el("li", {}, el("i", { cls: "pin wash" }), "Car wash"),
            el("li", {}, el("i", { cls: "pin coat" }), "Coats"),
            el("li", {}, el("i", { cls: "pin rings" }), "It rings"),
            el("li", {}, el("i", { cls: "pin ramp" }), "Board to jump"),
            el("li", {}, el("i", { cls: "pin sight" }), "Worth a visit"),
          ),
          row(button("Close", acts.resume, "main")),
        ),
      );
      back = before;
    },
    finale() {
      const w = acts.world;
      show(
        "wide",
        el("h2", {}, "Nobody in particular"),
        el("p", {}, "The light of the old lens goes over the town all night, red, then green, then a blue for which Bruno has no name. In the morning nobody can find the grey any more. Nobody looks very hard."), // prettier-ignore
        el("p", {}, `${w.stats.seen} times somebody has described you, and ${w.stats.escapes} times it was somebody else by then.`), // prettier-ignore
        el("p", { cls: "says" }, "The town stays open: faded pictures, boards, the list of the docks, and every job once more for its strokes."), // prettier-ignore
        row(button("Stay a while", acts.resume, "main"), button("Scrapbook", book, "quiet")),
      );
    },
    close() {
      all.hidden = true;
      light = false;
    },
  };
  return menu;
}
const HINTS = [
  "What is on the slip counts, nothing else. Change one thing for certain, and it is not you.",
  "A colour that nobody saw you put on is worth two that they did.",
  "Under a roof the helicopter knows nothing.",
  "Paint on a windscreen behind you buys five seconds.",
  "Paint another car like yours. They will follow whichever they see first.",
  "Drive like everybody else. Nobody describes everybody else.",
  "A call from any telephone sends them to the other end of the town.",
] as const;
