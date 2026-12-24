/** The Heron from outside: a bush plane on floats. */
import { type Material, type MaterialId, PaneLook } from "@vektor/engine";
import { Flag, FLOAT_STRIDE, Plane } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import type { Making } from "../index";
import type { Joint } from "../rig";
import { buildPilot } from "../kite/pilot";
import { EYE as KITE_EYE } from "../kite/shape";
import { Skin } from "../shape";
import { buildBody } from "./body";
import { buildEngine, buildPropeller, propellerDisc } from "./engine";
import { buildFloats } from "./floats";
import { rearWindows, sideWindows, windscreen } from "./glass";
import { createKit, type Kit } from "./kit";
import { buildLamps } from "./lamps";
import {
  LIVERIES,
  LIVERY_PAINTS,
  liveryMaterial,
  type LiveryPaint,
  type PlainPaint,
  plainMaterials,
} from "./materials";
import { EYE } from "./shape";
import { buildTail } from "./tail";
import { buildWings } from "./wings";

const DEG = Math.PI / 180;
/** Above this the blades are only a blur. */
const BLUR = 4;
/** Metres a second: slower than this on the water the water rudders are down. */
const TAXI = 9;

const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));

/** Water on a paint: darker, and it mirrors. */
const soak = (m: Material): Material => ({
  ...m,
  baseColor: [m.baseColor[0] * 0.62, m.baseColor[1] * 0.64, m.baseColor[2] * 0.66],
  roughness: (m.roughness ?? 0.8) * 0.45,
  clearcoat: 1,
});

/** The Kite's pilot, moved to the Heron's seat. */
function pilot(kit: Kit): Joint {
  const by: V3 = [EYE[0] - KITE_EYE[0], EYE[1] - KITE_EYE[1], EYE[2] - KITE_EYE[2]];
  const move = ([x, y, z]: V3): V3 => [x + by[0], y + by[1], z + by[2]];
  const made: { paint: PlainPaint; joint: Joint; skin: Skin }[] = [];
  const head = buildPilot({
    root: kit.root,
    joint: (pivot: V3, axis?: V3) => kit.joint(move(pivot), axis),
    skin: (paint: PlainPaint, joint: Joint) => {
      let found = made.find((m) => m.paint === paint && m.joint === joint);
      if (!found) made.push((found = { paint, joint, skin: new Skin() }));
      return found.skin;
    },
  } as unknown as Parameters<typeof buildPilot>[0]);
  for (const { paint, joint, skin } of made) kit.skin(paint, joint, "outside").append(skin, move);
  return head;
}

