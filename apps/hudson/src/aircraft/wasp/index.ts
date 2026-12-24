/** The Wasp: a small sightseeing helicopter for two in front and two behind. */
import { type Material, type MaterialId, PaneLook } from "@vektor/engine";
import { LEG_STRIDE, Plane } from "@vektor/hudson-wasm";
import type { Making } from "../index";
import { buildBody, glass } from "./body";
import { createCabin } from "./cabin";
import { buildInside } from "./inside";
import { createKit, type Kit } from "./kit";
import { buildLamps } from "./lamps";
import {
  LIVERIES,
  LIVERY_PAINTS,
  liveryMaterial,
  type LiveryPaint,
  type PlainPaint,
  waspMaterials,
} from "./materials";
import { BLADES, buildMainRotor, buildTailRotor, mainDisc, tailDisc } from "./rotor";
import { PANEL, SKID } from "./shape";
import { buildSkids, CROSS, ELBOW } from "./skids";
import { buildTail } from "./tail";

const TURN = Math.PI * 2;
/** Turns per second above which the blades are only a blur. */
const BLUR = 3.5;
/** The sim's rotor at work. */
const FULL = 6.4;
/** Of the front and rear skid's ends in the sim. */
const FEET = [-1.2, 1.1] as const;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Meshes, materials and batches. */
function paint({ engine, rig }: Making, kit: Kit) {
  const plain = waspMaterials();
  const made = new Map<string, MaterialId>();
  const material = (key: string, make: () => Material): MaterialId => {
    let id = made.get(key);
    if (id === undefined) made.set(key, (id = engine.addMaterial(make())));
    return id;
  };
  const painted: { choose(index: number): void }[] = [];
  for (const { joint, paint: name, group, local } of kit.heaps()) {
    const livery = (LIVERY_PAINTS as readonly string[]).includes(name);
    const materials = livery
      ? LIVERIES.map((scheme, i) =>
          material(`${name} ${i}`, () => liveryMaterial(name as LiveryPaint, scheme)),
        )
      : material(name, () => plain[name as PlainPaint]);
    const batch = rig.add(local.build(), materials, {
      on: joint,
      group,
      // What is thin or inside throws no shadow worth its price.
      shadow: group === "always" && name !== "stripe" && name !== "gap" && name !== "dark",
    });
    if (livery) painted.push(batch);
  }
  return painted;
}

