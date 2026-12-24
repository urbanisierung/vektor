/** The DOM of the story (story.css). Content is set as text only; no logic here. */
import "./story.css";

export interface JournalPage {
  title: string;
  lines: readonly string[];
  done: boolean;
}

/** Each shows what it is given; null or "" hides it. */
export interface StoryWindow {
  talk(who: string | null, text?: string, choices?: readonly string[]): void;
  /** Moves the focus to the choice with this index. */
  pick(choice: number): void;
  note(title: string | null, say?: readonly string[]): void;
  journal(pages: readonly JournalPage[] | null): void;
  ending(who: string | null, text?: string): void;
  voice(who: string | null, text?: string): void;
  notice(name: string | null, line?: string, count?: string): void;
  prompt(text: string): void;
}

export interface WindowEvents {
  next(choice?: number): void;
  /** A choice got the focus. */
  pick(choice: number): void;
  leave(): void;
}

/** The plate under a button must not also take the click. */
function clickable(el: HTMLElement, f: () => void): void {
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    f();
  });
}

export function createWindow(
  host: HTMLElement,
  on: WindowEvents,
  doc: Document = document,
): StoryWindow {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") => {
    const el = doc.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };
  const hidden = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) => {
    const el = make(tag, className);
    el.hidden = true;
    return el;
  };
  const root = make("div", "story");
  // Always in the page, so that screen readers notice what is put into it.
  const live = make("p", "story-live");
  live.setAttribute("aria-live", "polite");
  const say = (who: string, text: string) => (live.textContent = who ? `${who}: ${text}` : text);

  /** A plate with a name above a line; "" as the name is what Tam sees. */
  const speech = (className: string) => {
    const box = hidden("div", className);
    const name = make("b", "story-who");
    const text = make("p", "story-text");
    box.append(name, text);
    const show = (who: string | null, line = "") => {
      box.hidden = who === null;
      if (who === null) return;
      name.textContent = who;
      name.hidden = who === "";
      text.className = who ? "story-text" : "story-text seen";
      text.textContent = line;
      say(who, line);
    };
    return { box, show };
  };

  const notice = hidden("div", "story-notice");
  const prompt = hidden("p", "story-prompt");
  const promptText = make("span");
  prompt.append(make("kbd", "", "E"), promptText);
  const voice = speech("story-voice");
  const talk = speech("story-talk");
  const choices = make("div", "story-choices");
  talk.box.append(choices);
  clickable(talk.box, () => on.next());
  const ending = speech("story-ending");
  clickable(ending.box, () => on.next());

  const sheet = (className: string, label: string, close: () => void) => {
    const box = hidden("section", `story-sheet ${className}`);
    const body = make("div", "story-body");
    body.setAttribute("tabindex", "0");
    const button = make("button", "story-close", label);
    button.setAttribute("type", "button");
    clickable(button, close);
    box.append(body, button);
    return { box, body };
  };
  const note = sheet("story-note", "Close", () => on.leave());
  const journal = sheet("story-journal", "Close journal", () => on.leave());

  let buttons: HTMLButtonElement[] = [];
  root.append(notice, note.box, journal.box, prompt, voice.box, talk.box, ending.box, live);
  host.append(root);

  return {
    talk(who, text, list = []) {
      talk.show(who, text);
      buttons = list.map((label, i) => {
        const b = make("button", "story-choice", label);
        b.setAttribute("type", "button");
        clickable(b, () => on.next(i));
        b.addEventListener("focus", () => on.pick(i));
        return b;
      });
      choices.replaceChildren(...buttons);
      buttons[0]?.focus();
    },
    pick: (i) => buttons[i]?.focus(),
    note(title, lines = []) {
      note.box.hidden = title === null;
      if (title === null) return;
      note.body.replaceChildren(make("h2", "", title), ...lines.map((l) => make("p", "", l)));
      note.body.scrollTop = 0;
      note.body.focus();
      say("", [title, ...lines].join(" "));
    },
    journal(pages) {
      journal.box.hidden = pages === null;
      if (pages === null) return journal.body.blur();
      const list = pages.map((page) => {
        const part = make("div", page.done ? "done" : "");
        part.append(make("h3", "", page.title), ...page.lines.map((l) => make("p", "", l)));
        return part;
      });
      if (list.length === 0) list.push(make("div", "", "Nothing yet."));
      journal.body.replaceChildren(make("h2", "", "Journal"), ...list);
      journal.body.focus();
    },
    ending: ending.show,
    voice: voice.show,
    notice(name, line = "", count = "") {
      notice.hidden = name === null;
      if (name === null) return;
      notice.replaceChildren(make("b", "", name), make("p", "", line), make("small", "", count));
      say("", `${name}. ${line} ${count}`);
    },
    prompt(text) {
      prompt.hidden = text === "";
      promptText.textContent = text;
    },
  };
}
