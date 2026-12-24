/** The work phone: the messenger "Crumbs", the pager, and what is heard from them outside the panel. */
import type { CharacterId } from "@vektor/incidents";
import { el } from "../dom";
import { rich } from "../rich";
import type { SoundName } from "../sound/names";
import type { Content } from "../story/content";
import type { Deed, Said, StoryView } from "../story/view";
import { avatar } from "./avatar";
import {
  chatOf,
  clockText,
  createAlarm,
  grouped,
  keep,
  type Message,
  newBroadcast,
  peopleOrder,
  readingTime,
  replies,
  restingTab,
  unreadIn,
} from "./model";
import "./phone.css";

export interface Phone {
  readonly element: HTMLElement;
  /** Over the world, top right: new messages while walking. */
  readonly toasts: HTMLElement;
  /** Subtitles of calls and of the speaker. */
  readonly calls: HTMLElement;
  readonly unread: number;
  /** The pager rings until acknowledged. */
  readonly ringing: boolean;
  acknowledge(): void;
  take(said: Said): void;
  /** Seconds since midnight. */
  time(clock: number): void;
  typing(who: CharacterId, on: boolean): void;
  update(view: StoryView): void;
  shown(visible: boolean): void;
  /** The chat with this person. */
  turnTo(who: CharacterId): void;
}

const CHANNELS = ["incidents", "general", "random"];
const TOPICS: Record<string, string> = {
  incidents: "Panic, but in threads",
  general: "Fridge announcements and reorgs",
  random: "Where the work gets done",
};

const button = (className: string, ...children: (Node | string)[]): HTMLButtonElement => {
  const node = el("button", className, ...children);
  node.type = "button";
  return node;
};

/** New children, with the keyboard focus on the same thing as before. */
function redraw(box: HTMLElement, ...children: Node[]): void {
  const focused = document.activeElement;
  const key =
    focused instanceof HTMLElement && box.contains(focused) ? focused.dataset["key"] : undefined;
  box.replaceChildren(...children);
  if (key)
    box.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus({
      preventScroll: true,
    });
}

const badge = (count: number): HTMLElement => {
  const node = el("span", "phone-badge", count > 99 ? "99+" : String(count));
  node.hidden = count === 0;
  return node;
};

const pagerIcon = (): HTMLElement => el("span", "phone-toast-pager", "!!");

