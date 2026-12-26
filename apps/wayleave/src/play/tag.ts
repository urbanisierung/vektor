/** Cost and reason beside the pointer, and yes and no beside what waits for them. */
import "./tag.css";

export function createTag(yes: () => void, no: () => void) {
  const box = document.createElement("div");
  box.id = "tag";
  box.hidden = true;
  const text = document.createElement("output");
  const note = document.createElement("small");
  const asks = document.createElement("div");
  asks.hidden = true;
  const button = (name: string, sign: string, act: () => void): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.ariaLabel = name;
    b.textContent = sign;
    b.addEventListener("click", act);
    asks.append(b);
    return b;
  };
  const cancel = button("Cancel", "✕", no);
  const agree = button("Build", "✓", yes);
  cancel.className = "no";
  box.append(text, note, asks);
  document.body.append(box);
  let bar: Element | null = null;
  let [x, y, words, more, bad, asking] = [0, 0, "", "", false, false];
  return {
    hide(): void {
      box.hidden = true;
    },
    /** At a place of the page, in CSS pixels. Writes only what has changed. */
    show(px: number, py: number, says: string, adds: string, fault: boolean, ask: boolean): void {
      const empty = !says && !adds && !ask;
      if (box.hidden !== empty) box.hidden = empty;
      if (empty) return;
      if (says !== words) text.textContent = words = says;
      if (adds !== more) note.textContent = more = adds;
      if (fault !== bad) box.classList.toggle("bad", (bad = fault));
      if (ask !== asking) asks.hidden = !(asking = ask);
      agree.disabled = fault;
      const wide = box.offsetWidth;
      const tall = box.offsetHeight;
      const nx = Math.round(Math.min(Math.max(px, 8), innerWidth - wide - 8));
      // Never over the buttons at the bottom.
      bar ??= document.querySelector("#hud .bottom");
      const floor = bar?.getBoundingClientRect().top ?? innerHeight;
      const ny = Math.round(Math.min(Math.max(py, 8), floor - tall - 8));
      if (nx === x && ny === y) return;
      [x, y] = [nx, ny];
      box.style.transform = `translate(${x}px, ${y}px)`;
    },
  };
}
