/** The display over the match: score, names under the players, radar, words for what happens. */
import {
  About,
  Body,
  Count,
  CueKind,
  Drill,
  Match,
  NONE,
  Now,
  Phase,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  Why,
} from "@vektor/football-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import { crestOf } from "../../clubs/crests";
import { toSvg } from "../../clubs/drawing";
import { squadOf } from "../../clubs/squads";
import type { Part, Stage } from "../../part";
import type { Device } from "../api";
import { createRecord } from "../record";
import { saveSettings, type Settings } from "../settings";
import {
  clockText,
  kicksOf,
  nextTeach,
  project,
  restartHint,
  scoredOf,
  Teach,
  teachText,
} from "./logic";
import { createRadar } from "./radar";
import { drills } from "../menu/logic";
import "./hud.css";

const DRILLS = ["", "Passing", "Shooting", "Crossing", "Defending", "Free kicks", "Penalties"];
const WHY = { [Why.foul]: "Foul", [Why.offside]: "Offside", [Why.backPass]: "Back pass" } as Record<
  number,
  string
>;
const WORDS = {
  [Phase.goal]: "Goal",
  [Phase.halfTime]: "Half-time",
  [Phase.fullTime]: "Full-time",
  [Phase.shootout]: "Penalties",
} as Record<number, string>;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: Element,
  name = "",
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = name;
  parent.append(made);
  return made;
}
/** Writes only what changed. */
function say(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
function show(node: HTMLElement, yes: boolean): void {
  if (node.hidden === yes) node.hidden = !yes;
}

export function createHud(
  stage: Stage,
  settings: Settings,
  input: { readonly device: Device },
): Part {
  const { seen, fixture, sim, view, session } = stage;
  const clubs = [fixture.home, fixture.away] as const;
  const squads = clubs.map(squadOf);
  const drill = fixture.drill;
  /** The school has its own card. */
  const school = drill === Drill.school;
  const camera = stage.engine.camera;
  const record = createRecord();

  const root = el("div", document.getElementById("hud")!, "fl-hud");
  const match = el("div", root);
  const top = el("div", root, "fl-top");
  const bug = el("div", top, "fl-plate fl-bug");
  const crest = (side: 0 | 1): void => {
    el("span", bug).innerHTML = toSvg(crestOf(clubs[side]), 22);
    el("span", bug).textContent = clubs[side].code;
  };
  let score: HTMLElement;
  let clock: HTMLElement | null = null;
  if (drill) {
    el("span", bug).textContent = DRILLS[drill] ?? "";
    score = el("span", bug, "fl-score");
  } else {
    crest(0);
    score = el("span", bug, "fl-score");
    crest(1);
    // A shootout only has no clock.
    if (fixture.ends !== 3) clock = el("span", bug, "fl-clock");
  }
  const word = el("span", bug, "fl-word");
  const kicks = el("div", top, "fl-plate fl-kicks");
  const dots = clubs.map((club) => {
    el("span", kicks).textContent = club.code;
    return Array.from({ length: 5 }, () => el("i", kicks));
  });
  const strap = el("div", top, "fl-plate fl-strap");
  const strapHead = el("div", strap, "fl-sub");
  const strapText = el("div", strap);
  const replayMark = el("div", top, "fl-plate fl-r");
  replayMark.textContent = "R";

  const bottom = el("div", root, "fl-bottom");
  const hint = el("div", bottom, "fl-plate");
  const skip = el("div", bottom, "fl-plate fl-sub");
  const canvas = el("canvas", bottom, "fl-radar");
  const radar = createRadar(canvas, [fixture.kits[0].shirt, fixture.kits[1].shirt]);

  const tags = [0, 1].map(() => {
    const tag = el("div", match, "fl-tag");
    const name = el("div", tag, "fl-plate");
    const breath = el("b", el("div", tag, "fl-bar"));
    const bar = el("div", tag, "fl-bar power");
    const power = el("b", bar);
    const mark = el("div", match, "fl-tag");
    el("div", mark, "fl-mark");
    return {
      tag,
      name,
      breath,
      bar,
      power,
      mark,
      who: NONE,
      breathAt: -1,
      powerAt: -1,
      spot: [0, 0, 0, 0],
    };
  });

  let width = 0;
  let height = 0;
  const resize = (): void => {
    width = root.clientWidth || innerWidth;
    height = root.clientHeight || innerHeight;
  };
  addEventListener("resize", resize);
  resize();

  const point = new Float32Array(2);
  /** Under the feet of player `who`; `spot` keeps the last written pixels at `slot`. */
  const place = (node: HTMLElement, who: number, spot: number[], slot: number): boolean => {
    const at = Match.players + who * PLAYER_FLOATS + Body.pos;
    const f = seen.floats;
    if (!project(point, camera, width, height, f[at]!, 0, f[at + 2]!)) return false;
    const x = Math.round(point[0]!);
    const y = Math.round(point[1]!) + (slot ? -7 : 6);
    if (spot[slot] !== x || spot[slot + 1] !== y) {
      spot[slot] = x;
      spot[slot + 1] = y;
      node.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
    }
    return true;
  };
  const shirt = (who: number): number =>
    seen.words[Now.players + who * PLAYER_WORDS + About.shirt]!;
  const player = (who: number) => squads[who < 11 ? 0 : 1]![shirt(who)]!;

  let strapLeft = 0;
  const announce = (head: string, text: string, kind = "", seconds = 4): void => {
    say(strapHead, head);
    say(strapText, text);
    strap.className = `fl-plate fl-strap ${kind}`;
    strapLeft = seconds;
  };

  let teaching = !settings.taught && !drill;
  let taught = 0;
  let teachLeft = 0;
  let teachNow = 0;
  let hadBall = false;
  let drilled = 0;
  let radarAt = -1;
  let clockKey = "";
  let kicksKey = -1;

  return {
    update(dt, time, cues) {
      const { words, floats } = seen;
      const goal = record.update(seen);
      show(root, !session.paused && !view.photo);
      const live = !seen.replay;
      show(replayMark, !live && !seen.scene);
      show(skip, view.skippable);
      if (view.skippable) say(skip, input.device === "touch" ? "Tap to skip" : "Press to skip");
      show(match, live);
      show(bug, live && !school);
      show(canvas, live && settings.radar && !school);
      if (!live || session.paused) {
        show(kicks, false);
        show(strap, false);
        show(hint, false);
        return;
      }
      const phase = words[Now.phase]!;
      root.classList.toggle("fl-shapes", settings.colourBlind);

      const home = words[Now.score]!;
      if (drill) say(score, `${home} / ${words[Now.counts + Count.shots]!}`);
      else if (fixture.ends === 3)
        say(score, `${scoredOf(words[Now.kicks]!)} – ${scoredOf(words[Now.kicks + 1]!)}`);
      else say(score, `${home} – ${words[Now.score + 1]!}`);
      if (clock) {
        const half = words[Now.half]!;
        const added = words[Now.added]!;
        const key = Math.floor(floats[Match.clock]!) * 64 + half * 16 + added;
        if (String(key) !== clockKey) {
          clockKey = String(key);
          say(clock, clockText(floats[Match.clock]!, half, added));
        }
      }
      say(word, drill ? "" : (WORDS[phase] ?? ""));

      const shootout =
        !drill && (words[Now.kicks]! | words[Now.kicks + 1]! || phase === Phase.shootout);
      show(kicks, !!shootout);
      const both = words[Now.kicks]! + words[Now.kicks + 1]! * 65_536;
      if (shootout && both !== kicksKey) {
        kicksKey = both;
        dots.forEach((row, side) => {
          const states = kicksOf(words[Now.kicks + side]!);
          row.forEach((dot, i) => (dot.className = states[i]!));
        });
      }

      // Words for what happens, the latest wins.
      // A success in a drill counts as a goal, but nobody has scored it.
      if (goal && !drill) {
        const scorer = squads[goal.own ? 1 - goal.side : goal.side]![goal.player]!;
        announce(
          `Goal · ${clubs[goal.side].name}`,
          `${scorer.number} ${scorer.name} ${goal.minute}'${goal.own ? " (own goal)" : ""}`,
          "",
          6,
        );
      }
      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const kind = sim.cues[o + Cue.kind]!;
        if (kind !== CueKind.card && kind !== CueKind.substitute) continue;
        const who = sim.cues[o + Cue.seat]!;
        const value = sim.cues[o + Cue.strength]!;
        const out = player(who);
        if (kind === CueKind.card) {
          const card =
            value === 1 ? "Yellow card" : value === 2 ? "Red card" : "Second yellow · off";
          announce(card, `${out.number} ${out.name}`, value === 1 ? "yellow" : "red");
        } else {
          const coming = squads[who < 11 ? 0 : 1]![value]!;
          announce(
            `Substitution · ${clubs[who < 11 ? 0 : 1].code}`,
            `${coming.number} ${coming.name} for ${out.number} ${out.name}`,
          );
        }
      }
      strapLeft -= dt;
      const dead = phase === Phase.freeKick || phase === Phase.penalty;
      const why = dead ? WHY[words[Now.why]!] : undefined;
      if (strapLeft <= 0 && why) {
        say(strapHead, "Referee");
        say(strapText, why);
        strap.className = "fl-plate fl-strap";
      }
      show(strap, strapLeft > 0 || !!why);

      // Names under the led players, the receiver while charging.
      const onPitch = phase !== Phase.goal && phase !== Phase.halfTime && phase !== Phase.fullTime;
      for (let p = 0; p < 2; p++) {
        const t = tags[p]!;
        const who = words[Now.leads + p]!;
        const leading = onPitch && who !== NONE && place(t.tag, who, t.spot, 0);
        show(t.tag, leading);
        if (leading) {
          const index = who * 32 + shirt(who);
          if (index !== t.who) {
            t.who = index;
            t.tag.className = `fl-tag team${who < 11 ? 0 : 1}`;
            const { number, name } = player(who);
            say(t.name, `${number} ${name}`);
          }
          const breath = Math.round(
            floats[Match.players + who * PLAYER_FLOATS + Body.breath]! * 44,
          );
          if (breath !== t.breathAt) {
            t.breathAt = breath;
            t.breath.style.transform = `scaleX(${breath / 44})`;
          }
          const power = Math.round(floats[Match.power + p]! * 44);
          show(t.bar, power > 0);
          if (power !== t.powerAt) {
            t.powerAt = power;
            t.power.style.transform = `scaleX(${power / 44})`;
          }
        }
        const target = words[Now.target + p]!;
        const marked =
          onPitch &&
          words[Now.charge + p]! !== 0 &&
          target !== NONE &&
          place(t.mark, target, t.spot, 2);
        show(t.mark, marked);
        if (marked) t.mark.firstElementChild!.className = `fl-mark team${target < 11 ? 0 : 1}`;
      }

      if (settings.radar && (time - radarAt >= 0.05 || time < radarAt)) {
        radarAt = time;
        radar(seen, settings.colourBlind);
      }

      // Restart in our hands, else the first match's hints.
      const taking = words[Now.taking]!;
      let ours = false;
      for (let p = 0; p < 2; p++) {
        const who = words[Now.leads + p]!;
        if (who !== NONE && (who < 11 ? 0 : 1) === taking) ours = true;
      }
      let text = ours ? restartHint(phase, input.device, settings) : null;
      const me = words[Now.leads]!;
      if (teaching && me !== NONE && phase === Phase.play) {
        const owner = words[Now.owner]!;
        const team = me < 11 ? 0 : 1;
        const ball = owner === NONE ? "loose" : (owner < 11 ? 0 : 1) === team ? "mine" : "theirs";
        const lost = hadBall && ball === "theirs";
        if (ball !== "loose") hadBall = ball === "mine";
        teachLeft -= dt;
        if (teachLeft <= 0) {
          // The home team attacks +x in even halves.
          const goalX = ((words[Now.half]! & 1) === team ? 1 : -1) * 52.5;
          const at = Match.players + me * PLAYER_FLOATS;
          const near = owner === me && Math.hypot(floats[at]! - goalX, floats[at + 2]!) < 28;
          const due = nextTeach(taught, ball, near, lost);
          teachNow = due ?? 0;
          if (due) {
            taught |= due;
            teachLeft = 4;
          } else if (taught === Teach.all) {
            teaching = false;
            settings.taught = true;
            saveSettings(settings);
          }
        }
        if (teachNow) text ??= teachText(teachNow, input.device, settings);
      }
      // A drill says how it is played: at the start, and again every forty seconds.
      if (drill && !school && phase === Phase.play && (drilled += dt) % 40 < 9)
        text ??= drills(input.device, settings)[drill - 1]![1];
      show(hint, !!text && !school);
      if (text) say(hint, text);
    },
  };
}
