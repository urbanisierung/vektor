/**
 * The ball, the things of the officials and the prints and clubs alone, for `PAGE=ball-lab.html node lab.mjs out.png "view=near,mid,far"`.
 * Views: `near` 0.5 m, `mid` 3 m, `far` 60 m through a narrow lens, `gantry` the same through a wide one, `held`, `sheet` (the prints, `zoom` and `x`, `y` pick a part),
 * `skin` (the ball's picture), `clubs`. `home`, `away`, `sky`, `hour` as in the game.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Match } from "@vektor/football-wasm";
import { Mesher } from "@vektor/shell";
import { fixtureOf } from "../../fixture";
import type { Stage } from "../../part";
import { createBall } from "../ball";
import { crestOf } from "../../clubs/crests";
import { paint } from "../../clubs/drawing";
import { CLUBS } from "../../clubs/list";
import { squadOf } from "../../clubs/squads";
import { boneRest, OFFICIAL } from "../body/person";
import { drawPrints, paintSponsor } from "../body/prints";
import { createHeld, palmOf } from "../held";
import { ORANGE, paintBall, WHITE } from "./paint";

const params = new URLSearchParams(location.search);
const views = (params.get("view") ?? "near").split(",");
const view = document.getElementById("view") as HTMLCanvasElement;
const page = globalThis as unknown as { drawn: number; next(): void };
page.drawn = -1;

const fixture = fixtureOf(params);
const engine = await createEngine({
  canvas: view,
  quality: { tier: (params.get("tier") as Tier | null) ?? "low", renderScale: 1 },
});
engine.resize(view.clientWidth, view.clientHeight);
const { environment, camera } = engine;
environment.sun.direction = [-0.55, 0.6, -0.58];
environment.sun.color = [3, 2.7, 2.2];
environment.sky = 3.2;
environment.exposure = 0.9;
environment.rain = environment.wetness = fixture.sky === "rain" ? 1 : 0;

const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const floor = new Mesher();
floor.box([0, -0.1, 0], [40, 0.1, 40]);
const ground = engine.createTransforms(1);
ground.write(identity);
engine.addBatch({
  mesh: engine.addMesh(floor.build()),
  material: engine.addMaterial({ baseColor: [0.05, 0.11, 0.025], roughness: 0.95 }),
  transforms: ground,
  instances: new Uint32Array([0]),
});

const floats = new Float32Array(64);
floats.set([0, 0.11, 0], Match.pos);
floats.set(
  [0.2, 0.35, 0.1, 0.91].map((v) => v / Math.hypot(0.2, 0.35, 0.1, 0.91)),
  Match.rot,
);
const ball = createBall({ engine, seen: { floats }, fixture } as unknown as Stage);

// The four things, each in its own hand, side by side.
const rest = boneRest(OFFICIAL, 1);
const palm = palmOf(rest);
const held = [1, 2, 3, 4].map((which, i) => {
  const holder = createHeld(engine, rest);
  const m = identity.slice();
  m.set([(i - 1.5) * 0.35 - palm[0] + 4, 1 - palm[1], -palm[2]], 12);
  return { holder, which, m };
});
for (const h of held) h.holder.update(h.which, h.m, 0);

const SHOTS: Record<string, readonly number[]> = {
  near: [0.06, 0.34, -0.44, 0, 0.11, 0, 0.6],
  close: [0, 0.2, -0.24, 0.02, 0.12, 0, 0.6],
  mid: [0.4, 1.1, -2.75, 0, 0.11, 0, 0.6],
  far: [0, 22, -56, 0, 0.11, 0, 0.09],
  gantry: [0, 22, -56, 0, 0.11, 0, 0.6],
  held: [4.1, 1.05, -1.6, 4, 0.9, 0, 0.6],
};

function sheet(source: OffscreenCanvas): void {
  const flat = document.createElement("canvas");
  [flat.width, flat.height] = [innerWidth, innerHeight];
  flat.style.cssText = "position:fixed;left:0;top:0";
  document.body.append(flat);
  const c = flat.getContext("2d")!;
  c.fillStyle = "#566";
  c.fillRect(0, 0, flat.width, flat.height);
  const zoom = Number(params.get("zoom") ?? flat.width / source.width);
  c.drawImage(
    source,
    -Number(params.get("x") ?? 0) * zoom,
    -Number(params.get("y") ?? 0) * zoom,
    source.width * zoom,
    source.height * zoom,
  );
}

/** Every crest and sponsor, on its club's shirt. */
function clubs(): OffscreenCanvas {
  const all = new OffscreenCanvas(1600, 900);
  const c = all.getContext("2d")!;
  CLUBS.forEach((club, i) => {
    c.save();
    c.translate((i % 4) * 400, Math.floor(i / 4) * 225);
    c.fillStyle = club.home.shirt;
    c.fillRect(0, 0, 400, 225);
    paint(c as unknown as CanvasRenderingContext2D, crestOf(club), 0, 0, 192);
    // As large as on the gantry's screen.
    c.save();
    c.translate(200, 20);
    c.scale(0.25, 0.25);
    paint(c as unknown as CanvasRenderingContext2D, crestOf(club), 0, 0, 192);
    c.restore();
    const words = new OffscreenCanvas(576, 192);
    const w = words.getContext("2d")!;
    paintSponsor(w, club);
    w.globalCompositeOperation = "source-in";
    w.fillStyle = club.home.print;
    w.fillRect(0, 0, 576, 192);
    c.drawImage(words, 100, 130, 270, 90);
    c.restore();
  });
  return all;
}

const draw = async (i: number): Promise<void> => {
  const name = views[i]!;
  if (name === "clubs") sheet(clubs());
  else if (name === "skin") sheet(paintBall(fixture.sky === "snow" ? ORANGE : WHITE, 384));
  else if (name === "sheet") {
    const names = [fixture.home, fixture.away].flatMap((club) => squadOf(club).map((p) => p.name));
    names.splice(
      0,
      6,
      "Ødegård-Ångström",
      "Müller",
      "Žižek Šimić",
      "Çağlar Yılmaz",
      "Weiß",
      "Étienne De La Fontaine-Boulanger",
    );
    sheet(drawPrints({ clubs: [fixture.home, fixture.away], kits: fixture.kits, names }, 1));
  } else {
    const at = SHOTS[name]!;
    camera.position.set(at.slice(0, 3));
    camera.target.set(at.slice(3, 6));
    camera.fov = at[6]!;
    for (let f = 0; f < 4; f++) {
      ball.update([0, 0, 0, 0]);
      engine.render(1 / 60);
      await engine.context.device.queue.onSubmittedWorkDone();
    }
    console.log(`${name}: ${engine.stats.drawCalls} draws, ${engine.stats.triangles} triangles`);
  }
  page.drawn = i;
};
page.next = () => {
  if (page.drawn + 1 < views.length) void draw(page.drawn + 1);
};
void draw(0);
