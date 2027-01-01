/** The slip row by row, each beside what I am at this moment. */
import { colour } from "../core/car";
import { sayColour, sayKind, WAYS } from "../core/slip";
import { ALL_COATS, ALL_KINDS, ALL_PAINTS, COATS, PAINTS } from "../core/tuning";
import type { World } from "../core/world";
import type { Entry } from "./words";

const single = (m: number): boolean => m !== 0 && (m & (m - 1)) === 0;
export function entries(w: World): Entry[] {
  const { slip, me } = w;
  const out: Entry[] = [];
  if (slip.empty) return out;
  const v = me.car;
  if (slip.foot) out.push({ what: "car", text: "on foot", me: v ? 0 : 1, vague: false });
  else {
    if (slip.colour !== ALL_PAINTS) out.push({ what: "car", text: sayColour(slip.colour), me: !v ? 0 : slip.colour & (1 << colour(v)) ? 1 : 0, vague: !single(slip.colour) }); // prettier-ignore
    if (slip.kind !== ALL_KINDS) out.push({ what: "car", text: sayKind(slip.kind), me: !v ? 0 : slip.kind & (1 << v.kind) ? 1 : 0, vague: !single(slip.kind) }); // prettier-ignore
    if (out.length === 0) out.push({ what: "car", text: "some car", me: -1, vague: true });
    const { plate } = slip;
    if (plate !== "?????") {
      const mine = v?.plate.padEnd(5, " ") ?? "";
      const same = v !== null && [...plate].every((c, i) => c === "?" || c === mine[i]);
      out.push({ what: "plate", text: plate.replaceAll("?", "·").trim(), me: same ? 1 : 0, vague: plate.includes("?") }); // prettier-ignore
    }
  }
  if (slip.coat !== ALL_COATS) out.push({ what: "coat", text: `${COATS[31 - Math.clz32(slip.coat)]!.id} coat`, me: slip.coat & (1 << me.coat) ? 1 : 0, vague: false }); // prettier-ignore
  const { way } = slip;
  out.push({ what: "way", text: way >= 0 ? `${slip.street}, going ${WAYS[way]}` : slip.street, me: -1, vague: way < 0 }); // prettier-ignore
  return out;
}
/** The paint of the slip as a colour, -1 when it is not one. */
export const inkOf = (w: World): number =>
  single(w.slip.colour) ? PAINTS[31 - Math.clz32(w.slip.colour)]!.hex : -1;
