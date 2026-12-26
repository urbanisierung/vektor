/** Moulds one piece of somebody: the body below the head, shared by all of a kind, or a head. Runs in a worker. */
import type { Skinned } from "@vektor/people";
import { mouldAthlete } from "./athlete";
import { mouldHeadOf } from "./head";
import type { Person } from "./person";

/** 0 from the gantry, 1 to 25 m, 2 in a close-up. */
export type Level = 0 | 1 | 2;
export type Piece =
  | { part: "body"; kind: number; level: Level }
  | { part: "head"; person: Person; level: Level };

export const mouldPiece = (piece: Piece): Skinned =>
  piece.part === "body"
    ? mouldAthlete(piece.kind, piece.level)
    : mouldHeadOf(piece.person, piece.level);
