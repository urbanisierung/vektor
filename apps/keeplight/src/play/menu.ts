/** The harbour: tonight's lamps, the sets, sharing, settings, what an evening brought. */
import { isPhone, learned } from "@vektor/shell";
import { renderSVG } from "uqr";
import type { Tally } from "../cards/evening";
import type { Library, Settings } from "../cards/library";
import { LONG_LINK, toHash } from "../cards/link";
import type { CardSet } from "../cards/set";
import { islandsOf, ISLANDS } from "../cards/set";
import { button, copy, el, many } from "./dom";
import { createEditor } from "./editor";
import { GAME } from "./learn";

/** Longer links make a pattern too fine for a phone's camera. */
const MOST_IN_QR = 1500;

export interface MenuActs {
  /** Into the air: to tonight's lamps, if there are any. */
  fly(): void;
  /** On with the evening's flight, without questions. */
  linger(): void;
  /** Sets or places changed. `rising`: islands that are new come up before one's eyes. */
  changed(rising: boolean): void;
  settings(): void;
  learn(): void;
  /** The page with all keys. */
  keys(): void;
  /** Mean brightness of a set, and how many of its lamps call now. */
  state(set: CardSet): { glow: number; due: number; fresh: number };
  now(): number;
}

export interface Menu {
  readonly open: boolean;
  home(): void;
  close(): void;
  /** Somebody's set out of a link. */
  gift(set: CardSet): void;
  results(tally: Readonly<Tally>, tomorrow: number, more: boolean): void;
  ready(): void;
  back(): void;
}

