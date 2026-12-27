/** Makes a set: by hand, by pasting, by a rule, or with what an AI made of a worksheet. */
import { type Ask, type Card, type CardSet, LONGEST, MOST, newId, paste } from "../cards/set";
import { button, copy, el, many } from "./dom";

export const PROMPT = `Make learning cards from the worksheet or page I give you.
Write one card per line: the question, then a TAB, then the answer. If a short hint helps, add another TAB and the hint.
Keep questions and answers short, at most 200 characters. One fact per card. No numbering, no headings, nothing else.
Put everything in one code block so that I can copy it.`;

/** Larger pictures only fill the browser's storage. */
const PICTURE = 480;

async function shrink(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file);
    const k = Math.min(1, PICTURE / Math.max(image.width, image.height));
    const canvas = el("canvas", {
      width: Math.max(1, Math.round(image.width * k)),
      height: Math.max(1, Math.round(image.height * k)),
    });
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

/** The page where one set is written. `done(null)`: nothing changed. */
export function createEditor(
  from: CardSet | null,
  done: (set: CardSet | null) => void,
): HTMLElement {
  const cards: Card[] = (from?.cards ?? []).map((c) => ({ ...c }));
  const name = el("input", {
    type: "text",
    maxLength: 60,
    value: from?.name ?? "",
    placeholder: "French, unit 4",
    id: "set-name",
  });
  const exam = el("input", { type: "date", value: from?.exam ?? "", id: "set-exam" });
  const ask = el(
    "select",
    { id: "set-ask" },
    ...(
      [
        ["front", "Shows the left side, asks for the right"],
        ["back", "Shows the right side, asks for the left"],
        ["both", "Asks both ways"],
      ] as const
    ).map(([value, text]) =>
      el("option", { value, selected: (from?.ask ?? "front") === value }, text),
    ),
  );
  const list = el("ol", { cls: "cards" });
  const total = el("p", { cls: "note" });
  const problem = el("p", { cls: "problem", hidden: true, aria: { live: "assertive" } });

  const count = (): void => {
    const n = cards.filter((c) => c.front.trim() && c.back.trim()).length;
    total.textContent = n ? many(n, "card") : "No cards yet. Paste a list, or write the first one.";
  };
  const row = (card: Card): HTMLLIElement => {
    const field = (key: "front" | "back" | "hint", label: string): HTMLInputElement =>
      el("input", {
        type: "text",
        value: card[key] ?? "",
        maxLength: LONGEST,
        placeholder: label,
        aria: { label },
        cls: key,
        oninput(this: GlobalEventHandlers) {
          card[key] = (this as HTMLInputElement).value;
          count();
        },
      });
    const thumb = el("img", {
      cls: "thumb",
      alt: "",
      hidden: !card.picture,
      src: card.picture ?? "",
    });
    const file = el("input", { type: "file", accept: "image/*", hidden: true });
    const add = button(
      card.picture ? "Remove picture" : "Picture",
      () => {
        if (!card.picture) return file.click();
        delete card.picture;
        thumb.hidden = true;
        add.textContent = "Picture";
      },
      "quiet",
    );
    file.addEventListener("change", async () => {
      const picture = file.files?.[0] && (await shrink(file.files[0]));
      if (!picture) return;
      card.picture = picture;
      thumb.src = picture;
      thumb.hidden = false;
      add.textContent = "Remove picture";
    });
    const item = el(
      "li",
      {},
      field("front", "Question"),
      field("back", "Answer"),
      field("hint", "Hint, if you like"),
      thumb,
      file,
      add,
      button(
        "Delete",
        () => {
          cards.splice(cards.indexOf(card), 1);
          item.remove();
          count();
        },
        "quiet",
      ),
    );
    return item;
  };
  const append = (more: Card[]): void => {
    cards.push(...more);
    list.append(...more.map(row));
    count();
  };

  const area = el("textarea", {
    rows: 7,
    spellcheck: false,
    id: "set-paste",
    placeholder: "das Haus = house\nder Baum = tree\n\nor a rule: {2-12} × {2-12}",
  });
  const preview = el("div", { cls: "preview", aria: { live: "polite" } });
  const take = button("Add them", () => {
    const made = paste(area.value).cards;
    if (cards.length + made.length > MOST) return say(`A set holds ${MOST} cards at most.`);
    append(made);
    area.value = "";
    look();
    list.lastElementChild?.scrollIntoView({ block: "nearest" });
  });
  const look = (): void => {
    const { cards: found, skipped } = paste(area.value);
    take.disabled = !found.length;
    take.textContent = found.length ? `Add ${many(found.length, "card")}` : "Add them";
    preview.replaceChildren(
      ...found.slice(0, 4).map((c) => el("p", {}, el("b", {}, c.front), el("span", {}, c.back))),
      ...(found.length > 4 ? [el("p", { cls: "note" }, `and ${found.length - 4} more`)] : []),
      ...(skipped.length
        ? [
            el(
              "p",
              { cls: "problem" },
              `${many(skipped.length, "line")} without an answer: ${skipped.slice(0, 3).join(" / ")}`,
            ),
          ]
        : []),
    );
  };
  area.addEventListener("input", look);
  look();

  const say = (text: string): void => {
    problem.textContent = text;
    problem.hidden = false;
    problem.scrollIntoView({ block: "nearest" });
  };
  const save = (): void => {
    // What was pasted and not yet added is meant, too.
    if (area.value.trim() && !take.disabled) take.click();
    const good = cards
      .map((c) => ({
        ...c,
        front: c.front.trim(),
        back: c.back.trim(),
        hint: c.hint?.trim() ?? "",
      }))
      .filter((c) => c.front && c.back)
      .map(({ hint, ...c }): Card => (hint ? { ...c, hint } : c));
    if (!good.length) return say("A set needs at least one card with a question and an answer.");
    done({
      id: from?.id ?? newId(),
      name: name.value.trim() || "My cards",
      ask: ask.value as Ask,
      cards: good,
      ...(exam.value && { exam: exam.value }),
      ...(from?.asleep && { asleep: true }),
    });
  };
  const prompt = el("textarea", {
    rows: 6,
    readOnly: true,
    value: PROMPT,
    aria: { label: "Text for an AI" },
  });
  const copied = button("Copy this text", () => void copy(PROMPT, copied, prompt));
  append(cards.splice(0));

  return el(
    "div",
    { cls: "editor" },
    el("h2", {}, from ? "Change this set" : "New set"),
    el(
      "div",
      { cls: "fields" },
      el("label", { htmlFor: "set-name" }, "Name", name),
      el("label", { htmlFor: "set-ask" }, "Direction", ask),
      el("label", { htmlFor: "set-exam" }, "Test on (if there is one)", exam),
    ),
    el(
      "section",
      { cls: "paste" },
      el(
        "label",
        { htmlFor: "set-paste" },
        "Paste a list: one card per line, from a table, Quizlet, Anki or a text",
      ),
      area,
      preview,
      take,
      el(
        "details",
        {},
        el("summary", {}, "From a worksheet or a photo"),
        el(
          "p",
          {},
          "Give the photo to an AI you may use, together with this text. Then paste what it writes in the field above, and check it: machines make mistakes.",
        ),
        prompt,
        copied,
      ),
    ),
    total,
    list,
    button("Add a card", () => {
      if (cards.length >= MOST) return say(`A set holds ${MOST} cards at most.`);
      append([{ id: newId(), front: "", back: "" }]);
      (list.lastElementChild?.querySelector("input") as HTMLInputElement | null)?.focus();
    }),
    problem,
    el(
      "div",
      { cls: "bottom" },
      button("Save", save, "yes"),
      button("Cancel", () => done(null), "quiet"),
    ),
  );
}
