/** The bespoke art of every poster, sticker and mug, and of the pictures on boards, by prop id. */
import { BOARDS } from "./boards";
import { CLUSTER } from "./cluster";
import { FRAMED } from "./framed";
import { FRIDAY } from "./friday";
import { INFRA } from "./infra";
import type { Art } from "./kit";
import { MUGS } from "./mugs";
import { OFFICE } from "./office";
import { OPERATOR } from "./operator";
import { SECURITY } from "./security";
import { STICKERS } from "./stickers";
import { TRAFFIC } from "./traffic";
import { WARROOM } from "./warroom";

export type { Art, Sheet } from "./kit";

export const ART: Readonly<Record<string, Art>> = {
  ...OFFICE,
  ...WARROOM,
  ...INFRA,
  ...FRAMED,
  ...CLUSTER,
  ...SECURITY,
  ...STICKERS,
  ...MUGS,
  ...BOARDS,
  ...FRIDAY,
  ...TRAFFIC,
  ...OPERATOR,
};
export const artFor = (id: string): Art | undefined =>
  Object.hasOwn(ART, id) ? ART[id] : undefined;
