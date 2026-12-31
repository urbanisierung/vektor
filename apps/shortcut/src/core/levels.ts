/** Five gardens, eight nights each. The mazes are drawn by hand: the signs stand in `maze.ts`, `mirrored` doubles the left half. */
import { mirrored } from "./maze";
import type { Goal, Night } from "./world";

export type GardenName = "parterre" | "kitchen" | "terraces" | "glasshouse" | "lawn";
export interface Garden {
  id: GardenName;
  name: string;
  says: string;
  /** What is different here. */
  rule: string;
}
export const GARDENS: readonly Garden[] = [
  {
    id: "parterre",
    name: "The Parterre",
    says: "Clipped box, white gravel, a moon that sees everything.",
    rule: "Long grass hides you and slows you. Short grass is quick, for everybody.",
  },
  {
    id: "kitchen",
    name: "The Kitchen Garden",
    says: "Brick walls that are still warm, beans, marrows, and somebody who listens.",
    rule: "Sprinklers wash your track away and drown the engine. Wet grass is slow.",
  },
  {
    id: "terraces",
    name: "The Terraces",
    says: "Stairs, still water, mist before the first light.",
    rule: "Down a step is quick, and nobody can ride back up it. Herons wade.",
  },
  {
    id: "glasshouse",
    name: "The Glasshouse",
    says: "Warm as breath in here. You can hear it grow.",
    rule: "The grass grows back. Have enough of it short at the same time.",
  },
  {
    id: "lawn",
    name: "The Great Lawn",
    says: "Lanterns, a band, two hundred guests, and the party is about to begin.",
    rule: "When a rocket goes up, the animals stand and stare.",
  },
];
export interface Level extends Omit<Night, "seed"> {
  id: string;
  name: string;
  garden: GardenName;
  /** What one has to do, in a line. */
  says: string;
  /** Shown once at the beginning. */
  tip?: string;
  /** Seconds for the third rosette. */
  par: number;
}
const MOW: Goal = { kind: "mow" };
type Draft = Omit<Level, "id" | "garden" | "par">;

