/**
 * The ceremony's props on a stage like the control tower's, for `PAGE=podium.html node lab.mjs out.png "view=front&t=4"`.
 * `view`: names below or `x:y:z:x:y:z[:degrees]` in the tower's axes, y from the stage's floor. `t`: seconds into the
 * ceremony, `wave`: the chequered flag's time, `teams=0,3,5`, `seats=0,1,0`, `tier`, `settle`: frames per view.
 */
import { createEngine, type Tier } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { loadSurfaces } from "../surfaces";
import { LEVEL } from "../venue/models/pits-garage";
import { createPodium, STEPS } from "./podium";

const VIEWS: Record<string, readonly number[]> = {
  front: [7, 2.3, -6.6, 7, 2.15, 1.9, 44],
  winner: [6.2, 2.5, -2, 7, 2.15, 1.9, 40],
  close: [6.3, 2.7, -0.4, 7, 2.45, 1.8, 40],
  second: [8.6, 1.9, -0.9, 9.4, 1.55, 1.9, 40],
  third: [3.7, 1.7, -0.9, 4.6, 1.35, 1.9, 40],
  cup: [6.5, 2.9, 0.2, 7, 2.85, 1.7, 36],
  side: [2.6, 2.2, -0.2, 7, 1.9, 1.8, 40],
  back: [8.4, 2.6, 3.9, 7, 1.9, 1.8, 50],
  flags: [6.2, 3.2, -8, 7, 4.6, 1.2, 36],
  flag: [-4, 1.6, -3.2, -4, 2, 0, 40],
};
const params = new URLSearchParams(location.search);
const n = (key: string, or: number): number => Number(params.get(key) ?? or);
const list = (key: string, or: string): number[] => (params.get(key) ?? or).split(",").map(Number);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const begun = performance.now();
const engine = await createEngine({
  canvas,
  quality: { tier: (params.get("tier") as Tier | null) ?? "medium", renderScale: 1 },
});
engine.resize(canvas.clientWidth, canvas.clientHeight);
const { environment, camera } = engine;
environment.sun.direction = [-0.35, 0.55, -0.75];
environment.sun.color = [3.9, 3.1, 2.2];
environment.sky = 3;
environment.clouds = 0.35;
environment.fogDensity = 0.00006;
environment.rain = 0;
environment.wetness = 0;
await loadSurfaces(engine, n("texels", 256));

const lounge = LEVEL.lounge;
const still = engine.createTransforms(1);
still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
const block = (
  boxes: readonly (readonly [x: number, y: number, z: number, w: number, h: number, d: number])[],
  color: [number, number, number],
  roughness = 0.6,
): void => {
  const mesh = new Mesher();
  for (const [x, y, z, w, h, d] of boxes) mesh.box([x, y + h / 2, z], [w / 2, h / 2, d / 2], 0.012);
  engine.addBatch({
    mesh: engine.addMesh(mesh.build()),
    material: engine.addMaterial({ baseColor: color, roughness }),
    transforms: still,
    instances: new Uint32Array([0]),
  });
};
block([[0, -0.2, 0, 60, 0.2, 60]], [0.12, 0.12, 0.13], 0.9);
block([[11, lounge - 0.4, 6, 22, 0.4, 15]], [0.3, 0.29, 0.27], 0.8);
block(
  STEPS.map((s) => [7 + s.dx, lounge, 1.9, 2.3, s.high, 1.4] as const),
  [0.75, 0.75, 0.73],
  0.4,
);
block([[7, lounge, 4.3, 10, 3.3, 0.2]], [0.025, 0.03, 0.045], 0.5);
block([[7, lounge + 3.55, 2.7, 10.8, 0.2, 4.6]], [0.75, 0.75, 0.73], 0.4);

const podium = createPodium(
  engine,
  {
    tower: { x: 0, y: 0, z: 0, yaw: 0 },
    line: { x: -4, y: 1.2, z: 0, yaw: 0 },
  },
  false,
);
const teams = list("teams", "0,3,4");
const seats = list("seats", "0,1,0");
podium.invite(teams.map((team, i) => ({ team, seat: seats[i] ?? 0 })));

const views = (params.get("view") ?? "front").split(",");
const wait = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
const page = globalThis as unknown as { drawn: number; next(): void };
for (const [i, view] of views.entries()) {
  const [x, y, z, a, b, c, fov = 45] = (VIEWS[view] ?? view.split(":").map(Number)) as number[];
  // The flag at the line stands on the ground.
  const up = view === "flag" ? 0 : lounge;
  camera.position.set([x!, up + y!, z!]);
  camera.target.set([a!, up + b!, c!]);
  camera.fov = (fov * Math.PI) / 180;
  engine.lens.cut = true;
  for (let k = 0; k < n("settle", 6); k++) {
    podium.update(n("t", 6));
    podium.wave(true, n("wave", 0.35));
    engine.render(1 / 60);
    await wait();
  }
  await engine.context.device.queue.onSubmittedWorkDone();
  console.log(
    view,
    engine.stats.triangles,
    "triangles",
    `${((performance.now() - begun) / 1000).toFixed(0)} s`,
  );
  const next = new Promise<void>((done) => (page.next = done));
  page.drawn = i;
  await next;
}