export function createOutside(making: Making) {
  const { engine, rig, craft, params } = making;
  const kit = createKit(rig);
  buildBody(kit);
  buildTail(kit);
  const main = buildMainRotor(kit);
  const tail = buildTailRotor(kit);
  const skids = buildSkids(kit);
  const controls = buildInside(kit);
  const lamps = buildLamps(kit);
  const painted = paint(making, kit);

  let livery = 0;
  const setLivery = (index: number): void => {
    livery = clamp(Math.trunc(index) || 0, 0, LIVERIES.length - 1);
    for (let i = 0; i < painted.length; i++) painted[i]!.choose(livery);
  };
  setLivery(Number(params.get("livery") ?? 0));

  const panes = glass().map((skin) => rig.pane({ kind: "glass", mesh: skin.build() }));
  const disc = rig.pane({ kind: "blades", mesh: mainDisc().build() }, main.disc.z);
  const small = rig.pane({ kind: "blades", mesh: tailDisc().build() });
  /** `?rotor=`: turns per second to show, for stills of the blades at rest. */
  const held = params.has("rotor") ? Number(params.get("rotor")) : null;
  let angle = held === null ? 0 : Number(params.get("azimuth") ?? 0);
  let tailAngle = 0;

  return {
    setLivery,
    get livery(): number {
      return livery;
    },
    joints: { main, tail, skids, controls },
    update(): void {
      const { floats, weather, roll, pull, dt } = craft;
      const turns = held ?? craft.turns;
      const speed = clamp(turns / FULL, 0, 1);
      angle = (angle + turns * dt * TURN) % TURN;
      const tailTurns = held === null ? floats[Plane.tailTurns]! : held * 6;
      tailAngle = (tailAngle + tailTurns * dt * TURN) % TURN;

      const back = floats[Plane.disc]!;
      const right = floats[Plane.disc + 1]!;
      const lever = floats[Plane.collective]!;
      const load = clamp(floats[Plane.load]!, -0.5, 3);
      const spun = speed * speed;
      // At rest they hang; turning, they cone up with what they carry.
      const cone = spun * (0.012 + 0.016 * load);
      const rest = 1 - spun;
      main.head.angle = angle;
      for (let k = 0; k < BLADES; k++) {
        const { flap, pitch, bend } = main.blades[k]!;
        const psi = angle + (k / BLADES) * TURN;
        const cyclic = (-right * Math.cos(psi) + back * Math.sin(psi)) * spun;
        flap.angle = cone - 0.022 * rest + cyclic;
        bend.angle = spun * 0.006 * load - 0.032 * rest;
        pitch.angle = (lever - 0.3) * 0.16 - (back * Math.cos(psi) + right * Math.sin(psi)) * 0.5;
      }
      main.plate.x.angle = back * 0.7;
      main.plate.z.angle = -right * 0.7;
      main.plate.x.shift = lever * 0.045;
      main.plate.ring.angle = angle;
      for (let k = 0; k < BLADES; k++) {
        const psi = angle + (k / BLADES) * TURN + 0.55;
        main.links[k]!.shift =
          lever * 0.045 - 0.7 * 0.17 * (right * Math.cos(psi) - back * Math.sin(psi));
      }
      main.disc.x.angle = back;
      main.disc.z.angle = -right;
      main.disc.x.shift = 5 * 0.6 * (cone - 0.03);
      tail.head.angle = tailAngle;

      const blur = turns > BLUR;
      // The grips stay; only the blades themselves are a blur.
      for (let k = 0; k < BLADES; k++) {
        const { inner, bend } = main.blades[k]!;
        inner.visible = !blur;
        bend.visible = !blur;
      }
      disc.show(blur);
      tail.blades.visible = tailTurns <= BLUR;
      small.show(tailTurns > BLUR);

      // The legs give: each cross tube's half turns at the belly, and its skid follows.
      for (let i = 0; i < 2; i++) {
        const { side, skid, halves } = skids.sides[i]!;
        // The sim's legs: front left, front right, back left, back right.
        const foot = side > 0 ? 1 : 0;
        const front = clamp(floats[Plane.legs + foot * LEG_STRIDE]!, 0, 0.14);
        const rear = clamp(floats[Plane.legs + (foot + 2) * LEG_STRIDE]!, 0, 0.14);
        const slope = (rear - front) / (FEET[1] - FEET[0]);
        const middle = front - slope * FEET[0];
        skid.shift = middle;
        skid.angle = -slope;
        for (let k = 0; k < 2; k++)
          halves[k]!.angle = (side * (middle + slope * CROSS[k]!)) / (SKID.x - ELBOW);
      }

      controls.cyclic.angle = pull * 0.09;
      controls.collective.angle = -(lever - 0.4) * 0.22;
      controls.head.angle = -roll * 0.35;
      lamps(engine, craft);

      for (let i = 0; i < panes.length; i++) {
        const { look } = panes[i]!;
        look[0] = 0.32;
        look[1] = 0.42;
        look[2] = 0.4;
        look[PaneLook.opacity] = 0.06;
        look[PaneLook.wet] = Math.max(weather.rain, 0);
        look[PaneLook.speed] = craft.airspeed;
        look[PaneLook.worn] = 0.4;
        look[PaneLook.inside] = craft.view.inside ? 1 : 0;
        look[PaneLook.mirrored] = PANEL.shield.y;
        look[PaneLook.mirrored + 1] = PANEL.shield.front;
        look[PaneLook.mirrored + 2] = PANEL.shield.back;
        look[PaneLook.mirrored + 3] = weather.lamps * 0.01;
        look[PaneLook.crept]! += dt * craft.airspeed * 0.01;
      }
      const look = disc.look;
      look[0] = 0.05;
      look[1] = 0.052;
      look[2] = 0.058;
      look[PaneLook.opacity] = 0.9;
      look[PaneLook.speed] = turns;
      // Wider than a blade: the eye holds more than the shutter.
      look[PaneLook.worn] = 0.065;
      look[PaneLook.inside] = BLADES;
      look[PaneLook.mirrored] = angle;
      look[PaneLook.mirrored + 1] = 0.13;
      look[PaneLook.mirrored + 2] = 0.02;
      look[PaneLook.crept] = 0.6;
      look[PaneLook.crept + 1] = 0.36;
      look[PaneLook.crept + 2] = 0.02;
      look[PaneLook.crept + 3] = 0.03;
      const little = small.look;
      little[0] = 0.4;
      little[1] = 0.38;
      little[2] = 0.36;
      little[PaneLook.opacity] = 0.85;
      little[PaneLook.speed] = tailTurns;
      little[PaneLook.worn] = 0.13;
      little[PaneLook.inside] = 2;
      little[PaneLook.mirrored] = tailAngle;
      little[PaneLook.mirrored + 1] = 0.16;
      little[PaneLook.mirrored + 2] = 0.16;
      little[PaneLook.crept] = 0.6;
      little[PaneLook.crept + 1] = 0.02;
      little[PaneLook.crept + 2] = 0.015;
      little[PaneLook.crept + 3] = 0.16;
    },
  };
}

export const createWasp = (making: Making): readonly { update(): void }[] => [
  createOutside(making),
  createCabin(making),
];