const parterre: Draft[] = [
  {
    name: "First Cut",
    goal: MOW,
    says: "Mow every path.",
    tip: "Turn early: press the next direction before the corner, and the mower takes it by itself.",
    maze: mirrored(`
########
#. . . .
# --- --
#. .|. .
# - - --
#. . . .
# - ----
#. . . @
########`),
  },
  {
    name: "Something Rustles",
    goal: MOW,
    pace: 0.9,
    says: "Mow every path. The fox follows your track.",
    tip: "The fox has a nose, no eyes to speak of. Your track smells for nine seconds: get ahead of it, hold the blades up in long grass, and it has lost you.",
    maze: mirrored(`
##########
#. . .|. f
# --- - --
#. .|. . .
# - - ---
#.|. .|. .
# - - - -#
#. .|. .|#
# - --- --
#. . . . @
##########`),
  },
  {
    name: "The Whetstone",
    goal: MOW,
    pace: 0.94,
    says: "Mow every path. The shed sharpens your blades.",
    tip: "Over the whetstone, and for nine seconds you clip whoever comes too near. Every clip makes the blades blunter.",
    maze: mirrored(`
############
#. . . . . .
# --- - ----
#. . .|. . f
# - - - ----
#S|. . .|. .
# - - --- -
#. .|.|. . .
# --- - - --
#. . . .|. @
############`),
  },
  {
    name: "Lost Balls",
    goal: { kind: "balls" },
    says: "Find the six croquet balls in the long grass.",
    tip: "You only want the balls. Every patch that you leave standing is a place to vanish in.",
    maze: `
#######################
#. . . . .|. . . .|. .#
# --- --- - - --- - - #
#o|. .|. . .|. . . .|o#
# - - - ------- - - - #
#. .|. . . f . . .|. .#
# --- - - ### - - --- #
#. . .|. .|#|. .|. . .#
# - - --- ### --- - - #
#.|. . . . S . . .|. .#
# --- - ----- - - - --#
#. .|.|. . . . .|.|. .#
# - - - --- --- - --- #
#o .|. .|. @ .|. . . o#
# ----- - --- --- --- #
#. . . o . . . . o . .#
#######################`,
  },
  {
    name: "The Heron",
    goal: MOW,
    says: "Mow every path. Something tall stands at the corner.",
    tip: "The heron sees as far as the grass is short. Leave a tuft standing in a long lane, and its eye ends there.",
    maze: mirrored(`
##############
#. . . . . . .
# --- ----- -
#. .|. . .|. .
# - - - - - --
#.|. . .|. . h
# - --- - - ##
#. . .|S . .|#
# --- - --- ##
#. . .|. .|. .
# - - - - - -
#.|. . .|. . .
# --- --- - --
#. . . . .|. @
##############`),
  },
  {
    name: "Daisies",
    goal: { kind: "picture", spare: 2 },
    says: "Mow around the daisies. Two may go, no more.",
    tip: "Hold the blades up and you ride over grass and flowers without cutting them. And whoever does that has vanished.",
    maze: mirrored(`
##############
#. . .|. . . .
# --- - -----
#. . . * * . .
# - - ------ -
#.|. * . . * .
# - -     - -
#. .|* . f . *
# - -       -
#. . * . . . .
# --- -     --
#. .|. * . . .
# - - - -   -
#S|. . .|* . .
# --- - --- -
#. . . . . * @
##############`),
  },
  {
    name: "Before the Gardener",
    goal: { kind: "gate", share: 0.5 },
    dawn: 150,
    says: "Mow half, then out by the gate before it gets light.",
    maze: `
###########################
#. . . .|. . G . .|. . . .#
# --- - - ------- - - --- #
#. .|. . .|. . .|. . .|. .#
# - - --- - --- - --- - - #
#h|. .|. . . . . . .|. .|.#
# - --- ----- ----- --- - #
#. . . .|S .|#|. .|. . . .#
# --- - - - ### - - - --- #
#. .|. . .|. . . .|. .|. .#
# - - --- - --- - --- - - #
#.|. .|. . . f . . .|. .|.#
# --- - ----- ----- - --- #
#. . . .|. . . . .|. . . .#
# - --- - --- - - - --- - #
#. . . . . . @|. . . . . .#
###########################`,
  },
  {
    name: "The Vixen",
    goal: { kind: "great" },
    says: "Clip the great fox three times.",
    tip: "Her nose is better than your engine. Lead her in a circle past a whetstone.",
    maze: mirrored(`
##############
#. . . . . . f
# --- - --- -
#S .|. .|. . .
# - - - - ---
#. .|.|. . . .
# --- - --- --
#. . . .|. . .
# --- - - - ##
#. .|. . .|.|#
# - - --- - ##
#. .|. .|. . .
# - - - - ---
#. .|.|S .|. .
# --- --- - --
#. . . . . . @
##############`),
  },
];

