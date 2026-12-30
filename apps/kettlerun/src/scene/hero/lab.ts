/**
 * The hero alone, for `node lab.mjs out.png "pose=stand,run@0.5,jump"`. `pose`: names below, `@` and the seconds that she has been
 * doing it; `left` looks the other way. `turn` degrees around her, `up` how high the eye is, `near` a smaller number comes closer, `gap` between two.
 */
import { createEngine } from "@vektor/engine";
import { LEVELS } from "../../core/levels";
import { S, World } from "../../core/world";
import { Kit, Model } from "../../look/kit";
import { createHero, type Hero } from ".";

type State = Partial<Record<keyof typeof S, number>>;
const POSES: Readonly<Record<string, State>> = {
  stand: { on: 1 },
  walk: { on: 1, vx: 3.5 },
  run: { on: 1, vx: 9 },
  skid: { on: 1, vx: -6 },
  jump: { vy: 12 },
  top: { vy: 0 },
  fall: { vy: -13 },
  puff: { vy: 12 },
  dash: { vx: 21, dash: 6 },
  wall: { wall: 1, vy: -3 },
  slam: { vy: -30, slam: 1 },
  hurt: { vy: 5, vx: -4 },
  boil: { on: 1, vx: 11, boil: 300 },
  goal: { on: 1, done: 5 },
};
/** What happens as the pose begins. */
const EVENTS: Readonly<Record<string, "puff" | "hurt" | "goal">> = {
  puff: "puff",
  hurt: "hurt",
  goal: "goal",
};

const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const engine = await createEngine({ canvas, quality: { tier: "low", renderScale: 1 } });
engine.resize(canvas.clientWidth, canvas.clientHeight);
const { environment, camera } = engine;
environment.sun.direction = [-0.45, 0.62, 0.64];
environment.sun.color = [5.2, 4.6, 3.8];
environment.sky = 3;
environment.exposure = 0.95;
environment.fogDensity = 0;
environment.rain = environment.wetness = 0;

const level = LEVELS.find((l) => l.id === "clock")!;
const kit = new Kit(engine, level.id, n("texels", 128));
const floor = new Model();
floor
  .flat(kit.stuff.plain({ baseColor: [0.3, 0.36, 0.33], roughness: 0.95 }))
  .box([0, -0.5, 0], [60, 0.5, 60]);
kit.place(floor);

const wanted = (params.get("pose") ?? "stand").split(",");
const gap = n("gap", 1.7);
const heroes: { hero: Hero; x: number; left: number }[] = [];
for (const [i, one] of wanted.entries()) {
  const [pose, seconds = "0.5"] = one.split("@");
  const left = pose!.startsWith("left");
  const name = left ? pose!.slice(4) : pose!;
  const x = (i - (wanted.length - 1) / 2) * gap;
  const world = new World({ ...level, goal: [x + 1, 0] });
  world.state[S.face] = left ? -1 : 1;
  world.state[S.water] = 4;
  for (const [key, value] of Object.entries(POSES[name]!))
    world.state[S[key as keyof typeof S]] =
      key === "vx" || key === "wall" ? value * (left ? -1 : 1) : value;
  const hero = await createHero(kit, world);
  const kind = EVENTS[name];
  hero.update(1 / 60, 0.3, x, 0);
  if (kind) hero.show({ kind, x, y: 0, n: 1 });
  heroes.push({ hero, x, left: Number(seconds) });
}
await kit.stuff.ready;
await engine.ready();
let time = 0.3;
for (let more = true; more;) {
  more = false;
  time += 1 / 60;
  for (const h of heroes) {
    if (h.left <= 0) continue;
    h.left -= 1 / 60;
    h.hero.update(1 / 60, time, h.x, 0);
    more = true;
  }
}
const turn = (n("turn", 0) * Math.PI) / 180;
camera.fov = 0.3;
const far = n(
  "near",
  (gap * wanted.length + 0.6) / 0.3 / (canvas.clientWidth / canvas.clientHeight),
);
const middle = n("look", 0.72);
camera.target.set([0, middle, 0]);
camera.position.set([Math.sin(turn) * far, middle + n("up", 0.18) * far, Math.cos(turn) * far]);
let frames = 0;
const draw = (): void => {
  for (const h of heroes) h.hero.update(0, time, h.x, 0);
  kit.flush();
  engine.lens.focus = far;
  engine.lens.aperture = 0;
  engine.render(1 / 60);
  if (++frames < n("frames", 10)) requestAnimationFrame(draw);
  else requestAnimationFrame(() => Object.assign(globalThis, { drawn: true }));
};
requestAnimationFrame(draw);
