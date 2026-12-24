/** Everything that is moulded once, for the worker: stands, roof, walls, the city behind them, and the seats for the supporters. */
import type { Club } from "../clubs/list";
import type { Seats } from "../fans/seats";
import { buildBeside } from "./beside";
import { CITIES } from "./city";
import { placesOf } from "./crowd";
import { groundOf } from "./ground";
import { HOMES } from "./homes";
import { Kit, type Piece } from "./kit";
import { buildStands } from "./stands";

export interface Order {
  club: Club;
  lean: boolean;
  /** For stills: only these of `stands`, `city`. */
  only: string | null;
}
export interface Moulded {
  pieces: Piece[];
  seats: Seats;
  ms: number;
}

export function mould({ club, lean, only }: Order): Moulded {
  const started = performance.now();
  const ground = groundOf(club);
  const pieces: Piece[] = [];
  if (only !== "city")
    pieces.push(
      ...buildStands(ground, HOMES[club.id]!, club, lean),
      ...buildBeside(ground, club, lean),
    );
  if (only !== "stands") {
    const kit = new Kit(lean, { castsShadow: false });
    CITIES[club.id]?.build(kit);
    pieces.push(...kit.pieces());
  }
  return { pieces, seats: placesOf(ground), ms: performance.now() - started };
}