const kitchen: Draft[] = [
  {
    name: "Beans",
    goal: MOW,
    says: "Mow between the rows. The goose has good ears.",
    tip: "The ring around the goose is how far she hears you. Mowing is loud. Blades up in long grass, and she hears nothing.",
    maze: mirrored(`
##############
#. . . . . . .
# - - ----- -
#.|.|. . . .|g
# - - ----- -
#.|.|. . . .|.
# - - ----- -
#. . . .|. . .
# - - - - -- -
#.|.|. S . . .
# - - ----- -
#.|.|. . . .|.
# - - ----- -
#. . . . . . @
##############`),
  },
  {
    name: "Turn on the Water",
    goal: MOW,
    says: "Mow every path. Water washes your track away.",
    tip: "Ride through a sprinkler with the fox behind you, and he loses you.",
    maze: mirrored(`
##############
#. . . .|. . .
# --- - - ----
#f . .|. . . w
# - - --- - -
#.|. . . .|. .
# - ----- ---
#. .|S . . . .
# - - ---- ---
#. . . w . .|#
# --- - - - ##
#. . .|. .|. .
# - - - - - -
#. .|. . .|. .
# --- - --- --
#. . . . . . @
##############`),
  },
  {
    name: "Marrows",
    goal: { kind: "balls" },
    says: "Somebody hid the prize marrows. Find all seven.",
    maze: `
###########################
#. . . o . . . . . . o . .#
# --- - - --- --- - - --- #
#. .|. .|. . . .|. .|. .|.#
# - ##### - - - #=### - - #
#.|.|###|. .|w . .|###|.|.#
# - ##### - - - ##### - - #
#o . . . . .|. . . . . . o#
# - --- --- - --- --- - - #
#.|. . .|. . S . .|. . .|.#
# - --- - --- - --- --- - #
#. o|. . . .|g . . .|. . .#
# --- --- - - - - --- --- #
#. . . . . . . . . . . . .#
# - ##### --- - - ##### - #
#.|.|###|. . w . .|###|. .#
# - ##### - - --- ##### - #
#. . . . .|. @ . . o . . f#
###########################`,
  },
  {
    name: "The Lost Guest",
    goal: { kind: "hedgehog" },
    says: "Lead the hedgehog home to the leaves.",
    tip: "He only walks where it is short, and he follows you. Near an animal he curls up and waits.",
    maze: `
###########################
#G . .|. . . . . . .|. . .#
# --- - ----- ----- - - - #
#. .|. . .|. . . .|. .|. .#
# - ----- - --- - - --- - #
#. . . .|. .|. .|. . . .|.#
# --- - ----- - --- - --- #
#. .|. . . f .|. . .|. . .#
# - ----- - ----- --- - - #
#. . . .|. .|S . . . .|. .#
# --- - - - - --- ----- - #
#. . . .|. . .|. . . . . .#
# - ----- ----- - --- --- #
#.|. . . . w . .|. .|. . .#
# --- - --- - --- - - - - #
#. . . . . . . @ . .|. . H#
###########################`,
  },
  {
    name: "Two in the Lettuce",
    goal: MOW,
    says: "Mow every path. She calls, he runs.",
    maze: mirrored(`
################
#. . . . . . . .
# - --- - --- --
#. .|. .|. . . g
# - - - --- - -
#.|. .|. . .|. .
# - ---- -- - -
#. . . . .|. .|S
# --- --- - - -
#. .|w .|. . . .
# - - - - --- --
#. . .|. . .|. f
# --- - --- - -
#. . . . .|. . .
# - --- - - ---
#.|. . .|. . . .
# --- - --- - --
#. . . . . . . @
################`),
  },
  {
    name: "A Heart of Clover",
    goal: { kind: "picture", spare: 2 },
    says: "Leave the clover standing. Seen from above it says something.",
    maze: mirrored(`
##############
#. . . . . . .
# - --- --- -
#.|. * * .|. .
# - -     - -
#. * . . * . .
# - -       -
#.|* . . . * .
# - -     -
#. * . S . . *
# - -       -
#.|. * . . . .
# - - -     -
#. . . * . . .
# --- - -   -
#f . . . * . w
# - --- - - -
#.|. . . . * .
# --- --- - -
#. . . . . . *
# - --- --- --
#. . . . . . @
##############`),
  },
  {
    name: "Three Ears",
    goal: { kind: "gate", share: 0.6 },
    dawn: 170,
    says: "Mow three fifths and be at the back door before the cook.",
    maze: `
###########################
#. . . . . . G . . . . . .#
# - --- - ------- - --- - #
#.|. .|. . w . . . .|. .|.#
# - - ----- - ----- - - - #
#. .|. . .|. .|. . . .|. .#
# --- - - --- - --- --- - #
#g . .|.|. . . . .|. . . .#
# - --- ----- --- - --- --#
#. . .|S . .|. . . . . . g#
# --- - - - - ----- - - - #
#. . . .|. . . . .|. .|. .#
# - --- - ------- - ----- #
#. .|. . . w . . . . . . .#
# --- - ----- - ----- --- #
#. . . .|. . . .|. . . .|.#
# - - --- - --- - - - - - #
#. . . . .|. @ .|h .|. . .#
###########################`,
  },
  {
    name: "The Gander",
    goal: { kind: "great" },
    says: "Clip the great gander three times.",
    tip: "When he calls, everybody comes. Under a sprinkler he hears nothing.",
    maze: mirrored(`
################
#. . . . . . . .
# --- - --- - --
#. .|. .|w .|. .
# - - --- - - -
#S|. . .|. . . g
# - --- - ---- -
#. . .|. . . . .
# --- - --- ----
#. .|. . .|. . .
# - - --- - - -
#.|. .|. . .|. f
# - --- - ---- -
#. . . .|w . . .
# --- - - - - --
#. . .|S .|. . .
# - - --- - ---
#. .|. . . . . @
################`),
  },
];

