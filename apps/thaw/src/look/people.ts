/** Somebody on the screen: clothes on bones, things in hands, and the way they move. */
import type { Character, Engine } from "@vektor/engine";
import type { Foe, Hero } from "../core/world";
import type { Plan } from "./body";
import { type Kit, matrix } from "./kit";
import { Motion } from "./motion";
import { B, BONES, type Pose, Rig } from "./rig";

export type { Doing } from "../core/world";
export type { FoeKind } from "../core/tuning";
export type HeroLike = Pick<Hero, "state" | "t" | "vx" | "vy" | "dir" | "way" | "toX" | "toY" | "fromX" | "fromY">; // prettier-ignore
export type FoeLike = Pick<Foe, "doing" | "t" | "long" | "dir" | "way" | "armed">;

export interface Shape {
  plan: Plan;
  /** First slot of each rigid piece, and which copy is next. */
  slots: number[];
  used: number;
  count: number;
}
/** What `count` people of one kind share. */
export function shapeOf(kit: Kit, plan: Plan, count: number): Shape {
  return { plan, slots: plan.rigid.map((r) => kit.mover(r.model, count, r.shadow ?? true)), used: 0, count }; // prettier-ignore
}
export class Person {
  readonly bodies: Character[];
  readonly matrices: Float32Array;
  readonly motion: Motion;
  readonly rig: Rig;
  private readonly slots: number[];
  constructor(
    engine: Engine,
    private readonly kit: Kit,
    readonly shape: Shape,
  ) {
    const { plan } = shape;
    // The rig keeps what is between two calls of its own (sheath, swing), so everybody has one.
    this.rig = new Rig(plan.rig.frame);
    this.motion = new Motion(this.rig);
    this.bodies = [];
    for (const { skin, material } of plan.skins) this.bodies.push(engine.addCharacter(skin, material, this.bodies[0])); // prettier-ignore
    this.matrices = this.bodies[0]!.matrices as Float32Array;
    const own = shape.used++;
    if (own >= shape.count) throw new Error("more people than there are pieces for");
    this.slots = shape.slots.map((s) => s + own);
    this.hide();
  }
  hide(): void {
    for (const b of this.bodies) b.visible = false;
    for (const s of this.slots) this.kit.hide(s);
  }
  /** Somebody who does not move at all: once is enough. */
  statue(pose: Pose, x: number, y: number, z: number, yaw: number): void {
    this.motion.pose.set(pose);
    this.motion.yaw = yaw;
    this.motion.z = z;
    this.draw(x, y);
  }
  /** Writes bones and pieces; `size` 1 is as the plan has it. */
  draw(x: number, y: number, size = 1, more = 0): void {
    const { rig, motion, matrices, kit } = this;
    const { plan } = this.shape;
    const s = plan.size * size;
    rig.solve(matrices, motion.pose, x, y, motion.z + more, motion.yaw, s, motion.tail);
    for (const b of this.bodies) b.visible = true;
    for (const [i, r] of plan.rigid.entries()) {
      const slot = this.slots[i]!;
      if (r.on === "tool") kit.matrices.set(rig.tool, slot * 16);
      else if (r.on === "lantern") kit.matrices.set(rig.lantern, slot * 16);
      else {
        const o = B[r.on] * 16;
        for (let k = 0; k < 16; k++) kit.matrices[slot * 16 + k] = matrices[o + k]!;
      }
    }
  }
  /** Lies aslant in the ice, for somebody who only stands there. */
  static readonly bones = BONES;
}
export { matrix };
