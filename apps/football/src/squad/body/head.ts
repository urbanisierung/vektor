import {
  bone,
  EYES,
  Mould,
  mouldEars,
  mouldEyes,
  mouldHair,
  mouldHead,
  type Skinned,
} from "@vektor/people";
import type { Level } from "./mould";
import { boneRest, HEIGHT, type Person } from "./person";
import { Region, shiftOf } from "./regions";

export function mouldHeadOf(p: Person, level: Level): Skinned {
  const rest = boneRest(p.kind, p.head);
  const o = bone("head") * 3;
  const size = (p.head * HEIGHT) / 1.7;
  const place = {
    at: [0, rest[o + 1]! + EYES * size, rest[o + 2]! - 0.004] as [number, number, number],
    size,
  };
  const fine = [0.16, 0.4, 1][level]!;
  const m = new Mould();
  m.shift = shiftOf(Region.face);
  mouldHead(m, p.face, place, fine);
  mouldEars(m, p.face, place, fine);
  if (level > 0) {
    m.shift = shiftOf(Region.eye);
    mouldEyes(m, place, 0, fine);
  }
  if (p.hair.style !== "bald") {
    m.shift = shiftOf(Region.hair);
    mouldHair(m, p.face, place, { thick: 0.012, long: 0.1 }, fine);
  }
  return m.build();
}