const terraces: Draft[] = [
  {
    name: "Down the Steps",
    goal: MOW,
    says: "Mow every terrace.",
    tip: "Over the edge is quick, and whoever is behind you can't ride back up. Plan it: you can't either.",
    maze: mirrored(`
##############
#. . . . . . .
# - - - --- -
#. .|. . .|. f
#v### ###v###=
#. . . . . . .
# - --- - - -
#.|. .|. .|. S
#=### v ######
#. . . . .|. .
# --- - - - --
#. . . .|. . @
##############`),
  },
  {
    name: "The Boar",
    goal: MOW,
    says: "Mow every path. He charges in straight lines.",
    tip: "He paws before he runs. Step aside and let him break the hedge: a new shortcut.",
    maze: mirrored(`
##############
#. . . . . . b
# ----- --- --
#. .|. . .|. .
# - - - - - -
#S . .|. . . .
#v###=###v###
#.|. . . . .|~
# - ----- - ##
#. . .|. . .|~
#=### #=#####v
#. . . . .|. .
# --- - - - --
#. . . .|. . @
##############`),
  },
  {
    name: "Lily Water",
    goal: { kind: "balls" },
    says: "Seven croquet balls went down the steps.",
    maze: `
###############################
#. . . o .|. . . . .|. o . . .#
# --- --- - ##### - - --- --- #
#. .|. . . .|~ ~|. . . . .|. .#
# - - - - - ##### - --- - - - #
#o|. .|h . .|~ ~|. . . .|. . .#
#v###=### ### # ### ####=###v##
#. . . . . . . S . . . . . . .#
# - - ### --- --- --- ### - - #
#.|. .|~|. . . . . . .|~|. .|o#
# - - ### - - - - - - ### - - #
#. . . . .|. .|o . .|. . . . .#
#=###v## ####=###=### # ###v#=#
#. . .|. . . . . . . . .|. . .#
# --- - --- - --- - --- - --- #
#. o .|. . .|. @ .|b . .|. o .#
###############################`,
  },
  {
    name: "Mist",
    goal: MOW,
    says: "Mow every path between the ponds. Two herons wade.",
    maze: mirrored(`
################
#. . . h . . . .
# --- - - ### -
#. .|. . .|~|. .
# - ### - ### -
#. .|~|. . . . S
#v### ###=### ##
#. . . . . . . .
# - ##### - ---
#.|. ~ ~|. .|. .
# - ##### - - --
#. . . . . . . .
#=####v### ###v#
#. . . . .|. . .
# --- --- - - --
#. . . . . .|. @
################`),
  },
  {
    name: "Swan",
    goal: { kind: "picture", spare: 3 },
    says: "The white flowers are for the bride. Mow around them.",
    maze: `
###########################
#. . . . . . . . . . . . .#
# --- - - --- - --- - --- #
#f . .|. . . * * . . . .|.#
# - - -     - -   - - - - #
#. .|. . . . . * * . .|. .#
#=### # # # # # # # #####=#
#. . . . . . * * . . . . .#
# - - -   - - - -   - - - #
#. .|. . . * * . . . * . .#
# - - -               - - #
#S|. . * * * . . . * * . .#
# - - -               - - #
#. . . * * * * * * * . .|.#
#v# # # # # # # # # # ###v#
#. . . . * * * * * . . . .#
# --- - - - --- - - - --- #
#. . . . . . @ . . . . . b#
###########################`,
  },
  {
    name: "Stairs in the Dark",
    goal: { kind: "gate", share: 0.55 },
    dawn: 160,
    says: "Mow a good half and reach the top gate before the sun does.",
    maze: `
###############################
#. . . . . . . G . . . . . . .#
# --- - --- - --- - --- - --- #
#. .|. . . .|. h .|. . . .|. .#
###=###v#####v###=#######v#=###
#. . . . . . . . . . . . . . .#
# - --- - ##### - --- - --- - #
#. .|. . .|~ ~|. . . .|. . .|.#
# - - --- ##### - - --- - - - #
#.|. . . . . . .|S . . . .|. .#
#v###=#####v## ### ##=#####v# #
#. . . . . . . . . . . . . . .#
# - ----- - - - ----- ----- - #
#. . . . .|. .|f . . . . . . .#
###=#v#####=###v###=#####v#=###
#. . . . . . . . . . . . . . .#
# --- - --- - - - - --- - --- #
#. . .|. . . .|@ . . . .|. . b#
###############################`,
  },
  {
    name: "Home by Water",
    goal: { kind: "hedgehog" },
    says: "The hedgehog lives at the bottom. He can do steps, down.",
    maze: `
###########################
#H . . .|. . . . .|. . . .#
# - - - - - - - - - - - - #
#. .|. . . .|b|. . . .|. .#
#v###=###v### ###v###=###v#
#. . . . . . . . . . . . .#
# - - ##### - ##### - - - #
#.|. .|~ ~|. .|~ ~|. .|. .#
# - - ##### - ##### - - - #
#. . . . . . S . . . . . .#
#=###v### ###=### ###v###=#
#. . .|. . . . . . .|. . .#
# --- - - --- --- - - --- #
#. . . .|. . @ . .|. . . G#
###########################`,
  },
  {
    name: "The Old Boar",
    goal: { kind: "great" },
    says: "Clip the great boar three times.",
    tip: "He goes through everything thin. After an hour of him there is no maze left, so be quick.",
    maze: mirrored(`
################
#. . . . . . . b
# --- - --- - -
#. .|. .|. .|. .
# - - --- - ---
#S|. . . .|. . .
#v##=#####v###=
#. . . . . . . .
# - ##### - ---
#.|. ~ ~|. .|. .
# - ##### - - --
#. . . . . . . S
#=###v### ###=##
#. .|. . .|. . .
# - - - - - - --
#. . .|. . .|. @
################`),
  },
];