export function createPhone(
  content: Content,
  out: { deed(deed: Deed): void; sound(name: SoundName): void; open(): void },
): Phone {
  const messages: Message[] = [];
  const read = new Map<string, number>();
  const channels = new Set(CHANNELS);
  const typists = new Set<CharacterId>();
  let talks: StoryView["talks"] = [];
  let talksKey = "[]";
  let offer: string | null = null;
  let dismissed: string | null = null;
  let tab: "crumbs" | "pager" = "crumbs";
  let chat: string | null = null;
  let visible = false;
  let pages = 0;
  let alert = "";
  let clock = 3 * 3600 + 7 * 60;
  const lastHeard: { call?: number; speaker?: number } = {};

  const nameOf = (id: CharacterId): string =>
    id === "you" ? "You" : (content.characters.get(id)?.name ?? id);
  const face = (id: CharacterId): SVGElement => {
    const node = avatar(id, nameOf(id));
    if (/deactivated/i.test(content.characters.get(id)?.status ?? ""))
      node.classList.add("phone-gone");
    return node;
  };
  const titleOf = (id: string): string => (id.startsWith("#") ? id : nameOf(id.slice(1)));
  const readUpTo = (id: string): number => read.get(id) ?? 0;
  const unread = (): number =>
    [...new Set(messages.map((m) => m.chat))].reduce(
      (sum, id) => sum + unreadIn(messages, id, readUpTo(id)),
      0,
    );

  // The frame.
  const time = el("span", "phone-time", clockText(clock));
  const heading = el("div", "phone-heading");
  const list = el("div", "phone-view phone-list");
  const rows = el("div", "phone-rows");
  const dots = el("p", "phone-typing");
  dots.setAttribute("role", "status");
  const thread = el("div", "phone-view phone-chat", rows);
  const offerBox = el("div", "phone-offer");
  const lcd = el("div", "phone-lcd");
  lcd.setAttribute("role", "status");
  const ack = button("phone-ack", "ACK");
  ack.setAttribute("aria-label", "Acknowledge the pager");
  const log = el("ol", "phone-log");
  const pager = el(
    "div",
    "phone-view phone-pager",
    offerBox,
    el(
      "div",
      "phone-beeper",
      el("p", "phone-brand", "PageMaster 3000"),
      lcd,
      el("div", "phone-beeper-keys", el("span", "phone-grill"), ack),
    ),
    el("h3", "phone-section", "Heard so far"),
    log,
  );
  const answers = el("div", "phone-answers");
  const tabButton = (id: typeof tab, label: string): HTMLButtonElement => {
    const node = button("phone-tab", el("span", "", label), badge(0));
    node.addEventListener("click", () => {
      if (tab === id && id === "crumbs") chat = null;
      tab = id;
      renderAll();
    });
    return node;
  };
  const crumbsTab = tabButton("crumbs", "Crumbs");
  const pagerTab = tabButton("pager", "Pager");
  const battery = el("span", "phone-battery", "7%");
  battery.title = "It has been 7% since the reorg.";
  const nav = el("nav", "phone-tabs", crumbsTab, pagerTab);
  const element = el(
    "section",
    "phone",
    el(
      "div",
      "phone-screen",
      el("div", "phone-status", el("span", "phone-carrier", "Hyperloaf Mobile ▂▁▁"), time, battery),
      heading,
      list,
      thread,
      pager,
      dots,
      answers,
      nav,
    ),
    el("p", "phone-sticker", "PROPERTY OF HYPERLOAF · ASSET 0042 · DO NOT DROP (AGAIN)"),
  );
  element.setAttribute("aria-label", "Work phone");
  const toasts = el("div", "phone-toasts");
  toasts.setAttribute("aria-live", "polite");
  const calls = el("div", "phone-calls");
  calls.setAttribute("aria-live", "polite");

  // Toasts and subtitles.
  const toast = (
    kind: string,
    from: Node,
    title: string,
    text: string,
    go: () => void,
  ): HTMLElement => {
    const node = button(
      `phone-toast phone-toast-${kind}`,
      from,
      el("span", "phone-toast-title", title),
      el("span", "phone-toast-text", ...rich(text)),
    );
    let taken = false;
    const take = (): void => {
      if (taken) return;
      taken = true;
      node.remove();
      go();
      renderAll();
      out.open();
    };
    node.addEventListener("click", take);
    // A thumb may be on the stick, and iOS sends no click for a second finger.
    node.addEventListener("pointerup", (event) => {
      if (event.pointerType === "touch") take();
    });
    // No late click on what opens underneath.
    node.addEventListener("touchend", (event) => event.preventDefault());
    toasts.append(node);
    while (toasts.children.length > 3) toasts.firstElementChild?.remove();
    setTimeout(() => node.remove(), 6000);
    return node;
  };
  const toPager = (): void => {
    tab = "pager";
  };

  const subtitle = (said: Said): void => {
    const node = el(
      "div",
      `phone-subtitle phone-subtitle-${said.via}`,
      face(said.who),
      el(
        "p",
        "",
        el(
          "span",
          "phone-subtitle-who",
          `${nameOf(said.who)} · ${said.via === "call" ? "on the phone" : "over the speakers"}`,
        ),
        el("span", "", ...rich(said.text)),
      ),
    );
    calls.append(node);
    while (calls.children.length > 2) calls.firstElementChild?.remove();
    setTimeout(() => node.remove(), readingTime(said.text));
  };

  // The pager.
  const alarm = createAlarm(() => out.sound("pager"));
  const offered = () =>
    offer !== null && offer !== dismissed
      ? content.incidents.find((i) => i.id === offer)
      : undefined;

  const acknowledge = (): void => {
    alarm.stop();
    if (pages === 0) return;
    pages = 0;
    out.sound("button");
    renderPager();
    renderTabs();
  };
  ack.addEventListener("click", acknowledge);

  const renderOffer = (): void => {
    const incident = offered();
    if (!incident) {
      redraw(
        offerBox,
        ...(offer !== null && offer === dismissed
          ? [el("p", "phone-snore", "You are very asleep. Snore convincingly.")]
          : []),
      );
      return;
    }
    const take = button("phone-take", "Take it");
    take.dataset["key"] = "take";
    take.addEventListener("click", () => {
      acknowledge();
      out.deed({ type: "choose", incident: incident.id });
    });
    const sleep = button("phone-sleep", "Pretend to be asleep");
    sleep.dataset["key"] = "sleep";
    sleep.addEventListener("click", () => {
      dismissed = incident.id;
      toasts.querySelector(".phone-toast-offer")?.remove();
      renderOffer();
    });
    redraw(
      offerBox,
      el("p", "phone-offer-kicker", "Somebody has to take this"),
      el("h3", "", incident.title),
      el("p", "", ...rich(incident.tagline)),
      el("div", "phone-offer-buttons", take, sleep),
    );
  };

  const renderPager = (): void => {
    lcd.classList.toggle("phone-lcd-ringing", pages > 0);
    lcd.replaceChildren(
      el("span", "phone-lcd-count", pages ? `${pages} UNACKNOWLEDGED` : "0 PAGES. SUSPICIOUS."),
      el("span", "phone-lcd-text", ...rich(alert || "Enjoy it while it lasts.")),
    );
    ack.disabled = pages === 0;
  };

  const record = (said: Said): void => {
    const item = el(
      "li",
      `phone-log-${said.via}`,
      el("span", "phone-log-meta", `${clockText(said.clock)} · ${said.via} · ${nameOf(said.who)}`),
      el("span", "", ...rich(said.text)),
    );
    log.prepend(item);
    while (log.children.length > 100) log.lastElementChild?.remove();
  };

  // The messenger.
  const row = (id: string, icon: Node, name: string, ...lines: Node[]): HTMLButtonElement => {
    const node = button(
      "phone-row",
      icon,
      el("span", "phone-row-words", el("span", "phone-row-name", name), ...lines),
      badge(unreadIn(messages, id, readUpTo(id))),
    );
    node.dataset["key"] = id;
    node.addEventListener("click", () => {
      chat = id;
      renderAll();
      heading.querySelector<HTMLElement>("button")?.focus();
    });
    return node;
  };

  const renderList = (): void => {
    const latest = new Map(messages.map((m) => [m.chat, m.n]));
    const people = peopleOrder([...content.characters.keys()], (id) => ({
      matters: replies(talks, id).matters,
      unread: unreadIn(messages, `@${id}`, readUpTo(`@${id}`)),
      latest: latest.get(`@${id}`) ?? 0,
    }));
    redraw(
      list,
      el("h3", "phone-section", "Channels"),
      ...[...channels].map((channel) => {
        const last = messages.findLast((m) => m.chat === `#${channel}`);
        return row(
          `#${channel}`,
          el("span", "phone-hash", "#"),
          channel,
          el(
            "span",
            "phone-row-sub",
            last ? `${nameOf(last.who)}: ${last.text}` : (TOPICS[channel] ?? "Nobody knows why"),
          ),
        );
      }),
      el("h3", "phone-section", "People"),
      ...people.map((id) => {
        const person = content.characters.get(id);
        const node = row(
          `@${id}`,
          face(id),
          nameOf(id),
          el("span", "phone-row-sub", person?.title ?? ""),
          el("span", "phone-row-sub phone-row-status", person?.status ?? ""),
        );
        if (replies(talks, id).matters) {
          node.classList.add("phone-row-matters");
          node.querySelector(".phone-row-name")?.append(el("span", "phone-mark", "needs you"));
        }
        return node;
      }),
    );
  };

  const renderHeading = (): void => {
    if (tab === "pager") return redraw(heading, el("h2", "", "Pager duty"));
    if (chat === null) return redraw(heading, el("h2", "", "Crumbs"));
    const back = button("phone-back", "←");
    back.setAttribute("aria-label", "Back to all chats");
    back.dataset["key"] = "back";
    back.addEventListener("click", () => {
      const left = chat;
      chat = null;
      renderAll();
      list.querySelector<HTMLElement>(`[data-key="${CSS.escape(left ?? "")}"]`)?.focus();
    });
    const id = chat.slice(1);
    const sub = chat.startsWith("#")
      ? (TOPICS[id] ?? "Nobody knows why")
      : (content.characters.get(id)?.status ?? "");
    redraw(
      heading,
      back,
      el("div", "", el("h2", "", titleOf(chat)), el("p", "phone-row-sub", sub)),
    );
  };

  /** The chat that `rows` shows, and whether it follows the newest line. */
  let drawn: string | null = null;
  let stick = true;
  thread.addEventListener("scroll", () => {
    if (thread.clientHeight)
      stick = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 40;
  });
  const follow = (): void => {
    if (stick) thread.scrollTop = thread.scrollHeight;
  };

  const messageRow = (line: Message, before: Message | undefined): HTMLElement => {
    const joined = grouped(before, line);
    const node = el("div", `phone-message${line.mine ? " phone-mine" : ""}`);
    node.dataset["n"] = String(line.n);
    if (!joined) {
      node.classList.add("phone-first");
      if (!line.mine) node.append(face(line.who));
      node.append(
        el("p", "phone-meta", el("strong", "", nameOf(line.who)), ` ${clockText(line.clock)}`),
      );
    }
    node.append(el("p", "phone-bubble", ...rich(line.text)));
    return node;
  };

  const renderChat = (): void => {
    if (drawn !== chat) {
      drawn = chat;
      stick = true;
      rows.replaceChildren();
    }
    const lines = messages.filter((m) => m.chat === chat);
    const first = lines[0]?.n ?? Infinity;
    rows.querySelector(".phone-hello")?.remove();
    while (
      rows.firstElementChild &&
      Number((rows.firstElementChild as HTMLElement).dataset["n"]) < first
    )
      rows.firstElementChild.remove();
    const last = Number((rows.lastElementChild as HTMLElement | null)?.dataset["n"] ?? 0);
    lines.forEach((line, i) => {
      if (line.n > last) rows.append(messageRow(line, lines[i - 1]));
    });
    if (!lines.length && chat)
      rows.append(el("p", "phone-hello", "No messages. Enjoy this rare and precious silence."));
    follow();
  };

  let answersKey = "";
  const renderAnswers = (): void => {
    const who = tab === "crumbs" && chat?.startsWith("@") ? chat.slice(1) : null;
    const found = who ? replies(talks, who) : null;
    const key = JSON.stringify([who, found]);
    if (key === answersKey) return;
    answersKey = key;
    answers.hidden = !found || (!found.options.length && !found.thinking);
    redraw(
      answers,
      ...(found?.thinking
        ? [el("p", "phone-thinking", `${nameOf(who ?? "")} is thinking about it`)]
        : (found?.options ?? []).map((option, i) => {
            const node = button("phone-answer");
            if (i < 9) node.append(el("kbd", "", String(i + 1)));
            node.append(el("span", "", ...rich(option.say)));
            node.dataset["key"] = `${option.talk}/${option.id}`;
            node.addEventListener("click", () =>
              out.deed({ type: "say", talk: option.talk, option: option.id }),
            );
            return node;
          })),
    );
    follow();
  };

  const renderTyping = (): void => {
    const who = [...typists].filter(
      (id) => tab === "crumbs" && (chat === `@${id}` || chat === "#incidents"),
    );
    const text = who.length
      ? `${who.map(nameOf).join(" and ")} ${who.length > 1 ? "are" : "is"} typing`
      : "";
    dots.hidden = !text;
    if (dots.dataset["text"] === text) return;
    dots.dataset["text"] = text;
    dots.replaceChildren(text, el("i"), el("i"), el("i"));
    follow();
  };

  const renderTabs = (): void => {
    for (const [node, id, count] of [
      [crumbsTab, "crumbs", unread()],
      [pagerTab, "pager", pages],
    ] as const) {
      node.setAttribute("aria-pressed", String(tab === id));
      node.lastElementChild?.replaceWith(badge(count));
    }
  };

  function renderAll(): void {
    if (visible && tab === "crumbs" && chat) read.set(chat, messages.at(-1)?.n ?? 0);
    list.hidden = tab !== "crumbs" || chat !== null;
    thread.hidden = tab !== "crumbs" || chat === null;
    pager.hidden = tab !== "pager";
    renderHeading();
    if (!list.hidden) renderList();
    if (!thread.hidden) renderChat();
    renderAnswers();
    renderTyping();
    renderTabs();
  }

  document.addEventListener("keydown", (event) => {
    if (!visible || tab !== "crumbs" || !chat?.startsWith("@")) return;
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const focused = document.activeElement;
    if (
      focused instanceof HTMLElement &&
      (focused.isContentEditable || focused.matches("input, textarea, select"))
    )
      return;
    const chosen = /^[1-9]$/.test(event.key)
      ? replies(talks, chat.slice(1)).options[Number(event.key) - 1]
      : undefined;
    if (!chosen) return;
    event.preventDefault();
    out.deed({ type: "say", talk: chosen.talk, option: chosen.id });
  });

  renderPager();
  renderOffer();
  renderAll();

  return {
    element,
    toasts,
    calls,
    get unread() {
      return unread();
    },
    get ringing() {
      return pages > 0;
    },
    acknowledge,
    time(now) {
      clock = now;
      const text = clockText(clock);
      if (time.textContent !== text) time.textContent = text;
    },
    turnTo(who) {
      tab = "crumbs";
      chat = `@${who}`;
      renderAll();
    },
    take(said) {
      typists.delete(said.who);
      if (said.via === "page") {
        pages += 1;
        alert = said.text;
        record(said);
        renderPager();
        alarm.start();
        if (!visible) {
          tab = restingTab(offered() !== undefined);
          toast("page", pagerIcon(), `PAGE · ${nameOf(said.who)}`, said.text, toPager);
        }
      } else if (said.via === "call" || said.via === "speaker") {
        const now = performance.now();
        if (newBroadcast(lastHeard[said.via], now)) {
          if (said.via === "speaker") out.sound("speaker");
          else {
            out.sound("ring");
            setTimeout(() => out.sound("pickup"), 900);
          }
        }
        lastHeard[said.via] = now;
        record(said);
        subtitle(said);
      }
      const id = chatOf(said);
      if (id !== null) {
        if (id.startsWith("#")) channels.add(id.slice(1));
        keep<Message>(messages, { ...said, chat: id });
        out.sound(said.mine ? "sent" : "message");
        if (!said.mine && !visible) {
          const title = id.startsWith("#") ? `${nameOf(said.who)} in ${id}` : nameOf(said.who);
          toast("chat", face(said.who), title, said.text, () => {
            tab = "crumbs";
            chat = id;
          });
        }
      }
      renderAll();
    },
    typing(who, on) {
      if (on === typists.has(who)) return;
      if (on) typists.add(who);
      else typists.delete(who);
      renderTyping();
    },
    update(view) {
      const key = JSON.stringify(view.talks);
      if (key !== talksKey) {
        talksKey = key;
        talks = view.talks;
        if (!list.hidden) renderList();
        renderAnswers();
      }
      if (view.offer === offer) return;
      offer = view.offer;
      if (offer === null) {
        dismissed = null;
        tab = restingTab(false);
      }
      toasts.querySelector(".phone-toast-offer")?.remove();
      renderOffer();
      const incident = offered();
      if (!incident) return renderAll();
      if (!pages) out.sound("pager");
      // Unless somebody is in the middle of a talk.
      if (!visible || !chat) toPager();
      if (!visible) {
        toast("offer", pagerIcon(), incident.title, incident.tagline, toPager);
      }
      renderAll();
    },
    shown(now) {
      visible = now;
      if (!now) return;
      toasts.replaceChildren();
      renderAll();
    },
  };
}
