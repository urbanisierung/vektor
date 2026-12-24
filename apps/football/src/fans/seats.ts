/** How a stand hands over its places to the supporters: packed, so that a worker can send 63,000 of them at once. */
import type { V3 } from "@vektor/shell";

/** x, y, z as float bits, then `info`, see `packSeat`. */
export const SEAT_WORDS = 4;
export const Camp = { home: 0, away: 1, mixed: 2 } as const;
/** The gantry stands over `near` and looks at `far`. `left` is behind the goal at -x and is the home end; corners go clockwise from above. */
export const Stand = {
  far: 0,
  near: 1,
  left: 2,
  right: 3,
  farRight: 4,
  nearRight: 5,
  nearLeft: 6,
  farLeft: 7,
} as const;
export const SeatFlag = {
  /** No seat but a rail: everybody stands. */
  terrace: 1,
  /** Nothing before it but the pitch: whoever sits here is seen from close by. */
  front: 2,
  /** Under open sky: gets wet. */
  open: 4,
  /** Kept free: a row of gangway, a line between the camps. */
  empty: 8,
} as const;

/** Where banners hang: the upper edge of a parapet or fence, seen from the pitch. */
export interface Rail {
  from: V3;
  to: V3;
  /** Metres that may hang down from it. */
  drop: number;
  camp: (typeof Camp)[keyof typeof Camp];
}
export interface Seats {
  /** `SEAT_WORDS` per place, row by row. */
  readonly words: Uint32Array<ArrayBuffer>;
  readonly rails: readonly Rail[];
}

export interface Seat {
  /** Where the feet are when somebody stands up: on the tread, 0.25 m before the middle of the seat, which is 0.44 m high. */
  at: V3;
  /** Where one looks, as everywhere: 0 along -Z, positive turns left. */
  yaw: number;
  stand: number;
  camp: number;
  /** Bits of `SeatFlag`. */
  flags?: number;
}

const TURN = Math.PI * 2;
/** yaw in 1/1024 turns | stand << 10 | camp << 14 | flags << 16. */
export const packSeat = ({ yaw, stand, camp, flags = 0 }: Seat): number =>
  (Math.round((yaw / TURN) * 1024) & 1023) | (stand << 10) | (camp << 14) | (flags << 16);

/** Collects places; `done` may go through `postMessage` with its buffer. */
export class SeatList {
  private readonly floats: number[] = [];
  private readonly infos: number[] = [];
  readonly rails: Rail[] = [];

  add(seat: Seat): void {
    this.floats.push(...seat.at);
    this.infos.push(packSeat(seat));
  }
  done(): Seats {
    const words = new Uint32Array(this.infos.length * SEAT_WORDS);
    const floats = new Float32Array(words.buffer);
    this.infos.forEach((info, i) => {
      for (let c = 0; c < 3; c++) floats[i * SEAT_WORDS + c] = this.floats[i * 3 + c]!;
      words[i * SEAT_WORDS + 3] = info;
    });
    return { words, rails: this.rails };
  }
}