const glasshouse: Draft[] = [
  {
    name: "Warm Rain",
    goal: { kind: "hold", share: 0.8 },
    regrow: 42,
    says: "Have four fifths of the grass short at the same time.",
    tip: "It grows back after a while, oldest first. Go in rounds, not in spots.",
    maze: mirrored(`
############
#. . . . . .
# --- - ---
#. .|. .|. f
# - - --- --
#. . . . . .
# - --- ----
#.|S .|. . .
# - - - - -
#. .|. . .|.
# --- --- -
#. . . . . @
############`),
  },
  {
    name: "The Mole",
    goal: { kind: "hold", share: 0.8 },
    regrow: 50,
    says: "Have four fifths short at once. Something digs.",
    tip: "The ground trembles, then he is up. Where it is short he can't come through.",
    maze: mirrored(`
##############
#. . . . . . .
# - --- - ----
#. .|. . .|. m
# --- - --- -
#. . .|. . . .
# - --- - ----
#.|. .|S . . .
# - - - ----
#. .|. . . .|.
# --- ----- -
#. . .|. . . .
# - - - - - --
#. .|. . .|. @
##############`),
  },
  {
    name: "Orchids",
    goal: { kind: "picture", spare: 2 },
    says: "Nobody mows an orchid. Everything else has to go.",
    maze: mirrored(`
##############
#. . . . . . .
# - ---- ----
#. . * . .|m .
# - -   - - -
#.|* . * . . .
# - -   -   --
#. . * . . . *
# --- - -
#. .|. . . * .
# - - --- -
#S . .|. . . *
# --- - - - -
#. . . * . . .
# - --- - ---
#. .|. * * . f
# - - - - - -
#. . . . . . @
##############`),
  },
  {
    name: "Seeds",
    goal: { kind: "balls" },
    regrow: 30,
    says: "Nine giant seeds have rolled under the leaves.",
    maze: `
###########################
#o . . .|. . o . .|. . . o#
# - --- - --- --- - --- - #
#. .|. . . .|.|. . . .|. .#
# --- --- - - - - --- --- #
#. . .|. .|. . . .|. .|. .#
# - --- --- - - --- --- - #
#.|. . o .|.|S|.|. o . .|m#
# - --- - - - - - - --- - #
#. . .|. .|. . . .|. .|. .#
# --- --- - - - - --- --- #
#. .|. . . .|o|. . . .|. .#
# - --- - --- --- - --- - #
#. . . .|. .|.|. .|. . . .#
# --- - - - - - - - - --- #
#o . .|h . . @ . .|b . . o#
###########################`,
  },
  {
    name: "Ferns",
    goal: { kind: "hold", share: 0.8 },
    regrow: 85,
    says: "More than four fifths at once, with ears and noses about.",
    maze: mirrored(`
################
#. . . . . . . .
# --- - --- - -
#g .|. .|. . .|.
# - - --- --- -
#. . .|. . .|. .
# --- - - - - -
#. . . .|. .|. S
# - --- - --- --
#. .|. . .|. . .
# - - - --- - -
#.|. .|. . . .|.
# --- --- - - -
#. . .|. .|. . .
# - - - - --- --
#. .|. . . .|. f
# --- - --- - -
#. . . . . . . @
################`),
  },
  {
    name: "Through the Pipes",
    goal: { kind: "gate", share: 0.6 },
    regrow: 60,
    dawn: 140,
    says: "Three fifths short at once opens the far door.",
    maze: `
#############################
#. . . . . . . . . . .|. . G#
# --- - - --- - ----- - --- #
#. .|. .|. . .|. . .|. . .|.#
# - --- - - ----- - - - - - #
#. .|. . .|. . . .|. .|.|. .#
# --- - --- - - ----- - --- #
#m . .|. . .|. .|. . . . .|.#
# - - --- - --- - --- --- - #
#.|. . . .|. . S .|. . . . .#
# --- - ----- --- - - - --- #
#. . .|. . . .|. . .|.|. . b#
# - - - - - - - --- - - - - #
#. .|. .|.|. . . . .|. . .|.#
# --- - - - --- --- - --- - #
#. . . .|. . . .|. . . . . .#
# - --- --- - - - --- - --- #
#@ . . . . .|. . . . .|. . .#
#############################`,
  },
  {
    name: "Night Shift",
    goal: { kind: "hold", share: 0.85 },
    regrow: 100,
    says: "Nearly all of it at once. Everybody is awake.",
    maze: mirrored(`
################
#. . . . . . . .
# - --- ----- -
#.|. .|. . h|. .
# - - - - - - --
#. .|. . .|. . .
# --- --- - ---
#. . . .|. . . m
# - - - --- ----
#.|.|. .|S . . .
# - - - - - - -
#. . . . .|. .|.
# --- - - - ---
#. .|.|. . . . f
# - - - - --- --
#. . . .|. .|. .
# --- --- - - -
#. . . . . . . @
################`),
  },
  {
    name: "The Root of It",
    goal: { kind: "great" },
    regrow: 40,
    says: "Clip the great mole three times.",
    tip: "He only shows himself where it is long. Leave him one place, and be there with sharp blades.",
    maze: mirrored(`
##############
#. . . . . . m
# --- - - - -
#S . .|. .|. .
# - - - - ---
#. .|. . . . .
# --- - - - --
#. . . .|. . .
# - - - - - -
#. .|. .|. . S
# --- - - - --
#. . . . . . .
# - - - - ---
#. .|. .|. . .
# --- - - - --
#. . . . . . @
##############`),
  },
];