const day = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  el("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const problem = (text: string): HTMLElement =>
  el("p", { cls: "problem", aria: { live: "assertive" } }, text);
const FULL = `The sea is full: it holds ${ISLANDS} islands of 40 cards. Let a set sleep first.`;

export function createMenu(root: HTMLElement, library: Library, acts: MenuActs): Menu {
  const panel = el("main", { cls: "harbour", hidden: true });
  root.append(panel);
  let ready = false;
  let level: "home" | "deeper" = "home";
  const show = (cls: string, ...nodes: (Node | string | null | false)[]): void => {
    panel.className = `harbour ${cls}`;
    panel.replaceChildren(...nodes.filter((n): n is Node | string => Boolean(n)));
    panel.hidden = false;
    panel.scrollTop = 0;
    level = cls === "home" ? "home" : "deeper";
  };

  const share = async (set: CardSet): Promise<void> => {
    const base = location.href.split("#")[0]!.split("?")[0]!;
    const link = base + (await toHash(set));
    const field = el("input", {
      type: "text",
      readOnly: true,
      value: link,
      aria: { label: "Link" },
    });
    const copied = button("Copy link", () => void copy(link, copied, field), "yes");
    const pictures = set.cards.some((c) => c.picture);
    const code = el("div", { cls: "qr" });
    if (link.length <= MOST_IN_QR) code.innerHTML = renderSVG(link, { ecc: "L", border: 2 });
    show(
      "share",
      el("h2", {}, `Share “${set.name}”`),
      el(
        "p",
        {},
        "All cards are inside the link itself. Whoever opens it gets a copy of the set. What you know stays with you.",
      ),
      el("div", { cls: "write" }, field, copied),
      typeof navigator.share === "function" &&
        button(
          "Send to…",
          () =>
            void navigator.share({ title: `${set.name} · Keeplight`, url: link }).catch(() => {}),
        ),
      code.innerHTML
        ? code
        : el("p", { cls: "note" }, "This set is too long for a QR code. Send the link."),
      pictures &&
        el("p", { cls: "note" }, "Pictures do not fit in a link. The set goes without them."),
      link.length > LONG_LINK &&
        el(
          "p",
          { cls: "note" },
          "This link is very long. Some messengers cut such links: try it once.",
        ),
      el("div", { cls: "bottom" }, button("Back", home, "quiet")),
    );
  };

  const edit = (set: CardSet | null): void => {
    show(
      "edit",
      createEditor(set, (made) => {
        if (!made) return home();
        if (!library.put(made)) return void panel.querySelector(".bottom")!.before(problem(FULL));
        void library.save();
        acts.changed(!set);
        home();
      }),
    );
  };

  const remove = (set: CardSet): void => {
    show(
      "ask",
      el("h2", {}, `Delete “${set.name}”?`),
      el(
        "p",
        {},
        `${many(set.cards.length, "card")} and everything that you know of them will be gone. To keep that, let the set sleep instead.`,
      ),
      el(
        "div",
        { cls: "bottom" },
        button(
          "Delete it",
          () => {
            library.remove(set.id);
            void library.save();
            acts.changed(false);
            home();
          },
          "danger",
        ),
        button("Keep it", home, "quiet"),
      ),
    );
  };

  const item = (set: CardSet): HTMLElement => {
    const { glow, due, fresh } = acts.state(set);
    const calls = set.asleep
      ? "asleep"
      : due
        ? `${many(due, "lamp")} ${due === 1 ? "calls" : "call"}`
        : fresh
          ? `${fresh} not lit yet`
          : "all lit";
    const bar = el("i");
    bar.style.transform = `scaleX(${glow.toFixed(3)})`;
    const days = set.exam
      ? Math.ceil((Date.parse(`${set.exam}T12:00:00`) - acts.now()) / 86_400_000)
      : -1;
    return el(
      "li",
      { cls: set.asleep ? "asleep" : "" },
      el(
        "div",
        { cls: "what" },
        el("b", {}, set.name),
        el("span", {}, `${many(set.cards.length, "card")}, ${calls}`),
        set.exam &&
          days >= 0 &&
          el("span", { cls: "exam" }, `Test ${days === 0 ? "today" : `on ${day(set.exam)}`}`),
      ),
      el("div", { cls: "glow", title: `${Math.round(glow * 100)} % remembered` }, bar),
      el(
        "div",
        { cls: "tools" },
        button("Change", () => edit(set), "quiet"),
        button("Share", () => void share(set), "quiet"),
        button(
          set.asleep ? "Wake" : "Let it sleep",
          () => {
            if (!library.wake(set.id, Boolean(set.asleep)))
              return void panel.querySelector(".sets")!.before(problem(FULL));
            void library.save();
            acts.changed(Boolean(set.asleep));
            home();
          },
          "quiet",
        ),
        button("Delete", () => remove(set), "quiet"),
      ),
    );
  };

  const settings = (): void => {
    const { settings: s } = library;
    const saved = (): void => {
      void library.save();
      acts.settings();
    };
    const volume = el("input", {
      type: "range",
      min: "0",
      max: "1",
      step: "0.05",
      value: String(s.volume),
      id: "volume",
      oninput() {
        s.volume = Number(volume.value);
        saved();
      },
    });
    const box = (key: "typing" | "invert", label: string): HTMLElement => {
      const input = el("input", { type: "checkbox", checked: s[key] });
      input.addEventListener("change", () => {
        s[key] = input.checked;
        saved();
      });
      return el("label", { cls: "check" }, input, label);
    };
    const tier = el(
      "select",
      { id: "tier" },
      ...(["auto", "low", "medium", "high", "ultra"] as const).map((t) =>
        el(
          "option",
          { value: t, selected: s.tier === t },
          t === "auto" ? "Automatic" : t[0]!.toUpperCase() + t.slice(1),
        ),
      ),
    );
    tier.addEventListener("change", () => {
      s.tier = tier.value as Settings["tier"];
      void library.save().then(() => location.reload());
    });
    const file = el("input", { type: "file", accept: ".json,application/json", hidden: true });
    const said = el("p", { cls: "note", aria: { live: "polite" } });
    file.addEventListener("change", async () => {
      const text = await file.files?.[0]?.text();
      if (text === undefined) return;
      const refused = library.fromFile(text);
      said.textContent =
        refused === null
          ? "This is no Keeplight backup."
          : refused
            ? `Joined with what was here. ${many(refused, "set")} found no room.`
            : "Joined with what was here.";
      void library.save();
      acts.changed(false);
      file.value = "";
    });
    show(
      "settings",
      el("h2", {}, "Settings"),
      el("label", { htmlFor: "volume" }, "Sound", volume),
      box("typing", "Let me write some of the answers"),
      box("invert", "Pull back to climb"),
      el("label", { htmlFor: "tier" }, "Picture quality (loads the page again)", tier),
      el("h3", {}, "Backup"),
      el(
        "p",
        {},
        "Your cards and what you know stay in this browser, on this device. Safari may clear them when you have not come for a week. A backup file keeps them, and takes them to another device.",
      ),
      el(
        "div",
        { cls: "tools" },
        button("Save a backup", () => {
          download(
            `keeplight-${new Date(acts.now()).toISOString().slice(0, 10)}.json`,
            library.toFile(acts.now()),
          );
          void library.save();
        }),
        button("Load a backup", () => file.click()),
        file,
      ),
      said,
      el("div", { cls: "bottom" }, button("Back", home, "quiet")),
    );
  };

  const home = (): void => {
    const states = library.sets.filter((s) => !s.asleep).map((s) => acts.state(s));
    const due = Math.min(
      20,
      states.reduce((n, s) => n + s.due, 0),
    );
    const fresh = Math.min(
      8,
      states.reduce((n, s) => n + s.fresh, 0),
    );
    const tonight = due
      ? `${many(due, "lamp")} ${due === 1 ? "calls" : "call"} tonight${fresh ? `, and ${fresh} new ${fresh === 1 ? "one waits" : "ones wait"}` : ""}.`
      : fresh
        ? `${many(fresh, "new lamp")} ${fresh === 1 ? "waits" : "wait"} for you tonight.`
        : library.sets.length
          ? "No lamp calls tonight. The sea is yours."
          : "The sea is dark. Bring it some cards.";
    const go = button(
      !ready ? "The sea is waking…" : due || fresh ? "Fly out" : "Fly for fun",
      acts.fly,
      "yes go",
    );
    go.disabled = !ready;
    const { backup } = library;
    show(
      "home",
      el("h1", {}, "Keeplight"),
      el(
        "p",
        { cls: "lead" },
        "Every card is a lamp. The more surely you know it, the brighter it burns.",
      ),
      el("p", { cls: "tonight-is" }, tonight),
      // Offered first until it was done once.
      el(
        "div",
        { cls: "bottom" },
        go,
        button("Learn to play", acts.learn, learned(GAME) ? "quiet" : "first"),
      ),
      !library.safe &&
        problem(
          "This browser does not let the page save anything. Save a backup before you close it.",
        ),
      backup.since > 120 &&
        el(
          "p",
          { cls: "note" },
          "You have learned a lot since your last backup. Settings has a button for a new one.",
        ),
      el(
        "div",
        { cls: "sets-head" },
        el("h2", {}, "Your islands"),
        button("New set", () => edit(null)),
      ),
      el("ul", { cls: "sets" }, ...library.sets.map(item)),
      el(
        "div",
        { cls: "bottom" },
        button("Settings", settings, "quiet"),
        button(isPhone() ? "Controls" : "Keys", acts.keys, "quiet"),
      ),
    );
    if (!panel.contains(document.activeElement)) go.focus({ preventScroll: true });
  };

  return {
    get open() {
      return !panel.hidden;
    },
    home,
    close() {
      panel.hidden = true;
    },
    back() {
      if (level === "deeper" && !panel.querySelector(".editor")) home();
    },
    ready() {
      ready = true;
      if (!panel.hidden && level === "home") home();
    },
    gift(set) {
      const mine = library.sets.find((s) => s.id === set.id);
      const room = library.islands + islandsOf(set.cards.length) <= ISLANDS || Boolean(mine);
      show(
        "gift",
        el("h2", {}, set.name),
        el("p", {}, `Somebody shares ${many(set.cards.length, "card")} with you.`),
        el(
          "ul",
          { cls: "preview" },
          ...set.cards
            .slice(0, 6)
            .map((c) => el("li", {}, el("b", {}, c.front), el("span", {}, c.back))),
        ),
        set.cards.length > 6 && el("p", { cls: "note" }, `and ${set.cards.length - 6} more`),
        Boolean(mine) &&
          el("p", {}, "You have this set already. It will be renewed, and what you know stays."),
        !room && problem(`${FULL} It comes asleep.`),
        el(
          "div",
          { cls: "bottom" },
          button(
            mine ? "Renew it" : "Add it to my sea",
            () => {
              if (!library.put(set)) library.put({ ...set, asleep: true });
              void library.save();
              acts.changed(true);
              home();
            },
            "yes",
          ),
          button("No, thank you", home, "quiet"),
        ),
      );
    },
    results(tally, tomorrow, more) {
      const lines = [
        tally.lit && `You lit ${many(tally.lit, "lamp")}.`,
        tally.fresh && `${tally.fresh} of them ${tally.fresh === 1 ? "is" : "are"} new.`,
        tally.asked && `From other evenings you still knew ${tally.right} of ${tally.asked}.`,
        tally.best > 2 && `Your longest run was ${tally.best}.`,
      ].filter((l): l is string => Boolean(l));
      show(
        "results",
        el("h2", {}, "All is lit"),
        ...lines.map((l) => el("p", {}, l)),
        el(
          "p",
          { cls: "note" },
          tomorrow
            ? `Tomorrow ${many(tomorrow, "lamp")} will call. Sleep helps more than another hour.`
            : "Nothing calls tomorrow. Sleep well.",
        ),
        el(
          "div",
          { cls: "bottom" },
          button("Fly a little longer", acts.linger, "yes"),
          more && button("Light more new lamps", acts.fly),
          button("To the harbour", home, "quiet"),
        ),
      );
    },
  };
}
