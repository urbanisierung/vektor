/** The screen of a private room, the same in every game. Its look comes from the menu around it: see party.css. */
import "./party.css";
import { codeFrom, type Party } from "./party";
import type { Voice } from "./voice";

export interface PartyPanelOptions {
  /** Titles of the modes the host can choose from, in the game's order. Fewer than two: no choice. */
  modes: readonly string[];
  /** For a player without a name, such as "Runner". */
  nobody: string;
  name: string;
  /** The player typed another name. */
  rename(name: string): void;
  /** We want to be in a room, or not any more: connect or leave the server. */
  connect(online: boolean): void;
  /** A match runs with us in it: close the menu. */
  play(): void;
  /** The match is over for everybody, or we are out of it: open the menu at this panel. */
  wait(): void;
  /** What is wrong with the connection, "" for nothing. */
  notice(): string;
  /** For games whose players can talk. */
  voice?: Voice | undefined;
}

export interface PartyPanel {
  readonly element: HTMLElement;
  /** Call when the panel is shown, and now and then while it is: the notice may be another. */
  update(): void;
  destroy(): void;
}

export function createPartyPanel(
  doc: Document,
  party: Party,
  options: PartyPanelOptions,
): PartyPanel {
  const element = doc.createElement("div");
  element.className = "party";
  element.innerHTML = `
<label class="party-row"><span>Name</span><input class="party-name" maxlength="16" autocomplete="off" spellcheck="false"></label>
<div class="party-out">
  <p class="party-lead">Make a room and send the link to your friends.</p>
  <button type="button" class="party-create primary">Make a room</button>
  <form class="party-enter">
    <label><span>Or enter a code</span><input class="party-code-in" maxlength="200" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label>
    <button type="submit">Join</button>
  </form>
</div>
<div class="party-in" hidden>
  <div class="party-invite">
    <p class="party-code" aria-label="Room code"></p>
    <button type="button" class="party-share"></button>
  </div>
  <div class="party-voice" role="group" aria-label="Voice" hidden>
    <button type="button" class="party-talk"></button>
    <button type="button" class="party-hush">Microphone off</button>
  </div>
  <ul class="party-list" aria-label="In the room"></ul>
  <div class="party-modes" role="group" aria-label="Mode"></div>
  <button type="button" class="party-start primary"></button>
  <button type="button" class="party-stop">End the match for everybody</button>
  <button type="button" class="party-leave">Leave the room</button>
</div>
<p class="party-status" role="status"></p>`;
  const q = <T extends HTMLElement = HTMLElement>(s: string): T => element.querySelector<T>(s)!;
  const name = q<HTMLInputElement>(".party-name");
  const codeIn = q<HTMLInputElement>(".party-code-in");
  const share = q<HTMLButtonElement>(".party-share");
  const start = q<HTMLButtonElement>(".party-start");
  const stop = q<HTMLButtonElement>(".party-stop");
  const status = q(".party-status");
  const talk = q<HTMLButtonElement>(".party-talk");
  const { voice } = options;
  const list = q(".party-list");
  const { navigator } = doc.defaultView ?? globalThis.window;
  /** Phones have a sheet with all the messengers; on a computer the clipboard is quicker. */
  const sheet =
    typeof navigator.share === "function" &&
    doc.defaultView?.matchMedia?.("(pointer: coarse)").matches === true;
  const SHARE = sheet ? "Send the link" : "Copy the link";
  let problem = "";
  let shown = "";
  /** The match we are in the picture of; 0 for none. */
  let round = 0;

  name.value = options.name;
  name.placeholder = options.nobody;
  share.textContent = SHARE;
  const modes = options.modes.length < 2 ? [] : options.modes;
  const modeButtons = modes.map((title, i) => {
    const button = doc.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.addEventListener("click", () => party.chooseMode(i));
    return button;
  });
  q(".party-modes").append(...modeButtons);

  name.addEventListener("input", () => options.rename(name.value));
  q(".party-create").addEventListener("click", () => {
    problem = "";
    party.create();
    options.connect(true);
  });
  q(".party-enter").addEventListener("submit", (e) => {
    e.preventDefault();
    problem = codeFrom(codeIn.value) ? "" : "A code has six letters and numbers, like K7QM4P.";
    if (party.join(codeIn.value)) options.connect(true);
    update();
  });
  const say = (text: string): void => {
    share.textContent = text;
    setTimeout(() => (share.textContent = SHARE), 2500);
  };
  share.addEventListener("click", () => {
    const { link: url } = party;
    if (sheet) {
      // Closing the sheet without sending is no failure.
      navigator.share({ title: doc.title, url }).catch(() => undefined);
      return;
    }
    navigator.clipboard.writeText(url).then(
      () => say("Copied"),
      () => (problem = url) && update(),
    );
  });
  start.addEventListener("click", () => {
    const { state } = party;
    if (!state) return;
    if (state.playing) enterMatch(state.round);
    else party.start();
  });
  stop.addEventListener("click", () => party.stop());
  talk.addEventListener("click", () => {
    if (voice?.mic === "off") voice.talk();
    else voice?.mute(voice.mic === "open");
  });
  q(".party-hush").addEventListener("click", () => voice?.off());
  q(".party-leave").addEventListener("click", () => {
    party.leave();
    options.connect(false);
  });

  function enterMatch(next: number): void {
    round = next;
    options.play();
  }

  function showMembers(): void {
    const { state } = party;
    const rows = (state?.members ?? []).map((member) => {
      const row = doc.createElement("li");
      const who = member.name || `${options.nobody} ${member.place + 1}`;
      const label = row.appendChild(doc.createElement("span"));
      label.textContent = who;
      row.appendChild(doc.createElement("small"));
      row.classList.toggle("away", !member.here);
      if (voice && member.voice && member.place !== state!.you) {
        const button = row.appendChild(doc.createElement("button"));
        const silent = voice.silenced(member.place);
        button.type = "button";
        button.textContent = silent ? "Hear" : "Mute";
        button.setAttribute("aria-label", `${button.textContent} ${who}`);
        button.addEventListener("click", () => voice.silence(member.place, !silent));
      }
      if (party.isHost && member.place !== state!.you) {
        const button = row.appendChild(doc.createElement("button"));
        button.type = "button";
        button.textContent = "Remove";
        button.setAttribute("aria-label", `Remove ${who}`);
        button.addEventListener("click", () => party.remove(member.place));
      }
      return row;
    });
    list.replaceChildren(...rows);
  }

  function showMarks(): void {
    const { state } = party;
    for (const [i, member] of (state?.members ?? []).entries()) {
      const marks = [
        member.place === state!.you && "you",
        member.place === state!.host && "host",
        !member.here && "away",
        member.mic === 1 && (voice?.speaking(member.place) ? "talking" : "microphone on"),
        member.mic === 2 && "muted",
      ].filter(Boolean);
      const text = marks.join(", ");
      const note = list.children[i]!.querySelector("small")!;
      if (note.textContent !== text) note.textContent = text;
    }
  }

  function statusLine(): string {
    if (problem) return problem;
    if (voice?.problem) return voice.problem;
    if (party.removed) return "The host has removed you from the room.";
    if (!party.code) return "";
    const { state } = party;
    const notice = options.notice();
    if (!state) return notice || "Connecting.";
    if (notice || state.playing) return notice;
    const here = state.members.filter((m) => m.here).length;
    if (here < state.least) return "Waiting for a second player.";
    if (party.isHost) return "";
    const host = state.members.find((m) => m.place === state.host);
    return `${host?.name || "The host"} starts the match.`;
  }

  function update(): void {
    const { state, code, isHost } = party;
    q(".party-out").hidden = code !== null;
    q(".party-in").hidden = code === null;
    q(".party-code").textContent = code ?? "";
    // Only when something changed: a list built anew would take the focus away, and a click half done.
    const now = JSON.stringify([
      state?.members.map((m) => [m.place, m.name, m.here, !!m.voice, voice?.silenced(m.place)]),
      state?.host,
      state?.you,
    ]);
    if (now !== shown) {
      shown = now;
      showMembers();
    }
    showMarks();
    for (const [i, button] of modeButtons.entries()) {
      button.setAttribute("aria-pressed", String(state?.mode === i));
      button.disabled = !isHost || state?.playing === true;
    }
    q(".party-modes").hidden = !state || modeButtons.length === 0;
    q(".party-voice").hidden = !voice || !state?.voice;
    const mic = voice?.mic ?? "off";
    talk.textContent = {
      off: "Talk",
      asking: "Opening the microphone",
      open: "Mute me",
      muted: "Unmute me",
    }[mic];
    talk.disabled = mic === "asking";
    q(".party-hush").hidden = mic === "off" || mic === "asking";
    const here = state?.members.filter((m) => m.here).length ?? 0;
    start.hidden = !state || (!isHost && !state.playing);
    start.disabled = !state?.playing && here < (state?.least ?? 1);
    start.textContent = !state?.playing ? "Start" : round ? "Resume" : "Join the match";
    stop.hidden = !isHost || !state?.playing;
    const line = statusLine();
    if (status.textContent !== line) status.textContent = line;
  }

  const changed = (): void => {
    const { state } = party;
    update();
    if (state?.playing) {
      // Sound and the mouse need a click first: who came by the link and touched nothing gets a button.
      const active = navigator.userActivation?.hasBeenActive ?? false;
      if (state.round !== round && active) enterMatch(state.round);
    } else if (round && (state || !party.code)) {
      round = 0;
      update();
      options.wait();
    }
  };
  const forget = party.onChange(changed);
  const forgetVoice = voice?.onChange(update);
  if (party.code) options.connect(true);
  update();
  return {
    element,
    update,
    destroy() {
      forget();
      forgetVoice?.();
      element.remove();
    },
  };
}
