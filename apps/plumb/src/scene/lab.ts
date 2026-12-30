/**
 * Pim alone, for `node lab.mjs out.png "pose=stand,walk@0.5,left"`. `pose`: names below, `@` and the seconds that it has lasted. `turn`
 * degrees around Pim, `up` how high the eye is, `near` a smaller number comes closer, `gap` between two.
 */
import { createEngine } from "@vektor/engine";
import { type Event, MOVE, type World } from "../core/world";
import { Kit, Model } from "../look/kit";
import { createPim, LANE, type Pim } from "./pim";
import { createStock } from "./stock";
import { MAKE } from "./things";

interface Pose {
  is?: Partial<Record<"face" | "speed" | "hopping" | "held" | "done", number>>;
  lean?: number;
  event?: Event["kind"];
}
const POSES: Readonly<Record<string, Pose>> = {
  stand: {},
  left: { is: { face: -1 } },
  walk: { is: { speed: MOVE.speed } },
  hop: { is: { hopping: 16 } },
  carry: { is: { held: 0, speed: MOVE.laden } },
  acorns: { is: { held: 1 } },
  tilt: { lean: 0.35 },
  no: { event: "no" },
  glad: { event: "cut" },
  cheer: { is: { done: 90 }, event: "light" },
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

const kit = new Kit(engine, n("texels", 128));
const stock = createStock(kit);
const floor = new Model();
floor
  .flat(kit.stuff.plain({ baseColor: [0.3, 0.36, 0.33], roughness: 0.95 }))
  .box([0, -0.5, 0], [60, 0.5, 60]);
kit.place(floor);
const things = MAKE.map((make) => kit.moverOf(make(stock), 4));

const wanted = (params.get("pose") ?? "stand").split(",");
const gap = n("gap", 1.7);
const all: { pim: Pim; left: number; carry: number }[] = [];
for (const [i, one] of wanted.entries()) {
  const [name = "stand", seconds = "0.7"] = one.split("@");
  const { is, lean = 0, event } = POSES[name]!;
  const x = (i - (wanted.length - 1) / 2) * gap;
  const world = { face: 1, speed: 0, hopping: 0, held: -1, done: 0, stop: null, ...is };
  const pim = createPim(kit, world as unknown as World, {
    x,
    y: 0,
    lean,
    matrices: new Float32Array(),
  });
  if (event) pim.show({ kind: event, x, y: 0, n: 1 });
  all.push({ pim, left: Number(seconds), carry: world.held < 0 ? -1 : things[world.held]! + i });
}
await kit.stuff.ready;
await engine.ready();
let time = 0.3;
for (let more = true; more;) {
  more = false;
  time += 1 / 60;
  for (const h of all) {
    if (h.left <= 0) continue;
    h.left -= 1 / 60;
    h.pim.update(1 / 60, time);
    more = true;
  }
}
const turn = (n("turn", 0) * Math.PI) / 180;
camera.fov = 0.3;
const far = n(
  "near",
  (gap * wanted.length + 0.4) / 0.3 / (canvas.clientWidth / canvas.clientHeight),
);
const middle = n("look", 0.55);
camera.target.set([0, middle, LANE]);
camera.position.set([
  Math.sin(turn) * far,
  middle + n("up", 0.15) * far,
  LANE + Math.cos(turn) * far,
]);
let frames = 0;
const draw = (): void => {
  for (const { pim, carry } of all) {
    pim.update(0, time);
    if (carry >= 0) pim.carries(carry);
  }
  kit.flush();
  engine.lens.focus = far;
  engine.lens.aperture = 0;
  engine.render(1 / 60);
  if (++frames < n("frames", 8)) requestAnimationFrame(draw);
  else requestAnimationFrame(() => Object.assign(globalThis, { drawn: true }));
};
requestAnimationFrame(draw);
