/** Who comes in which loop, from which hour of the clock. What came once comes again in every later loop. */
import type { Chance } from "./chance";
import { FOES, KINDS, type Kind, LOOP, LOOPS, PURSE, type Rules } from "./tuning";

export interface Guest {
  tick: number;
  kind: Kind;
  /** Metres to the side of the gate. */
  aside: number;
}
export interface Party {
  /** 1 to 12. */
  hour: number;
  guests: Guest[];
}
/** No foe comes in the last seconds: it could not get anywhere. */
const LAST = LOOP - 360;

function fill(chance: Chance, loop: number, purse: number): Guest[] {
  const open = KINDS.filter((k) => FOES[k].from <= loop && k !== "moth");
  // One kind gives the party its face, moths fill it up. The newest kind is met at once.
  const newest = open.filter((k) => FOES[k].from === loop);
  const main = newest.length > 0 ? chance.some(newest, 1) : chance.some(open, 1);
  const second = chance.some(open, 1);
  let left = purse;
  const kinds: Kind[] = [];
  for (const [kind, share] of [
    [main[0], 0.5],
    [second[0], 0.2],
  ] as const) {
    if (!kind) continue;
    for (let spent = 0; spent + FOES[kind].price <= purse * share; spent += FOES[kind].price) {
      kinds.push(kind);
      left -= FOES[kind].price;
    }
  }
  while (left >= 1) {
    kinds.push("moth");
    left -= 1;
  }
  const mixed = chance.some(kinds, kinds.length);
  const waves = 1 + chance.below(4);
  return mixed.map((kind, i) => {
    const at = i / mixed.length;
    // Evenly, or in crowds with a pause between them.
    const crowd = Math.floor(at * waves) / waves;
    const when = waves === 1 ? at : crowd + (at - crowd) * 0.45;
    return {
      kind,
      tick: Math.floor(45 + when * (LAST - 45)),
      aside: chance.between(-1.9, 1.9),
    };
  });
}

export function parties(chance: Chance, rules: Rules): Party[] {
  const out: Party[] = [];
  const hours: number[] = [];
  for (let loop = 0; loop < LOOPS; loop++) {
    // An hour that nobody has come from, and not beside the last one: one has to move.
    const last = hours.at(-1) ?? 0;
    const free = Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => {
      const apart = Math.abs(h - last);
      return !hours.includes(h) && (loop === 0 || Math.min(apart, 12 - apart) > 1);
    });
    const hour = chance.some(free.length > 0 ? free : [last], 1)[0]!;
    hours.push(hour);
    const guests = fill(chance, loop, PURSE[loop]! * rules.purse);
    if (loop === 3) guests.push({ tick: 90, kind: "queen", aside: 0 });
    if (loop === LOOPS - 1) {
      guests.push({ tick: 60, kind: "midnight", aside: 0 });
      if (rules.both) guests.push({ tick: 300, kind: "queen", aside: 1 });
    }
    guests.sort((a, b) => a.tick - b.tick);
    out.push({ hour, guests });
  }
  if (rules.twice) {
    const hour = ((out.at(-1)!.hour + 5) % 12) + 1;
    out.push({ hour, guests: fill(chance, LOOPS - 1, PURSE[2]! * rules.purse).toSorted((a, b) => a.tick - b.tick) }); // prettier-ignore
  }
  return out;
}

/** "12 moths, 3 beetles", the grandest first. */
export function describe({ guests }: Party): { kind: Kind; count: number }[] {
  const counts = new Map<Kind, number>();
  for (const { kind } of guests) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts]
    .map(([kind, count]) => ({ kind, count }))
    .toSorted((a, b) => KINDS.indexOf(b.kind) - KINDS.indexOf(a.kind));
}
