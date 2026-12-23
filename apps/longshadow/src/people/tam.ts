/** Tam on screen: body, moves, cloth and tools, driven by the hero of the sim. */
import type { Engine } from "@vektor/engine";
import { Act, Hero, HeroBit } from "@vektor/longshadow-wasm";
import { carry, createActor, createParasol, createProp, local, type Materials } from "./actor";
import { Cloth } from "./cloth";
import { TAM } from "./figures";
import type { Ground, Motion } from "./gait";
import type { Ray } from "./hold";
import { Mover } from "./moves";
import { apply } from "./pose";
import { ARM, bone } from "./skeleton";

/** In the palm of the right hand, along the fingers' grip. */
const palm = (rest: Float32Array, side: 1 | -1): [number, number, number] => {
  const h = bone(side > 0 ? "handR" : "handL") * 3;
  return [
    rest[h]! + side * (ARM[0] * 0.075 - 0.034),
    rest[h + 1]! + ARM[1] * 0.075 - 0.01,
    rest[h + 2]! - 0.004,
  ];
};

export function createTam(
  engine: Engine,
  materials: Materials,
  env: { ground: Ground; ray: Ray },
  fine = 0.6,
) {
  const actor = createActor(engine, materials, TAM, fine);
  const { rig } = actor;
  const mover = new Mover(rig, env);
  const cloth = new Cloth(rig, true, { hem: true, scarf: true, plait: true });
  const lamp = createProp(engine, materials, "lamp");
  const striker = createProp(engine, materials, "striker");
  const rolled = createProp(engine, materials, "parasolClosed");
  const satchel = createProp(engine, materials, "satchel");
  const parasol = createParasol(engine, materials);

  const hips = bone("hips");
  const chest = bone("chest");
  const handR = bone("handR");
  // On the coat, so that they swing with it.
  const hem = [bone("hem7_0"), bone("hem3_0")] as const;
  const at = {
    lamp: local([-0.245, 0.985, -0.05], [0, 1, 0], [0, 0, -1]),
    satchel: local([0.255, 1.0, 0.03], [0, 1, 0], [1, 0, 0]),
    // Head up at the back of the belt.
    striker: local([0.13, 0.93, 0.2], [0.42, 0.9, 0.05], [0, 0, 1]),
    // Across the back, the spike over the left shoulder.
    rolled: local([0.2, 0.93, 0.185], [-0.48, 0.87, 0.02], [0, 0, 1]),
    hit: local(palm(rig.rest, 1), [0, 0.12, -1], [-1, 0, 0]),
    hold: local(palm(rig.rest, 1), [0.1, 0.1, -1], [-1, 0, 0]),
  };
  const zero = new Float32Array(16);
  const motion: Motion = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, nx: 0, ny: 1, nz: 0 };
  const root = new Float32Array(3);
  /** Where her light is. */
  const light = new Float32Array(3);

  return {
    rig,
    mover,
    light,
    update(floats: Float32Array, dt: number, time: number): void {
      const m = motion;
      root[0] = m.x = floats[Hero.pos]!;
      root[1] = m.y = floats[Hero.pos + 1]!;
      root[2] = m.z = floats[Hero.pos + 2]!;
      m.yaw = floats[Hero.yaw]!;
      m.vx = floats[Hero.vel]!;
      m.vy = floats[Hero.vel + 1]!;
      m.vz = floats[Hero.vel + 2]!;
      m.nx = floats[Hero.normal]!;
      m.ny = floats[Hero.normal + 1]!;
      m.nz = floats[Hero.normal + 2]!;
      const act = floats[Hero.act]!;
      const bits = floats[Hero.bits]!;
      mover.update(dt, floats, m);
      apply(rig, mover.pose, root, m.yaw);
      const { wind } = engine.environment;
      const wet = act === Act.swim || act === Act.dive;
      cloth.update(dt, wet ? 0 : wind[0], wet ? 0 : wind[1], time);
      actor.commit();

      if (bits & HeroBit.lampSet) lamp.matrix.set(zero);
      else carry(lamp.matrix, rig, hem[1], at.lamp);
      lamp.commit();
      for (let c = 0; c < 3; c++) light[c] = lamp.matrix[12 + c]! - (c === 1 ? 0.13 : 0);
      carry(satchel.matrix, rig, hem[0], at.satchel);
      satchel.commit();
      const strikes = act === Act.strike || act === Act.heavy;
      carry(striker.matrix, rig, strikes ? handR : hips, strikes ? at.hit : at.striker);
      striker.commit();
      const { open } = mover;
      const out = open > 0.01;
      if (out || bits & HeroBit.planted) rolled.matrix.set(zero);
      else carry(rolled.matrix, rig, chest, at.rolled);
      rolled.commit();
      if (out) {
        carry(parasol.matrix, rig, handR, at.hold);
        if (act === Act.glide || !(bits & HeroBit.guards))
          upright(parasol.matrix, m, floats[Hero.bank]!);
      }
      parasol.update(open);
    },
  };
}

/** Turns the shaft over her head, tilted a little into the way she flies. */
function upright(out: Float32Array, m: Motion, bank: number): void {
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  const right = Math.sin(bank) * -0.7;
  const ahead = 0.1 + 0.02 * Math.min(10, Math.hypot(m.vx, m.vz));
  const made = local(
    [out[12]!, out[13]!, out[14]!],
    [c * right - s * ahead, 1, -s * right - c * ahead],
    [-s, 0, -c],
  );
  out.set(made);
}
