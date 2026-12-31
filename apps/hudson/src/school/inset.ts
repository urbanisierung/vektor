/** Two small drawings in the card: the wing in the air with the angle at which it lets go, and the wind on the runway. */
import type { Seen } from "./seen";

/** Degrees of the air against the wing at which it stalls, with the flaps up. */
const STALLS = 15;

const WING = `<svg viewBox="0 0 120 84" role="img" aria-label="Your wing and the air that meets it">
<path class="in-bad" d="M44 46L118 27.3A76 76 0 0 0 109.8 8Z"/>
<g class="in-air"><path d="M2 32H34M2 46H28M2 60H34"/></g>
<g class="in-wing"><path d="M8 46C14 37 34 35 84 47C50 52 14 53 8 46Z"/></g>
<text class="in-deg" x="4" y="80"></text></svg>`;
const WIND = `<svg viewBox="0 0 84 84" role="img" aria-label="The wind over the runway">
<path class="in-run" d="M34 78L39 8H45L50 78Z"/><g class="in-arrow"><path d="M0-40V-16M-6-23L0-15L6-23"/></g>
<text class="in-deg" x="42" y="82" text-anchor="middle"></text></svg>`;

export function createInset(parent: HTMLElement) {
  const box = document.createElement("div");
  box.className = "sc-inset";
  box.hidden = true;
  parent.append(box);
  let kind = "";
  let wing: SVGGElement | null = null;
  let air: SVGGElement | null = null;
  let arrow: SVGGElement | null = null;
  let text: SVGTextElement | null = null;
  let said = "";
  let turned = NaN;
  const write = (words: string): void => {
    if (words !== said && text) text.textContent = said = words;
  };
  return {
    /** "wing", "wind" or "". */
    show(next: "wing" | "wind" | ""): void {
      if (next === kind) return;
      kind = next;
      box.hidden = next === "";
      box.innerHTML = next === "wing" ? WING : next === "wind" ? WIND : "";
      box.className = `sc-inset ${next}`;
      wing = box.querySelector(".in-wing");
      air = box.querySelector(".in-air");
      arrow = box.querySelector(".in-arrow");
      text = box.querySelector(".in-deg");
      said = "";
      turned = NaN;
    },
    update(s: Seen): void {
      if (kind === "wing") {
        const degrees = Math.max(-6, Math.min(26, s.attack));
        const at = Math.round(degrees * 2) / 2;
        if (at !== turned) {
          turned = at;
          // The picture exaggerates: 15 degrees of the wing touch the red.
          wing!.setAttribute("transform", `rotate(${(-at * 1.6).toFixed(1)} 44 46)`);
        }
        const gone = s.stall >= 1;
        box.classList.toggle("gone", gone);
        box.classList.toggle("near", !gone && s.stall > 0.7);
        air!.style.opacity = gone ? "0.4" : "1";
        write(gone ? "the air lets go" : `${Math.round(degrees)}° of ${STALLS}°`);
      } else if (kind === "wind") {
        const from = (Math.atan2(s.cross, s.head) * 180) / Math.PI;
        const at = Math.round(from / 3) * 3;
        if (at !== turned) {
          turned = at;
          arrow!.setAttribute("transform", `translate(42 42) rotate(${at})`);
        }
        write(`${Math.round(Math.hypot(s.cross, s.head))} kt`);
      }
    },
  };
}
