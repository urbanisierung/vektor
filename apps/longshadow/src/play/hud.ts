/** The display: nearly empty. Elements are made once and written only when what they show changes. */
import type { Camera } from "@vektor/engine";
import {
  CueKind,
  flag,
  Flag,
  Foe,
  FOE_STRIDE,
  FOES_AT,
  Hero,
  Hour,
  UseKind,
  World,
} from "@vektor/longshadow-wasm";
import { Cue, CUE_STRIDE, type Sim } from "@vektor/shell";
import "./hud.css";
import {
  createEmbers,
  createNotices,
  flagNotice,
  HOUR_NAMES,
  pickHour,
  project,
  ringSpot,
  shadowSketch,
  useLabel,
} from "./hud-state";

export interface Ring {
  open: boolean;
  /** From the middle of the ring, x right and y down, about unit length. */
  aim: { x: number; y: number };
}

const EMBERS = 16;
const HOURS = HOUR_NAMES.length;

const TEMPLATE = `
<div class="ls-embers" role="img" hidden>${"<i></i>".repeat(EMBERS)}</div>
<svg class="ls-at ls-breath" width="1" height="1" aria-hidden="true" hidden>
  <circle r="13" stroke-width="1" opacity="0.3"/>
  <circle class="left" r="13" stroke-width="3" pathLength="100" transform="rotate(-90)"/>
</svg>
<div class="ls-at ls-use" hidden><kbd>E</kbd><span></span></div>
<svg class="ls-at ls-lock" width="1" height="1" aria-hidden="true" hidden>
  <path d="M-16-8V-16H-8M8-16H16V-8M16 8V16H8M-8 16H-16V8" stroke-width="1.5"/>
</svg>
<div class="ls-hours" hidden>
  ${HOUR_NAMES.map((name, i) => {
    const [x, y] = ringSpot(i);
    return `<span style="left:${50 + x * 50}%;top:${50 + y * 50}%">${name}</span>`;
  }).join("")}
  <svg viewBox="-24 -24 48 48" aria-hidden="true">
    <circle r="22" stroke-width="0.5" opacity="0.5"/>
    <circle class="night" r="20" stroke="none" opacity="0.6" hidden/>
    <path class="shadow" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
    <path d="M-3 0L0-8L3 0Z" stroke-width="1"/>
  </svg>
</div>
<p class="ls-notice" aria-live="polite"></p>`;

const toggle = (el: Element, on: boolean): void => {
  if (el.hasAttribute("hidden") === on) el.toggleAttribute("hidden", !on);
};

