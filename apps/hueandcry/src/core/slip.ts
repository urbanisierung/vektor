/** The slip that every officer carries: what witnesses said, how sure it still is, and who fits. */
import type { Seen } from "./sight";
import { ALL_COATS, ALL_KINDS, ALL_PAINTS, COATS, type Deed, DEEDS, FADES, familyMask, HZ, KINDS, PAINTS, sizeMask, toneMask } from "./tuning"; // prettier-ignore

/** One witness's words. */
export interface Statement {
  tick: number;
  who: string;
  /** walker: from the street; police: seen by an officer; owner: whose car it was. */
  from: "walker" | "police" | "owner" | "above";
  street: string;
  x: number;
  z: number;
  deed: Deed;
  seen: Seen;
}
interface Field {
  value: number;
  tick: number;
}
const count = (mask: number): number => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};
const only = (mask: number): number => 31 - Math.clz32(mask);
export const WAYS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] as const; // prettier-ignore

/** What is known of a colour, as one would say it. "" when it says nothing. */
export function sayColour(mask: number): string {
  if (mask === ALL_PAINTS) return "";
  if (count(mask) === 1) return PAINTS[only(mask)]!.id;
  for (let i = 0; i < PAINTS.length; i++) {
    if (familyMask[i] === mask) return PAINTS[i]!.family === "light" ? "light-coloured" : PAINTS[i]!.family; // prettier-ignore
    if (toneMask[i] === mask) return PAINTS[i]!.tone;
  }
  return PAINTS.filter((_, i) => mask & (1 << i)).map((p) => p.id).join(" or "); // prettier-ignore
}
export function sayKind(mask: number): string {
  if (mask === ALL_KINDS) return "car";
  if (count(mask) === 1) return KINDS[only(mask)]!.says;
  const i = sizeMask.indexOf(mask);
  if (i >= 0) return { small: "small car", middle: "middling car", large: "big thing" }[KINDS[i]!.size]; // prettier-ignore
  return KINDS.filter((_, k) => mask & (1 << k)).map((k) => k.says).join(" or "); // prettier-ignore
}
const article = (word: string): string => (/^[aeiou]/.test(word) ? "an" : "a");

export class Slip {
  readonly statements: Statement[] = [];
  private readonly colourField: Field = { value: ALL_PAINTS, tick: 0 };
  private readonly kindField: Field = { value: ALL_KINDS, tick: 0 };
  private readonly coatField: Field = { value: ALL_COATS, tick: 0 };
  private plateField = { value: "?????", tick: 0 };
  private wayField = { value: -1, tick: 0, street: "" };
  /** On foot when last seen. */
  foot = false;
  tick = 0;
  /** Rises whenever something new is written on it. */
  version = 0;

  get empty(): boolean {
    return this.statements.length === 0;
  }
  clear(): void {
    if (this.empty) return;
    this.statements.length = 0;
    this.colourField.value = ALL_PAINTS;
    this.kindField.value = ALL_KINDS;
    this.coatField.value = ALL_COATS;
    this.plateField.value = "?????";
    this.wayField.value = -1;
    this.foot = false;
    this.version++;
  }
  private seconds(f: { tick: number }): number {
    return (this.tick - f.tick) / HZ;
  }
  /** What it still says about each: as time goes by it becomes a family of colours, then nothing. */
  get colour(): number {
    const { value } = this.colourField;
    const old = this.seconds(this.colourField);
    if (old > FADES.colour[1]) return ALL_PAINTS;
    return old > FADES.colour[0] && count(value) === 1 ? familyMask[only(value)]! : value;
  }
  get kind(): number {
    const { value } = this.kindField;
    const old = this.seconds(this.kindField);
    if (old > FADES.kind[1]) return ALL_KINDS;
    return old > FADES.kind[0] && count(value) === 1 ? sizeMask[only(value)]! : value;
  }
  get coat(): number {
    return this.seconds(this.coatField) > FADES.coat[1] ? ALL_COATS : this.coatField.value;
  }
  get plate(): string {
    const old = this.seconds(this.plateField);
    if (old > FADES.plate[1]) return "?????";
    return old > FADES.plate[0] ? `${this.plateField.value.slice(0, 2)}???` : this.plateField.value;
  }
  get way(): number {
    return this.seconds(this.wayField) > FADES.way[1] ? -1 : this.wayField.value;
  }
  get street(): string {
    return this.wayField.street;
  }

