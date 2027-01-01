/** Small drawings in the card: the wing in the air and where it lets go, the wind on the runway, the spot under a helicopter. */
import type { Air } from "./lesson";
import type { Seen } from "./seen";

/** Degrees of the air against the wing at which it stalls, with the flaps up. */
const STALLS = 15;
const RAD = Math.PI / 180;

const WING = `<svg viewBox="0 0 120 84" role="img" aria-label="Your wing and the air that meets it">
<path class="in-bad" d="M44 46L118 27.3A76 76 0 0 0 109.8 8Z"/>
<g class="in-air"><path d="M2 32H34M2 46H28M2 60H34"/></g>
<g class="in-wing"><path d="M8 46C14 37 34 35 84 47C50 52 14 53 8 46Z"/></g>
<text class="in-deg" x="4" y="80"></text></svg>`;
const WIND = `<svg viewBox="0 0 84 84" role="img" aria-label="The wind over the runway">
<path class="in-run" d="M34 78L39 8H45L50 78Z"/><g class="in-arrow"><path d="M0-40V-16M-6-23L0-15L6-23"/></g>
<text class="in-deg" x="42" y="82" text-anchor="middle"></text></svg>`;

/** The helicopter stays in the middle, its nose up; the circle moves. */
const SPOT = `<svg viewBox="0 0 84 84" role="img" aria-label="The circle on the ground, seen from above">
<g class="in-spot"><circle cx="42" cy="42" r="15"/></g>
<path class="in-heli" d="M42 34V54M36 40H48M39 54H45"/>
<text class="in-deg" x="42" y="82" text-anchor="middle"></text></svg>`;
const DRAWN = { "": "", wing: WING, wind: WIND, spot: SPOT } as const;
export type Inset = keyof typeof DRAWN;
/** Of the spot: picture units a metre, and the furthest that it goes from the middle. */
const SCALE = 1.5;
const EDGE = 30;

export function createInset(parent: HTMLElement) {
  const box = document.createElement("div");
  box.className = "sc-inset";
  box.hidden = true;
  parent.append(box);
  let kind = "";
  let wing: SVGGElement | null = null;
  let air: SVGGElement | null = null;
  let arrow: SVGGElement | null = null;
  let spot: SVGGElement | null = null;
  let [right, down] = [NaN, NaN];
  let text: SVGTextElement | null = null;
  let said = "";
  let turned = NaN;
  const write = (words: string): void => {
    if (words !== said && text) text.textContent = said = words;
  };
  return {
    show(next: Inset): void {
      if (next === kind) return;
      kind = next;
      box.hidden = next === "";
      box.innerHTML = DRAWN[next];
      box.className = `sc-inset ${next}`;
      wing = box.querySelector(".in-wing");
      air = box.querySelector(".in-air");
      arrow = box.querySelector(".in-arrow");
      spot = box.querySelector(".in-spot");
      text = box.querySelector(".in-deg");
      said = "";
      turned = right = down = NaN;
    },
    /** `wind`: what the lesson says that blows on the ground, steadier than what meets the aircraft up there. */
    update(s: Seen, wind: Air | null): void {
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
        const from = wind ? wind.from : (Math.atan2(s.cross, s.head) * 180) / Math.PI;
        const at = Math.round(from / 3) * 3;
        if (at !== turned) {
          turned = at;
          arrow!.setAttribute("transform", `translate(42 42) rotate(${at})`);
        }
        write(`${Math.round(wind ? wind.knots : Math.hypot(s.cross, s.head))} kt`);
      } else if (kind === "spot") {
        const [sin, cos] = [Math.sin(s.turned * RAD), Math.cos(s.turned * RAD)];
        const far = Math.hypot(s.along, s.off);
        const k = Math.min(SCALE, EDGE / Math.max(1, far));
        const x = Math.round((s.along * sin - s.off * cos) * k * 2) / 2;
        const y = Math.round((s.along * cos + s.off * sin) * k * 2) / 2;
        if (x !== right || y !== down) {
          right = x;
          down = y;
          spot!.setAttribute("transform", `translate(${x} ${y})`);
        }
        box.classList.toggle("over", far < 5);
        write(`${Math.round(far)} m`);
      }
    },
  };
}