export function createHud(root: HTMLElement) {
  const hud = document.createElement("div");
  hud.className = "ls-hud";
  hud.innerHTML = TEMPLATE;
  root.append(hud);
  const find = <T extends Element>(selector: string): T => hud.querySelector<T>(selector)!;
  const emberBox = find<HTMLElement>(".ls-embers");
  const pips = [...emberBox.querySelectorAll<HTMLElement>("i")];
  const breathMark = find<SVGElement>(".ls-breath");
  const breathArc = find<SVGElement>(".ls-breath .left");
  const use = find<HTMLElement>(".ls-use");
  const useText = find<HTMLElement>(".ls-use span");
  const lock = find<SVGElement>(".ls-lock");
  const ringBox = find<HTMLElement>(".ls-hours");
  const spots = [...ringBox.querySelectorAll<HTMLElement>("span")];
  const night = find<SVGElement>(".night");
  const shadow = find<SVGElement>(".shadow");
  const noticeLine = find<HTMLElement>(".ls-notice");

  let embers = createEmbers();
  let notices = createNotices();
  const at = new Float32Array(2);
  let picked = -1;
  let width = innerWidth;
  let height = innerHeight;
  new ResizeObserver(([entry]) => {
    width = entry!.contentRect.width;
    height = entry!.contentRect.height;
  }).observe(hud);

  // What is on screen now.
  let shownEmbers = -1;
  let shownMost = -1;
  let shownBreath = -1;
  let shownUse = -1;
  let shownNotice = "";
  let ringKey = -1;
  let last: Sim;
  const free = (hour: number) => hour === Hour.held || flag(last, Flag.HOURS + hour);

  /** Writes the transform only when the pixel changes. */
  const placed = new Map<Element, number>();
  const place = (el: HTMLElement | SVGElement, x: number, y: number): void => {
    const px = Math.round(x);
    const py = Math.round(y);
    const key = px * 65536 + py;
    if (placed.get(el) === key) return;
    placed.set(el, key);
    el.style.transform = `translate(${px}px, ${py}px)`;
  };

  const hear = (cues: Float32Array, count: number): void => {
    for (let i = 0; i < count; i++) {
      const o = i * CUE_STRIDE;
      const kind = cues[o + Cue.kind]!;
      const strength = cues[o + Cue.strength]!;
      if (kind === CueKind.flag) notices.push(flagNotice(strength));
      else if (kind === CueKind.hurt) notices.push(strength > 1 ? "Embers lost" : "An ember lost");
      else if (kind === CueKind.wake) notices.push("You wake by the lamp");
    }
  };

  const drawRing = (sim: Sim, camera: Camera, aim: Ring["aim"]): void => {
    last = sim;
    picked = pickHour(aim.x, aim.y, free);
    const current = sim.words[World.to]!;
    const yaw = Math.atan2(
      camera.position[0]! - camera.target[0]!,
      camera.position[2]! - camera.target[2]!,
    );
    let mask = 0;
    for (let i = 0; i < HOURS; i++) if (free(i)) mask |= 1 << i;
    const turn = Math.round((yaw * 36) / Math.PI);
    const key = mask + 64 * (picked + 1 + 8 * (current + 8 * (turn + 72)));
    if (key === ringKey) return;
    ringKey = key;
    spots.forEach((spot, i) => {
      spot.classList.toggle("free", (mask & (1 << i)) !== 0);
      spot.classList.toggle("current", i === current);
      spot.classList.toggle("picked", i === picked);
    });
    const sketch = shadowSketch(picked < 0 ? current : picked, yaw);
    toggle(night, !sketch);
    night.style.fill = "#1d2430";
    shadow.setAttribute(
      "d",
      sketch ? `M0 0L${(sketch.x * 20).toFixed(1)} ${(sketch.y * 20).toFixed(1)}` : "",
    );
  };

  const useKey = find<HTMLElement>(".ls-use kbd");

  return {
    /** What to press to use: a key, a pad button or the touch button. */
    useKey(text: string): void {
      if (useKey.textContent !== text) useKey.textContent = text;
    },
    /** For another game: nothing said or remembered carries over. */
    reset(): void {
      embers = createEmbers();
      notices = createNotices();
      shownEmbers = shownMost = shownBreath = shownUse = picked = ringKey = -1;
      shownNotice = noticeLine.textContent = "";
    },
    update(sim: Sim, camera: Camera, dt: number, cues: number, ring: Ring, reduced: boolean): void {
      const f = sim.floats;
      hear(sim.cues, cues);

      const count = f[Hero.embers]!;
      toggle(emberBox, embers.step(count, dt));
      if (count !== shownEmbers || embers.most !== shownMost) {
        shownEmbers = count;
        shownMost = embers.most;
        for (let i = 0; i < EMBERS; i++) {
          toggle(pips[i]!, i < shownMost);
          pips[i]!.classList.toggle("full", i < count);
        }
        emberBox.setAttribute("aria-label", `${count} of ${shownMost} embers`);
      }

      const x = f[Hero.pos]!;
      const y = f[Hero.pos + 1]!;
      const z = f[Hero.pos + 2]!;
      const breath = f[Hero.breath]!;
      const winded = breath < 0.999 && project(at, camera, width, height, x, y + 1.2, z);
      toggle(breathMark, winded);
      if (winded) {
        place(breathMark, at[0]! + 0.04 * height, at[1]!);
        const percent = Math.round(breath * 100);
        if (percent !== shownBreath) {
          shownBreath = percent;
          breathArc.setAttribute("stroke-dasharray", `${percent} 100`);
        }
      }

      const kind = f[Hero.use]!;
      const usable =
        !ring.open &&
        kind !== UseKind.none &&
        project(
          at,
          camera,
          width,
          height,
          f[Hero.usePos]!,
          f[Hero.usePos + 1]! + 0.5,
          f[Hero.usePos + 2]!,
        );
      toggle(use, usable);
      if (usable) {
        place(use, at[0]!, at[1]!);
        if (kind !== shownUse) {
          shownUse = kind;
          useText.textContent = useLabel(kind);
        }
      }

      const foe = f[Hero.lock]!;
      const o = FOES_AT + foe * FOE_STRIDE + Foe.pos;
      const locked =
        foe >= 0 && project(at, camera, width, height, f[o]!, f[o + 1]! + 1.2, f[o + 2]!);
      toggle(lock, locked);
      if (locked) place(lock, at[0]!, at[1]!);

      toggle(ringBox, ring.open);
      if (ring.open) drawRing(sim, camera, ring.aim);
      else picked = -1;

      const line = notices.step(dt);
      if (line !== shownNotice) {
        shownNotice = line;
        noticeLine.textContent = line;
        if (line && !reduced) noticeLine.animate([{ opacity: 0 }, { opacity: 1 }], 400);
      }
    },
    /** The free hour under the aim, -1 for none. */
    picked: (): number => picked,
    notice: (text: string): void => notices.push(text),
    show: (on: boolean): void => toggle(hud, on),
  };
}