  /** Writes down what one witness said. The newest words count where two do not agree. */
  add(statement: Statement): void {
    const { seen, tick } = statement;
    this.tick = Math.max(this.tick, tick);
    const before = `${this.colour}/${this.kind}/${this.coat}/${this.plate}/${seen.foot}`;
    this.statements.push(statement);
    if (this.statements.length > 40) this.statements.shift();
    const take = (f: Field, value: number, all: number): void => {
      if (value === all) return;
      const now =
        f === this.colourField ? this.colour : f === this.kindField ? this.kind : this.coat;
      const both = now & value;
      // Vague words do not wipe out exact ones that they agree with, and do not make them younger.
      if (both === now && now !== value) return;
      f.value = both || value;
      f.tick = tick;
    };
    take(this.coatField, seen.coat, ALL_COATS);
    this.foot = seen.foot;
    if (!seen.foot) {
      take(this.colourField, seen.colour, ALL_PAINTS);
      take(this.kindField, seen.kind, ALL_KINDS);
      if (seen.plate !== "?????") {
        const old = this.plate;
        const same = [...seen.plate].every((c, i) => c === "?" || old[i] === "?" || old[i] === c);
        this.plateField = { value: same ? [...seen.plate].map((c, i) => (c === "?" ? old[i]! : c)).join("") : seen.plate, tick }; // prettier-ignore
      } else if (this.plateField.value !== "?????" && !(this.kind & seen.kind))
        this.plateField.value = "?????";
    }
    if (seen.way >= 0 || statement.street !== this.wayField.street) this.wayField = { value: seen.way, tick, street: statement.street }; // prettier-ignore
    if (`${this.colour}/${this.kind}/${this.coat}/${this.plate}/${seen.foot}` !== before) this.version++; // prettier-ignore
  }
  /** It was somebody else: nobody is so sure of it any more. */
  doubt(seconds: number): void {
    for (const f of [this.colourField, this.kindField]) f.tick -= seconds * HZ;
    this.version++;
  }
  /**
   * How well somebody fits: 0 not at all, 2 is worth a look, 5 is hardly a coincidence. One thing that is surely different, and it is somebody else.
   * `why`: what fitted, for the player to read.
   */
  fits(seen: Seen, why?: string[]): number {
    if (this.empty) return 0;
    if (why) why.length = 0;
    let sum = 0;
    const weigh = (
      known: number,
      view: number,
      all: number,
      exact: number,
      vague: number,
      says: string,
    ): boolean => {
      // prettier-ignore
      if (known === all || view === all) return true;
      if (!(known & view)) return false;
      const sure = count(known) === 1 && count(view) === 1;
      sum += sure ? exact : vague;
      if (sure) why?.push(says);
      return true;
    };
    if (seen.foot !== this.foot) {
      // From a car on to the feet, or the other way: only the coat tells.
      if (this.coat === ALL_COATS || !(this.coat & seen.coat) || count(seen.coat) !== 1) return 0;
      why?.push(`${COATS[only(seen.coat)]!.id} coat`);
      return 2;
    }
    if (!weigh(this.coat, seen.coat, ALL_COATS, seen.foot ? 3 : 2, 0, `${COATS[only(seen.coat)]?.id} coat`)) return 0; // prettier-ignore
    if (seen.foot) return sum;
    if (!weigh(this.colour, seen.colour, ALL_PAINTS, 2.6, 0.9, PAINTS[only(seen.colour)]?.id ?? "")) return 0; // prettier-ignore
    if (!weigh(this.kind, seen.kind, ALL_KINDS, 2, 0.6, KINDS[only(seen.kind)]?.says ?? "")) return 0; // prettier-ignore
    const { plate } = this;
    let same = 0;
    for (let i = 0; i < 5; i++) {
      if (plate[i] === "?" || seen.plate[i] === "?") continue;
      if (plate[i] !== seen.plate[i]) return 0;
      same++;
    }
    if (same > 0) {
      sum += same * 1.2;
      why?.push(`plate ${seen.plate.replaceAll("?", "·").trim()}`);
    }
    return sum;
  }
  /** The slip in one sentence, as it is written by hand. */
  get text(): string {
    if (this.empty) return "";
    const parts: string[] = [];
    const colour = sayColour(this.colour);
    const kind = sayKind(this.kind);
    if (this.foot) parts.push("on foot");
    else parts.push(`${article(colour || kind)} ${colour ? `${colour} ` : ""}${kind}`);
    const { plate, way, coat } = this;
    if (!this.foot && plate !== "?????") parts.push(`plate ${plate.replaceAll("?", "·").trim()}`);
    if (coat !== ALL_COATS) parts.push(`${this.foot ? "" : "driver "}in ${article(COATS[only(coat)]!.id)} ${COATS[only(coat)]!.id} coat`); // prettier-ignore
    if (way >= 0) parts.push(`going ${WAYS[way]}`);
    parts.push(this.wayField.street);
    return parts.join(", ");
  }
}
export { DEEDS };
