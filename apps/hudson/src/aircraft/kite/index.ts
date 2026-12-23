/** The Kite: a light aircraft with a high wing. */
import { type Material, type MaterialId, PaneLook } from "@vektor/engine";
import { Plane, LEG_STRIDE } from "@vektor/hudson-wasm";
import type { Making } from "../index";
import { buildBody } from "./body";
import { buildPropeller, propellerDisc } from "./engine";
import { buildGear } from "./gear";
import { rearWindow, sideWindows, windscreen } from "./glass";
import { createKit } from "./kit";
import { buildLamps } from "./lamps";
import {
  LIVERIES,
  LIVERY_PAINTS,
  liveryMaterial,
  type LiveryPaint,
  type PlainPaint,
  plainMaterials,
} from "./materials";
import { buildPilot } from "./pilot";
import { buildTail } from "./tail";
import { buildWings } from "./wings";

const DEG = Math.PI / 180;
/** Above this the blades are only a blur. */
const BLUR = 4;

const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

export function createKite({ engine, rig, craft, params }: Making) {
  const kit = createKit(rig);
  buildBody(kit);
  const wings = buildWings(kit);
  const tail = buildTail(kit);
  const gear = buildGear(kit);
  const propeller = buildPropeller(kit);
  const head = buildPilot(kit);
  const lampsFor = buildLamps(kit, wings);

  const plain = plainMaterials();
  const made = new Map<string, MaterialId>();
  const material = (key: string, make: () => Material): MaterialId => {
    let id = made.get(key);
    if (id === undefined) {
      id = engine.addMaterial(make());
      made.set(key, id);
    }
    return id;
  };
  const painted: { choose(index: number): void }[] = [];
  for (const { joint, paint, group, local } of kit.heaps()) {
    const livery = (LIVERY_PAINTS as readonly string[]).includes(paint);
    const materials = livery
      ? LIVERIES.map((scheme, i) =>
          material(`${paint} ${i}`, () => liveryMaterial(paint as LiveryPaint, scheme)),
        )
      : material(paint, () => plain[paint as PlainPaint]);
    const batch = rig.add(local.build(), materials, {
      on: joint,
      group,
      // What is thin or inside throws no shadow worth its price.
      shadow: group === "always" && paint !== "stripe" && paint !== "gap" && paint !== "dark",
    });
    if (livery) painted.push(batch);
  }
  let livery = 0;
  const setLivery = (index: number): void => {
    livery = Math.max(0, Math.min(LIVERIES.length - 1, Math.trunc(index) || 0));
    for (let i = 0; i < painted.length; i++) painted[i]!.choose(livery);
  };
  setLivery(Number(params.get("livery") ?? 0));

  const panes = [windscreen(), sideWindows(), rearWindow()].map((skin) =>
    rig.pane({ kind: "glass", mesh: skin.build() }),
  );
  const disc = rig.pane({ kind: "blades", mesh: propellerDisc().build() });
  const lamps = lampsFor(engine, craft);

  const [rightFlex, leftFlex] = wings.flex;
  const [rightFlap, leftFlap] = wings.flaps;
  const [rightAileron, leftAileron] = wings.ailerons;
  const [rightStrut, leftStrut] = wings.struts;
  const rolled = new Float64Array(3);
  let turned = 0;

  return {
    setLivery,
    get livery(): number {
      return livery;
    },
    joints: { wings, tail, gear, propeller, head },
    update(): void {
      const { weather, floats, roll, pull, rudder, flaps, dt } = craft;

      // Right roll: right aileron up, left one down, up further than down.
      rightAileron.angle = -roll * (roll > 0 ? 24 : 15) * DEG;
      leftAileron.angle = roll * (roll > 0 ? 15 : 24) * DEG;
      tail.elevator.angle = -pull * 24 * DEG;
      tail.rudder.angle = rudder * 25 * DEG;
      for (let i = 0; i < 2; i++) {
        const flap = i ? leftFlap : rightFlap;
        flap.angle = flaps * 35 * DEG;
        flap.shift = flaps * 0.11;
      }

      // The wings carry the weight: a little bend with the load.
      const load = floats[Plane.load]!;
      const bend = clamp((load - 1) * 0.35, 0.8) * DEG;
      rightFlex.angle = bend;
      leftFlex.angle = -bend;
      rightStrut.angle = bend;
      leftStrut.angle = -bend;

      // Legs give, wheels turn.
      for (let i = 0; i < 3; i++) {
        const pressed = clamp(floats[Plane.legs + i * LEG_STRIDE]!, 0.16);
        const leg = gear.legs[i]!;
        if (i === 0) leg.shift = Math.max(0, pressed);
        else leg.angle = ((i === 1 ? -1 : 1) * Math.max(0, pressed)) / 0.88;
        const turns = floats[Plane.legs + i * LEG_STRIDE + 2]!;
        rolled[i] = (rolled[i]! + turns * dt) % 1;
        gear.wheels[i]!.angle = -rolled[i]! * Math.PI * 2;
      }
      gear.legs[0].angle = -clamp(floats[Plane.steer]!, 0.5);

      const turns = craft.turns;
      turned = craft.angle;
      propeller.shaft.angle = -turned;
      const blur = turns > BLUR;
      propeller.blades.visible = !blur;
      disc.show(blur);

      head.angle = -roll * 0.35;
      lamps.update();

      for (let i = 0; i < panes.length; i++) {
        const { look } = panes[i]!;
        look[0] = 0.32;
        look[1] = 0.42;
        look[2] = 0.4;
        look[PaneLook.opacity] = 0.07;
        look[PaneLook.wet] = Math.max(weather.rain, 0);
        look[PaneLook.speed] = craft.airspeed;
        look[PaneLook.worn] = 0.5;
        look[PaneLook.inside] = craft.view.inside ? 1 : 0;
        look[PaneLook.mirrored] = 0.315;
        look[PaneLook.mirrored + 1] = -1;
        look[PaneLook.mirrored + 2] = -0.56;
        look[PaneLook.mirrored + 3] = weather.lamps * 0.01;
        look[PaneLook.crept]! += craft.dt * craft.airspeed * 0.01;
      }
      const look = disc.look;
      // A dark grey that the sky lights, fainter the faster it turns.
      look[0] = 0.07;
      look[1] = 0.072;
      look[2] = 0.078;
      look[PaneLook.opacity] = Math.max(0.42, 0.85 - turns * 0.014);
      look[PaneLook.speed] = turns;
      look[PaneLook.worn] = 0.15;
      look[PaneLook.inside] = 3;
      look[PaneLook.mirrored] = turned;
      look[PaneLook.mirrored + 1] = 0.9;
      look[PaneLook.mirrored + 2] = 0.3;
      look[PaneLook.crept] = 0.75;
      look[PaneLook.crept + 1] = 0.55;
      look[PaneLook.crept + 2] = 0.16;
      look[PaneLook.crept + 3] = 0.085;
    },
  };
}
