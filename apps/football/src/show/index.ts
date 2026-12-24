/** The broadcast: which camera is on the air, replays, scenes, wipes, photo mode. director.ts decides, the others draw. */
import { type Part, type Stage } from "../part";
import { createDirector } from "./director";
import { createPhoto } from "./photo";
import { createProps } from "./props";
import type { SceneProps } from "./scenes";
import type { Shot } from "./shot";
import { createWipe } from "./wipe";
import "./show.css";

/** Metres the lens is open at blur 1. */
const APERTURE = 0.12;
const NOTHING: SceneProps = {
  cup: 0,
  cupAt: new Float32Array(3),
  podium: 0,
  winner: 0,
  confetti: 0,
  from: 0,
  coin: { shown: 0, at: new Float32Array(3), spin: 0 },
};
/** Presses that skip. Escape stays with the menu. */
const SKIP = new Set(["Space", "Enter", "KeyS", "KeyD", "KeyA", "KeyW"]);

/** For stills: `shot=own@walkout:4,own@cup:9,own@net:1`, a scene or a camera of the replays, and seconds into or back. */
export let poseStill = (_says: string): void => {};

export function createShow(stage: Stage): Part & {
  /** Before all parts: decides what is shown, the match or a replay. */
  direct(dt: number, cues: number): void;
} {
  const { engine, sim, seen, session, view, places, fixture, params, still, board } = stage;
  const { camera, lens } = engine;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const wipe = createWipe(fixture.home, fixture.away, () => view.calm);
  const props = createProps(engine, [fixture.kits[0].shirt, fixture.kits[1].shirt]);
  const kind = params.get("view");
  if (kind === "tele" || kind === "wide" || kind === "end" || kind === "behind") view.kind = kind;
  const director = createDirector({
    sim,
    seen,
    session,
    view,
    places,
    goOn: () => board.goOn(),
    wipe: (cut) => wipe.play(cut),
    aspect: () => canvas.clientWidth / Math.max(1, canvas.clientHeight),
    screen: () => canvas.clientHeight,
    intro: params.get("intro") !== "0" && !params.has("bench"),
    final: params.get("final") === "1",
    still,
  });
  const photo = createPhoto(
    canvas,
    places,
    () => {
      view.photo = false;
    },
    () => `${fixture.home.code}-${fixture.away.code}`.toLowerCase(),
  );
  if (still) {
    // `scene=walkout&t=4`; `cam=net&t=1`: that camera of a replay, so long before the last tick.
    const name = params.get("scene") ?? params.get("cam");
    const settle = Number(params.get("settle") ?? 8);
    const ticks = Math.max(Number(params.get("ticks") ?? 30), settle);
    poseStill = (says) => {
      const [what, t] = says.split(":");
      director.still(what as never, Number(t ?? 1), 0);
    };
    if (name) director.still(name as never, Number(params.get("t") ?? 1), ticks);
    if (params.has("wipe")) wipe.show(Number(params.get("wipe")));
  } else {
    addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (SKIP.has(e.code)) director.press();
      if (e.code === "KeyP" && !session.paused) view.photo = true;
    });
    canvas.addEventListener("pointerdown", () => director.press());
  }
  /** What the world did before photo mode stopped it. */
  let holding = false;
  let frozen = false;
  let held = true;
  /** Any of the first four buttons, newly pressed. */
  const pads = (): void => {
    if (!view.skippable) {
      held = true;
      return;
    }
    let down = false;
    const all = navigator.getGamepads();
    for (let k = 0; k < all.length; k++)
      for (let i = 0; i < 4; i++) down ||= all[k]?.buttons[i]?.pressed ?? false;
    if (down && !held) director.press();
    held = down;
  };

  /** Also on the page, for scripts that watch it. */
  let mode = "";
  let cut = true;
  const put = (shot: Shot, smear: number): void => {
    camera.position.set(shot.eye);
    camera.target.set(shot.at);
    camera.fov = shot.fov;
    camera.roll = shot.roll;
    lens.focus = shot.focus;
    lens.aperture = shot.focus > 0 ? shot.blur * APERTURE : 0;
    lens.shutter = smear;
  };
  return {
    direct(dt, cues) {
      if (view.photo !== photo.active) {
        if (view.photo) photo.open(director.shot);
        else {
          photo.close();
          // The button that closed it is still down.
          held = true;
        }
        cut = true;
      }
      if (photo.active) {
        // Everything stands as it was.
        seen.dt = 0;
        seen.cut = false;
        session.hold = seen.replay = true;
        frozen = true;
        return;
      }
      if (frozen) {
        frozen = false;
        session.hold = holding;
      }
      if (!still) pads();
      wipe.update(dt);
      director.direct(dt, cues);
      if (director.mode !== mode) document.documentElement.dataset["show"] = mode = director.mode;
      holding = session.hold ?? false;
      cut ||= seen.cut;
    },
    update(dt) {
      if (photo.active) {
        photo.update(dt);
        put(photo.shot, 0);
      } else put(director.shot, director.mode === "replay" ? director.shot.smear : 0);
      lens.speed = director.speed;
      if (cut) lens.cut = true;
      cut = false;
      props.update(director.props ?? NOTHING, director.t);
    },
  };
}