const lawn: Draft[] = [
  {
    name: "Garlands",
    goal: MOW,
    rockets: true,
    says: "Mow around the lanterns before the first car comes up the drive.",
    tip: "A whistle, then a rocket: they all look up. That's your moment.",
    maze: mirrored(`
################
#. . . . . . . .
#   --- - ---
#. . . .|. . . h
# - ###   ### -
#. .|#|. .|#|. .
# - ### - ### --
#. . . . . . . .
#   -     -   -
#. . .|S .|. . .
# - ### - ### --
#. .|#|. .|#|. b
# - ###   ### -
#. . . . . . . .
#   --- - ---
#. . . . . . . @
################`),
  },
  {
    name: "Croquet",
    goal: { kind: "balls" },
    rockets: true,
    says: "The guests want to play. Find the ten balls.",
    maze: `
###############################
#. . . o . . . . . . . o . . .#
#   - - - - - --- - - - - -   #
#. o|. . . .|. . . .|. . .|o .#
# - - --- - - - - - - --- - - #
#. . . . .|. . o . .|. . . . .#
# --- - --- - - - - --- - --- #
#f . .|. . . .|S|. . . .|. . g#
# - - - --- - - - - --- - - - #
#. .|. .|. . . . . . .|. .|. .#
# --- - - - --- --- - - - --- #
#o . . . .|. . o . .|. . . . o#
# - --- - --- - - --- - --- - #
#. .|. . . . .|.|. . . . .|. .#
# - - - - --- - - --- - - - - #
#. . . .|h . . . . . .|. . . .#
#   - --- - --- --- - --- -   #
#. . . . . . . @ . . . . . . m#
###############################`,
  },
  {
    name: "The Star",
    goal: { kind: "picture", spare: 3 },
    rockets: true,
    says: "The committee wants a star in the lawn. In flowers.",
    maze: mirrored(`
################
#. . . . . . . *
# - --- - - -
#. .|. . . . * .
# - - -       -
#* * * * * * . .
#   -       - -
#. * . . . . . .
# - -
#.|. * . . . S .
# - -         -
#. . . * . . . .
# - -
#f . . * . . . .
# - - -       --
#.|. * . . . * .
# - -       -
#. . * . * * . .
# - -   -     -
#. * * . . . . .
# - --- - - - --
#. . . . . . . @
################`),
  },
  {
    name: "The Last Guest",
    goal: { kind: "hedgehog" },
    rockets: true,
    says: "He has an invitation. Bring him to the terrace.",
    maze: `
###############################
#. . . . . . . G . . . . . . .#
# --- --- - - - - - --- --- - #
#. .|. . .|. . . .|. . .|. . .#
# - - --- --- - --- --- - - --#
#h|. .|. . . .|. . . . .|.|. .#
# - --- - - --- --- - --- - - #
#. . . .|.|. . . . .|. . . .|b#
# --- - - - - - - - - - --- - #
#. .|. .|. .|#|S|#|. .|. . . .#
# - - --- - - - - - --- - --- #
#.|. . . .|. . . . .|. . .|. .#
# - --- - --- - --- - --- - - #
#. . .|. . . .|. . . . . .|.|.#
# --- - --- - - - - - --- - - #
#. . . . .|. .|.|. .|. .|. . .#
# - - --- - --- --- - - - --- #
#H .|. . . . . @ . . . .|. . g#
###############################`,
  },
  {
    name: "Everybody",
    goal: MOW,
    rockets: true,
    pace: 0.94,
    says: "Mow every path. All of them came.",
    maze: mirrored(`
##################
#. . . . . . . . .
# --- - --- - ---
#f .|. .|. .|. . g
# - - --- - --- -
#. . .|. . . . .|S
# --- - - --- - -
#. . . .|. .|. . .
# - --- --- - ---
#.|. .|. . . .|. .
# - - - - - --- -
#. .|. . .|S . . .
# --- - --- - - --
#. . .|. . .|. . h
# - - --- - --- -
#.|. . . .|. . . .
# --- - - - - - --
#. . .|. .|. .|. m
# - - --- - --- -
#. .|. . . . . . .
# - --- - --- - --
#. . . . . . . . @
##################`),
  },
  {
    name: "The Drive",
    goal: { kind: "gate", share: 0.7 },
    rockets: true,
    dawn: 200,
    says: "The first cars are at the bridge. Most of it, then to the front steps.",
    maze: `
###############################
#. . . . . .|G . . . . . . . .#
# --- - - - - - - - - - --- - #
#. . .|. .|. . . .|. .|. . .|.#
# - - --- - --- --- --- - - - #
#. .|. . . . . . . . . . .|. .#
# --- --- ----- --- --- --- - #
#b . .|. .|#####|. . .|. . . f#
# - - - - - ##### - - - - - - #
#. .|. . S|#####|S . .|. . . .#
# - - - - - ##### - - - - - - #
#. . .|. .|#####|. . .|. . . .#
# --- --- ----- --- --- --- - #
#. .|. . . . . . . . . . .|. .#
# - - --- - --- --- --- - - - #
#g .|. . .|. . . . . .|. . .|.#
# --- - - - - - - - - - --- - #
#. . . .|. .|. @ .|. .|. . . h#
###############################`,
  },
  {
    name: "Confetti",
    goal: MOW,
    rockets: true,
    pace: 1.04,
    says: "Mow every path, and quickly. The band is tuning.",
    maze: mirrored(`
##################
#. . . . . . . . .
#   - --- - - -
#. .|. .|. .|. . .
# - - - - - - ---
#. . . .|. . .|. h
# --- - - --- - -
#. . .|. . .|. . .
# - - --- - - ---
#.|. . . .|. .|. S
# - - --- --- - -
#. .|. . . . . .|.
# --- - --- - - -
#b . .|. . .|.|. .
# - - - - - - - --
#. .|. .|. . . . f
# - - - - --- ---
#. . . .|. . .|. .
#   --- - - -
#. . . . . . . . @
##################`),
  },
  {
    name: "The Hedge Dragon",
    goal: { kind: "dragon" },
    rockets: true,
    says: "The maze itself has got up. Cut it down to size.",
    tip: "Its body is a hedge that crawls, and the grass grows back behind it. With sharp blades ride into its side: everything behind the cut falls off.",
    maze: `
###############################
#. . . . . . . . . . . . . . .#
#                             #
#. . . . . . . D . . . . . . .#
#   ###                 ###   #
#. .|#|. . . . . . . . .|#|. .#
#   ###                 ###   #
#. . . . . . . . . . . . . . .#
#           -     -           #
#. . . . . .|. S .|. . . . . .#
#           -     -           #
#. . . . . . . . . . . . . . .#
#   ###                 ###   #
#. .|#|. . . . . . . . .|#|. .#
#   ###                 ###   #
#. S . . . . . . . . . . . S .#
#                             #
#. . . . . . . @ . . . . . . .#
###############################`,
  },
];

