import type { Choice, FlagId, Node, Spot, Talk, When } from "./types";

/** What the story can see of the sim. */
export interface World {
  has(flag: FlagId): boolean;
  readonly hour: number;
  readonly lamp: boolean;
}

export function holds(when: When | undefined, world: World): boolean {
  if (!when) return true;
  if (when.lamp !== undefined && when.lamp !== world.lamp) return false;
  if (when.hours && !when.hours.includes(world.hour as never)) return false;
  for (const f of when.has ?? []) if (!world.has(f)) return false;
  for (const f of when.not ?? []) if (world.has(f)) return false;
  if (when.any && !when.any.some((f) => world.has(f))) return false;
  for (const [first, of, least] of when.count ?? [])
    if (count(world, first, of) < least) return false;
  return true;
}

export function count(world: World, first: number, of: number): number {
  let n = 0;
  for (let i = 0; i < of; i++) if (world.has(first + i)) n++;
  return n;
}

export function spotOf(talk: Talk, world: World): Spot | undefined {
  return talk.spots.find((s) => holds(s.when, world));
}

export interface Line {
  who: string;
  text: string;
  /** Only with the last bubble of a node. */
  choices: readonly Choice[];
}

export interface Running {
  /** Null when the talk is over. */
  readonly line: Line | null;
  /** The next bubble, or the choice with this index in `line.choices`. */
  next(choice?: number): void;
  /** Tam walks away. What was read to its end counts. */
  leave(): void;
}

const NONE: readonly Choice[] = [];

export function run(
  talk: Talk,
  world: World,
  set: (flag: FlagId) => void,
  cover: () => void = () => {},
): Running {
  let node: Node | undefined;
  let bubble = 0;
  let line: Line | null = null;

  const show = (): void => {
    if (!node) {
      line = null;
      return;
    }
    const last = bubble === node.say.length - 1;
    // What she is being told counts for her answers already.
    const sets = node.sets ?? [];
    const told: World = {
      has: (f) => sets.includes(f) || world.has(f),
      hour: world.hour,
      lamp: world.lamp,
    };
    line = {
      who: node.who ?? talk.person,
      text: node.say[bubble]!,
      choices: last && node.choices ? node.choices.filter((c) => holds(c.when, told)) : NONE,
    };
  };
  const enter = (id: string | undefined): void => {
    node = id === undefined ? undefined : talk.nodes[id];
    bubble = 0;
    show();
  };
  const read = (): void => {
    node?.sets?.forEach(set);
    if (node?.covers) cover();
  };

  enter(talk.start.find((s) => holds(s.when, world))?.node);
  return {
    get line() {
      return line;
    },
    next(choice) {
      if (!node || !line) return;
      if (bubble < node.say.length - 1) {
        bubble++;
        return show();
      }
      const picked = choice === undefined ? undefined : line.choices[choice];
      if (line.choices.length > 0 && !picked) return;
      read();
      if (picked?.covers) cover();
      enter(picked ? picked.to : node.to);
    },
    leave() {
      if (node && bubble === node.say.length - 1) read();
      enter(undefined);
    },
  };
}
