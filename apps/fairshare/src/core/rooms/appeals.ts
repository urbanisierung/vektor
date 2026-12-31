/** Appeals: rooms once more with one line changed, open when the room itself is done. Nobody needs them to go on. */
import type { RoomData } from "../room";
import { WING0 } from "./wing0";
import { WING2 } from "./wing2";
import { WING3 } from "./wing3";

const of = (wing: readonly RoomData[], id: string): RoomData => wing.find((r) => r.id === id)!;
/** The room with some of its things in another state. */
const change = (
  room: RoomData,
  sizes: Readonly<Record<string, number>>,
  more: Partial<RoomData> & Pick<RoomData, "name" | "par" | "slips" | "solve" | "shut">,
): RoomData => ({
  ...room,
  id: `${room.id}-appeal`,
  things: room.things.map((t) => (sizes[t.id] === undefined ? t : { ...t, s: sizes[t.id]! })),
  ...more,
});
const ruler = of(WING0, "ruler");
const small = of(WING3, "small");
const lamp = of(WING2, "lamp");

export const APPEALS: readonly RoomData[] = [
  change(
    ruler,
    { blue: 5 },
    {
      name: "Long Enough, and Back",
      things: [
        { ...ruler.things[0]! },
        { id: "blue", kind: "parcel", s: 5, at: [2.8, 0, 21], tint: "blue" },
      ],
      plates: [{ id: "scale", at: [10, 0, 2.6], needs: 3 }],
      exit: { side: "n", at: 6.5, needs: ["scale"] },
      par: 4,
      slips: [
        ["halm", "The parcel is to be delivered on the other side. At three."],
        ["varga", "It may well be two on the way. Everybody gets thin on a journey."],
      ],
      solve: ["flow blue ruler 3", "go 4.4 22.5", "pick blue", "go 6.5 21", "go 6.5 11.3", "hop 6.5 4.4", "put 10 0 2.6", "flow ruler blue 1", "until exit", "exit"], // prettier-ignore
      shut: [["flow blue ruler 3", "go 6.5 21", "go 6.5 11.3", "hop 6.5 4.4", "exit"]],
    },
  ),
  change(
    of(WING0, "hole"),
    { hole: 1 },
    {
      name: "Nothing, Returned",
      plates: [{ id: "scale", at: [10.5, 0, 5], needs: 3 }],
      par: 5,
      slips: [
        ["halm", "There is one measure less in here than last time. I have asked upstairs."],
        ["varga", "Then somebody will have to have it twice, one after the other."],
      ],
      solve: ["flow red hole 3", "go 9 16", "pick red", "go 7 14", "go 7 8", "put 10.5 0 5", "flow hole red 2", "until exit", "go 5 5", "exit"], // prettier-ignore
      shut: [
        ["flow red hole 2", "go 9 16", "pick red", "go 7 14", "go 7 8", "exit"],
        ["flow red hole 3", "go 9 16", "pick red", "go 7 14", "go 7 8", "put 10.5 0 5", "wait 1", "go 5 5", "exit"], // prettier-ignore
      ],
    },
  ),
  change(
    of(WING0, "lift"),
    { column: 4, blue: 1 },
    {
      name: "Down to Get Up",
      par: 4,
      slips: [
        ["halm", "The column is already at four. I do not see what else you could want from it."],
        ["varga", "That it bends down for a moment. It is asking a lot of a column."],
      ],
      solve: ["flow column blue 2", "go 7 9.8", "hop 7 6.6", "flow blue column 2", "high 4", "hop 7 3.4", "exit"], // prettier-ignore
      shut: [["go 7 9.8", "hop 7 6.6", "hop 7 3.4", "exit"]],
    },
  ),
  change(
    lamp,
    { blue: 5 },
    {
      name: "How Far, and How Much",
      things: [{ ...lamp.things[0]! }, { id: "blue", kind: "parcel", s: 5, at: [4, 0, 13], tint: "blue" }], // prettier-ignore
      plates: [{ id: "scale", at: [11, 0, 12.5], needs: 3 }],
      exit: { side: "n", at: 8, needs: ["flower", "scale"] },
      par: 4,
      slips: [
        ["halm", "Light for the flower, weight for the scale. There is enough for both, exactly."],
        ["varga", "Exactly enough is the hardest amount to carry."],
      ],
      solve: ["go 8 11", "flow blue lamp 3", "go 6 14.5", "pick blue", "go 8 13", "put 11 0 12.5", "flow lamp blue 1", "until exit", "go 8 16", "go 14.6 16", "go 14.6 5", "go 8 4", "exit"], // prettier-ignore
      shut: [["go 8 11", "flow blue lamp 2", "go 6 14.5", "pick blue", "exit"]],
    },
  ),
  change(
    small,
    {},
    {
      name: "Personal File, Page Two",
      things: [...small.things, { id: "red", kind: "parcel", s: 1, at: [3.4, 0.25, 8], tint: "red", bolted: true }], // prettier-ignore
      plates: [{ id: "scale", at: [3.4, 0, 8], needs: 3 }],
      exit: { ...small.exit, needs: ["scale"] },
      par: 7,
      slips: [
        [
          "varga",
          "First you give, and then you see who gives back. It is a bad moment, in between.",
        ],
        ["halm", "It is one line on the sheet. I grant that it is a long line."],
      ],
      solve: ["flow me blue 3", "go 7 13", "go 7 8", "flow blue red 2", "flow blue me 2", "until exit", "go 7 7.5", "hop 7 3", "exit"], // prettier-ignore
      shut: [["flow me blue 3", "go 7 13", "go 7 8", "flow blue me 4", "go 7 7.5", "hop 7 3", "exit"]], // prettier-ignore
    },
  ),
  change(
    of(WING3, "legs"),
    {},
    {
      name: "Long Legs, Low Door",
      exit: { side: "n", at: 7 },
      par: 5,
      slips: [
        ["halm", "The door is the ordinary one again. The large one was a misunderstanding."],
        ["varga", "Look back across. What carried you is still standing there."],
      ],
      solve: ["flow red me 3", "go 7 18", "hop 7 5", "flow me red 2", "exit"],
      shut: [
        ["flow red me 3", "go 7 18", "hop 7 5", "exit"],
        ["flow red me 1", "go 7 19.8", "hop 7 5", "exit"],
      ],
    },
  ),
];
/** Which appeal belongs to a room. */
export const appealOf = (id: string): number => APPEALS.findIndex((r) => r.id === `${id}-appeal`);