/** Seconds that the computer player needs without any tuning, times what a person may take. Written by `balance.test.ts`. */
const PARS: Readonly<Record<string, number>> = {
  "parterre-1": 17,
  "parterre-2": 47,
  "parterre-3": 53,
  "parterre-4": 25,
  "parterre-5": 61,
  "parterre-6": 86,
  "parterre-7": 45,
  "parterre-8": 35,
  "kitchen-1": 87,
  "kitchen-2": 86,
  "kitchen-3": 31,
  "kitchen-4": 35,
  "kitchen-5": 129,
  "kitchen-6": 112,
  "kitchen-7": 70,
  "kitchen-8": 37,
  "terraces-1": 68,
  "terraces-2": 69,
  "terraces-3": 49,
  "terraces-4": 84,
  "terraces-5": 88,
  "terraces-6": 78,
  "terraces-7": 34,
  "terraces-8": 32,
  "glasshouse-1": 42,
  "glasshouse-2": 49,
  "glasshouse-3": 105,
  "glasshouse-4": 42,
  "glasshouse-5": 112,
  "glasshouse-6": 61,
  "glasshouse-7": 89,
  "glasshouse-8": 53,
  "lawn-1": 86,
  "lawn-2": 32,
  "lawn-3": 120,
  "lawn-4": 35,
  "lawn-5": 166,
  "lawn-6": 86,
  "lawn-7": 134,
  "lawn-8": 98,
};

const of = (garden: GardenName, drafts: Draft[]): Level[] =>
  drafts.map((d, i) => {
    const id = `${garden}-${i + 1}`;
    return { ...d, id, garden, par: PARS[id] ?? 120 };
  });
export const LEVELS: readonly Level[] = [
  ...of("parterre", parterre),
  ...of("kitchen", kitchen),
  ...of("terraces", terraces),
  ...of("glasshouse", glasshouse),
  ...of("lawn", lawn),
];
export const levelOf = (id: string): Level | undefined => LEVELS.find((l) => l.id === id);
export const nightOf = (level: Level, more: Partial<Night> = {}): Night => ({
  ...level,
  seed: 1 + LEVELS.indexOf(level) * 7919,
  ...more,
});
