/**
 * The Burn: a miners' camp in a red hollow after 23 years of afternoon. What can be climbed is dressed stone by stone
 * and never stands far in front of the simulation's solids.
 */
import { runNow, type Steps } from "../../steps";
import type { Engine } from "@vektor/engine";
import { Place, type Valley } from "@vektor/longshadow-wasm";
import type { Sim } from "@vektor/shell";
import type { Part } from "../../game";
import { Site, type Stuff } from "../kit";
import { type Block, blocksOf, dress, underground } from "../kit/ruin";
import { awnings, mine, pithead, school, scree, shaded, stand } from "./camp";
import { belfry, driedMud, lining, rim, stairs } from "./cistern";
import { orchard } from "./orchard";
import { context, type Name } from "./shapes";
import { terraces } from "./terraces";

/** Roles in crates/longshadow/src/places/burn.rs. */
const Role = {
  rim: 0,
  lining: 1,
  step: 2,
  post: 3,
  cloth: 4,
  mine: 5,
  terrace: 6,
  tree: 7,
  crown: 8,
  furniture: 9,
  stone: 10,
  belfry: 11,
  crag: 12,
} as const;

/** `SolidKind` of the mirror's stand and of rock, as the blocks say what they are made of. */
const METAL = 4;
const STONE = 0;

/** Names of their own: materials are shared by name among all places. */
const STUFF: Readonly<Record<Name, Stuff>> = {
  burnRed: { surface: "r_red", baseColor: [0.8, 0.7, 0.68], roughness: 1, tiling: 1 / 11 },
  burnStone: { surface: "r_crag", baseColor: [0.66, 0.5, 0.37], roughness: 1, tiling: 1 / 13 },
  // Paving: calmer than the walls.
  burnSlab: { surface: "plaster", baseColor: [0.5, 0.39, 0.3], roughness: 1, tiling: 1 / 5 },
  burnWood: { surface: "r_oldwood", baseColor: [0.62, 0.5, 0.4], roughness: 1 },
  burnMetal: { baseColor: [0.17, 0.1, 0.055], roughness: 0.48, metallic: 0.7 },
  burnLinen: { baseColor: [0.56, 0.47, 0.33], roughness: 0.95 },
  burnLeaf: { baseColor: [0.085, 0.14, 0.022], roughness: 0.65 },
  burnFruit: { baseColor: [0.36, 0.075, 0.045], roughness: 0.55 },
};

export const createBurn = (engine: Engine, sim: Sim, valley: Valley): Part =>
  runNow(buildBurn(engine, sim, valley));

export function* buildBurn(engine: Engine, sim: Sim, valley: Valley): Steps<Part> {
  const blocks = blocksOf(sim.solids, Place.burn);
  const site = new Site(engine, [620, 90, 380], STUFF);
  const ctx = context(site, valley);
  const of = (role: number): Block[] => blocks.filter((b) => b.role === role);

  const walls = of(Role.lining).filter((b) => b.half[1] > 2);
  lining(ctx, walls);
  rim(ctx, of(Role.rim));
  yield;
  stairs(ctx, of(Role.step));
  belfry(ctx, of(Role.belfry));
  driedMud(ctx);

  yield;
  const mineBlocks = of(Role.mine);
  mine(
    ctx,
    mineBlocks.filter((b) => b.made !== STONE),
  );
  // Leaning into each other and into the hill: no edge of a box is left. One by one, because a broken rock does not fill
  // its box, so what a neighbour covers must stay.
  for (const crag of of(Role.crag))
    dress(
      site,
      [crag],
      { [Role.crag]: { as: "rock", stuff: "burnRed", cell: 0.85, rough: 0.12 } },
      underground(valley),
    );
  yield;
  const posts = of(Role.post);
  stand(
    ctx,
    posts.filter((b) => b.made === METAL),
  );
  // The school's poles stand taller than wide apart from the awnings', which run to the ground of the stone.
  const wooden = posts.filter((b) => b.made !== METAL);
  const schoolPosts = wooden.slice(0, 6);
  const furniture = of(Role.furniture);
  school(ctx, schoolPosts, of(Role.cloth), furniture.slice(0, 3));
  pithead(ctx, furniture.slice(3));
  yield;
  awnings(ctx, wooden.slice(6));
  terraces(ctx, of(Role.terrace));
  yield;
  shaded(ctx, of(Role.stone));
  orchard(ctx, of(Role.tree), of(Role.crown)[0]!);
  yield;
  scree(ctx);

  yield;
  site.finish();
  // Nothing of its own moves: mirrors, wheel, grate and the running cloths are held things of the kit.
  return { update() {} };
}