export function createOutside({ engine, rig, craft, params }: Making) {
  const kit = createKit(rig);
  buildBody(kit);
  buildEngine(kit);
  const wings = buildWings(kit);
  const tail = buildTail(kit);
  const rudders = buildFloats(kit);
  const propeller = buildPropeller(kit);
  const head = pilot(kit);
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
  /** Below the waterline: darker and glossy while wet. Its materials are the liveries dry, then the liveries wet. */
  const hulls: { choose(index: number): void }[] = [];
  /** Seconds until it has dried. */
  let soaked = 0;
  /** What is thin, flush or inside throws no shadow worth its price. */
  const flush = new Set(["stripe", "gap", "dark", "letter", "wingLetter", "scum"]);
  for (const { joint, paint, group, local } of kit.heaps()) {
    const livery = (LIVERY_PAINTS as readonly string[]).includes(paint);
    const materials = livery
      ? LIVERIES.map((scheme, i) =>
          material(`${paint} ${i}`, () => liveryMaterial(paint as LiveryPaint, scheme)),
        )
      : material(paint, () => plain[paint as PlainPaint]);
    const hull = paint === "floatWet" || paint === "bottom";
    const soakedToo = hull
      ? LIVERIES.map((scheme, i) =>
          material(`${paint} ${i} wet`, () => soak(liveryMaterial(paint as LiveryPaint, scheme))),
        )
      : [];
    const batch = rig.add(
      local.build(),
      hull ? [materials as MaterialId[], soakedToo].flat() : materials,
      {
        on: joint,
        group,
        shadow: group === "always" && !flush.has(paint),
      },
    );
    if (hull) hulls.push(batch);
    else if (livery) painted.push(batch);
  }
  let livery = 0;
  const setLivery = (index: number): void => {
    livery = Math.max(0, Math.min(LIVERIES.length - 1, Math.trunc(index) || 0));
    for (let i = 0; i < painted.length; i++) painted[i]!.choose(livery);
    dress();
  };
  function dress(): void {
    const wet = soaked > 0 ? LIVERIES.length : 0;
    for (let i = 0; i < hulls.length; i++) hulls[i]!.choose(livery + wet);
  }
  setLivery(Number(params.get("livery") ?? 0));

  const panes = [windscreen(), sideWindows(), rearWindows()].map((skin) =>
    rig.pane({ kind: "glass", mesh: skin.build() }),
  );
  const disc = rig.pane({ kind: "blades", mesh: propellerDisc().build() });
  const lamps = lampsFor(engine, craft);

  const [rightFlex, leftFlex] = wings.flex;
  const [rightFlap, leftFlap] = wings.flaps;
  const [rightAileron, leftAileron] = wings.ailerons;
  const [rightStrut, leftStrut] = wings.struts;
  const [rightSteer, leftSteer] = rudders.steer;
  const [rightLift, leftLift] = rudders.lift;
  /** 0 down in the water, 1 pulled up. */
  let raised = -1;
  let turned = 0;

  return {
    setLivery,
    get livery(): number {
      return livery;
    },
    joints: { wings, tail, rudders, propeller, head },
    update(): void {
      const { weather, floats, flags, roll, pull, rudder, flaps, dt } = craft;

      const dipped = floats[Plane.floats]! > 0 || floats[Plane.floats + FLOAT_STRIDE]! > 0;
      const was = soaked > 0;
      soaked = dipped ? 60 : Math.max(0, soaked - dt);
      if (was !== soaked > 0) dress();

      rightAileron.angle = -roll * (roll > 0 ? 24 : 15) * DEG;
      leftAileron.angle = roll * (roll > 0 ? 15 : 24) * DEG;
      tail.elevator.angle = -pull * 24 * DEG;
      tail.rudder.angle = rudder * 25 * DEG;
      rightFlap.angle = leftFlap.angle = flaps * 35 * DEG;
      rightFlap.shift = leftFlap.shift = flaps * 0.12;

      const bend = clamp((floats[Plane.load]! - 1) * 0.3, 0.75) * DEG;
      rightFlex.angle = bend;
      leftFlex.angle = -bend;
      rightStrut.angle = bend;
      leftStrut.angle = -bend;

      const wanted = flags & Flag.floats && craft.airspeed < TAXI ? 0 : 1;
      raised = raised < 0 ? wanted : raised + clamp(wanted - raised, dt * 1.2);
      rightLift.angle = leftLift.angle = -raised * 105 * DEG;
      rightSteer.angle = leftSteer.angle = rudder * 30 * DEG;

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
        look[0] = 0.3;
        look[1] = 0.42;
        look[2] = 0.38;
        look[PaneLook.opacity] = 0.08;
        look[PaneLook.wet] = Math.max(weather.rain, 0);
        look[PaneLook.speed] = craft.airspeed;
        look[PaneLook.worn] = 0.6;
        look[PaneLook.inside] = craft.view.inside ? 1 : 0;
        look[PaneLook.mirrored] = 0.4;
        look[PaneLook.mirrored + 1] = -1.08;
        look[PaneLook.mirrored + 2] = -0.66;
        look[PaneLook.mirrored + 3] = weather.lamps * 0.01;
        look[PaneLook.crept]! += dt * craft.airspeed * 0.01;
      }
      const look = disc.look;
      look[0] = 0.07;
      look[1] = 0.072;
      look[2] = 0.078;
      look[PaneLook.opacity] = Math.max(0.7, 1 - turns * 0.01);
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
