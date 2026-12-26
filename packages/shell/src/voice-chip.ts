/** Voice during the match: the own microphone, to tap or with a key, and who is talking. */
import "./party.css";
import type { Party } from "./party";
import type { Voice } from "./voice";

/** Into the game's display. `key`: mutes and unmutes, for example "KeyM". */
export function createVoiceChip(
  root: HTMLElement,
  party: Party,
  voice: Voice,
  options: { nobody: string; key: string },
): void {
  const doc = root.ownerDocument;
  const chip = root.appendChild(doc.createElement("div"));
  chip.className = "voice-chip";
  chip.hidden = true;
  const mic = chip.appendChild(doc.createElement("button"));
  mic.type = "button";
  // A slash through it when muted: colour alone is not enough.
  mic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11v1a6 6 0 0 0 12 0v-1M12 18v3"/><path class="cut" d="M4 4l16 16"/></svg>`;
  const names = chip.appendChild(doc.createElement("ul"));
  names.setAttribute("aria-label", "Talking");
  const toggle = (): void => voice.mute(voice.mic === "open");
  mic.addEventListener("click", () => {
    toggle();
    // Space jumps and must not press the button again.
    mic.blur();
  });
  addEventListener("keydown", (e) => {
    const typing = doc.activeElement?.matches("input, select") === true;
    if (e.code === options.key && !e.repeat && !typing && !e.ctrlKey && !e.metaKey) toggle();
  });
  const update = (): void => {
    const { state } = party;
    const has = voice.mic === "open" || voice.mic === "muted";
    const talkers = (state?.members ?? []).filter((m) => voice.speaking(m.place));
    chip.hidden = !party.code || (!has && talkers.length === 0);
    mic.hidden = !has;
    mic.classList.toggle("muted", voice.mic === "muted");
    mic.classList.toggle("talking", state !== null && voice.speaking(state.you));
    mic.setAttribute("aria-label", voice.mic === "muted" ? "Unmute" : "Mute");
    names.replaceChildren(
      ...talkers
        .filter((m) => m.place !== state!.you)
        .map((m) => {
          const row = doc.createElement("li");
          row.textContent = m.name || `${options.nobody} ${m.place + 1}`;
          return row;
        }),
    );
  };
  voice.onChange(update);
  party.onChange(update);
}
