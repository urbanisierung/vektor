/** What a prop is made of: a sheet of paper, a framed one, a screen in its case, or a model. */
import type { Prop } from "@vektor/incidents";
import { drawingOf } from "./drawing";
import type { Finish } from "./finish";
import { helipad } from "./helipad";
import type { Flat } from "./placed";
import { seeded } from "./random";
import { NOTICE_BOARDS } from "./paper/noticeboards";
import { AMBIENT } from "./paper/screens";
import { WORK_BOARDS } from "./paper/workboards";
import { DESK_SCREENS } from "./paper/workscreens";
import type { Furnishing, Rule } from "./rules";
import { Build, panel } from "./shapes";
import { framed, MODELS } from "./things";
import { faceSheet } from "./things/kit";
import { MODEL_OF, modelFor } from "./things/ofprop";
import type { Drawing, Face, Model } from "./types";

export interface Body {
  model?: Model;
  flat?: Flat;
  /** Metres: width, height, depth. */
  size: readonly [number, number, number];
  /** Its back goes to the wall. A flat hangs or lies. */
  hangs: boolean;
}

/** The same picture in another size. */
export const resized = (drawing: Drawing, k: number): Drawing => ({
  ...drawing,
  width: drawing.width * k,
  height: drawing.height * k,
  density: (drawing.density ?? 2.4) / k,
  paint: (c, random, time) => {
    c.save();
    c.scale(k, k);
    drawing.paint(c, random, time);
    c.restore();
  },
});

/** As large as goes onto the face without a stretch. */
export function fitted(face: Face, drawing: Drawing): { face: Face; drawing: Drawing } {
  const k = Math.min((face.width * 1000) / drawing.width, (face.height * 1000) / drawing.height);
  return {
    face: { ...face, width: (drawing.width * k) / 1000, height: (drawing.height * k) / 1000 },
    drawing: Math.abs(k - 1) < 0.02 ? drawing : resized(drawing, k),
  };
}

const shared = new Map<string, Model>();
/** Furniture of the same kind is the same model. */
export function furniture(name: string, text?: string): Model {
  const key = `${name} ${text ?? ""}`;
  let model = shared.get(key);
  if (!model) {
    const maker = MODELS[name];
    if (!maker) throw new Error(`no model ${name}`);
    shared.set(key, (model = maker.make({ random: seeded(name), ...(text && { text }) })));
  }
  return model;
}
export const isHung = (name: string): boolean => MODELS[name]?.hangs ?? false;

const SCREEN = { finish: "screenGlass", glow: 1.4 } as const;
/** `drawing` on a face of a shared piece of furniture. */
function withSheet(name: string, faceName: string, drawing: Drawing, glow?: number): Model {
  const model = furniture(name);
  const known = model.faces?.find((f) => f.name === faceName);
  if (!known) throw new Error(`${name} has no ${faceName}`);
  const { face, drawing: print } = fitted(known, drawing);
  const sheet = faceSheet(face, print, glow ? SCREEN.finish : "whitePlastic", glow);
  return { ...model, sheets: [...model.sheets, sheet] };
}

/** A flat screen in a black case, back at z 0. */
export function television(drawing: Drawing, glow = SCREEN.glow): Model {
  const [w, h] = [drawing.width / 1000, drawing.height / 1000];
  const rim = 0.012 + w * 0.008;
  const b = new Build();
  const [halfW, halfH] = [w / 2 + rim, h / 2 + rim];
  b.of("blackPlastic").box([0, halfH, 0.025], [halfW, halfH, 0.02], 0.006);
  b.of("darkSteel").box([0, halfH, 0.003], [halfW * 0.4, halfH * 0.5, 0.003]);
  b.sheets.push({
    mesh: panel(w, h, [0, halfH, 0.046]),
    drawing,
    finish: SCREEN.finish,
    glow,
  });
  return b.done([2 * halfW, 2 * halfH, 0.046]);
}

function behindGlass(drawing: Drawing, finish: Finish): Model {
  const model = framed(drawing.width / 1000, drawing.height / 1000, finish);
  const sheet = faceSheet(model.faces![0]!, drawing, "paper");
  return { ...model, sheets: [...model.sheets, sheet] };
}

const body = (model: Model, hangs: boolean): Body => ({ model, size: model.size, hangs });
const paper = (drawing: Drawing, finish: Finish): Body => ({
  flat: { drawing, finish },
  size: [drawing.width / 1000, drawing.height / 1000, 0.001],
  hangs: true,
});

/** `rule` says what it is put into. */
export function bodyOf(prop: Prop, rule: Rule): Body {
  const { kind, id } = prop;
  if (kind === "thing" || kind === "food" || kind === "mug")
    return body(modelFor(prop), isHung(MODEL_OF[id] ?? ""));
  const plain = drawingOf(prop);
  if (!plain) return body(modelFor(prop), false);
  const drawing = rule.scale ? resized(plain, rule.scale) : plain;
  if (kind === "screen") {
    const as = rule.as ?? (rule.on === "floor" ? "trolley" : rule.on === "host" ? "monitor" : "tv");
    if (as === "monitor") return body(withSheet("monitor", "screen", drawing, SCREEN.glow), false);
    if (as === "trolley")
      return body(withSheet("servicetrolley", "screen", drawing, SCREEN.glow), false);
    return body(television(drawing), true);
  }
  if (kind === "whiteboard" && !rule.frame) {
    // What rolls is a piece of furniture of its own; on a wall every board has a tray for its pens.
    if (rule.on === "floor") return body(withSheet("rollingboard", "board", drawing), false);
    if (rule.on === "wall" && plain.width === 2 * plain.height)
      return body(withSheet("whiteboardframe", "board", drawing), true);
  }
  if (rule.frame) return body(behindGlass(drawing, rule.frame), true);
  if (id === "rooftop-chad-helipad") {
    const flat = { drawing, finish: "concrete", mesh: helipad(drawing.width / 1000) } as const;
    return { ...paper(drawing, flat.finish), flat };
  }
  return paper(drawing, kind === "whiteboard" ? "whitePlastic" : "paper");
}

const WORK = { face: "screen", drawings: DESK_SCREENS, glow: SCREEN.glow };
const WHITE = { face: "board", drawings: WORK_BOARDS, glow: undefined };
/** The furniture that would be dark or blank without a drawing of its own. */
const FILLED: Readonly<Record<string, typeof WORK | typeof WHITE>> = {
  monitor: WORK,
  laptop: WORK,
  whiteboardframe: WHITE,
  rollingboard: WHITE,
  noticeboard: { face: "board", drawings: NOTICE_BOARDS, glow: undefined },
};

export function furnishingBody({ model, text, screen, rule }: Furnishing): Body {
  if (screen === undefined) return body(furniture(model, text), isHung(model));
  const filled = FILLED[model];
  const drawing = (filled?.drawings ?? AMBIENT)[screen];
  if (!drawing) throw new Error(`no screen ${screen}`);
  if (!filled) return body(television(resized(drawing, rule.scale ?? 1)), true);
  const made = withSheet(model, filled.face, drawing, filled.glow);
  // What the maker had painted there, the cork, would only take room below ours.
  return body({ ...made, sheets: made.sheets.slice(-1) }, isHung(model));
}
