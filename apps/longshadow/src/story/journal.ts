/** What Tam has written down: what she knows and what she promised. Never where to go. */
import { Flag, Hour } from "@vektor/longshadow-wasm";
import { reading } from "./rules";
import { Told } from "./told";
import { asked } from "./talks/common";
import type { Page } from "./types";

const has = (...flags: number[]) => ({ has: flags });

export const PAGES: readonly Page[] = [
  {
    title: "A quarter to five",
    lines: [
      {
        when: has(Flag.TOOLS + 1),
        text: "Bells loosen the clock. When Grandmother lets go, it goes on, and the hill comes down on Sallow.",
      },
      {
        when: has(Flag.TOOLS + 1),
        text: "Bram has sticks in the ground. A hand's breadth a day. Sixty hands to the school.",
      },
      {
        when: { count: [[Flag.BELLS, 6, 1]] },
        text: "The door of the Needle is open. I could go up now. I could always go up now.",
      },
      {
        when: has(Told.met + 10),
        text: "I woke her. She ran for the children. There are twenty in there. I'm going to count them.",
      },
      {
        when: { count: [[Told.owned, 7, 3]] },
        text: "Everybody I ask tells me quietly that it was their fault. It can't have been everybody's. Or can it?",
      },
      {
        when: has(Told.warningRead),
        text: "Halla warned her. Grandmother had the letter and didn't open it.",
      },
      {
        when: has(Told.signs),
        text: "One arm raised means hold. Keep it there until you are answered.",
      },
      { when: has(Told.signs + 1), text: "Both arms raised means let go." },
      {
        when: { count: [[Flag.READINGS, 5, 5]] },
        text: "The tarn, the wall, the road, the lamps, the light. That's all of it. I have counted twice.",
      },
      { when: has(Flag.EVENING), text: "It got dark by itself." },
    ],
    done: has(Flag.EVENING),
  },
  {
    title: "The bells",
    lines: [
      {
        when: has(Flag.TOOLS + 1),
        text: "One in the lake, one in the wood, one on the Stair, one in the Burn, one at the sea. The striker is on my belt.",
      },
      { when: has(Flag.BELLS + Hour.six), text: "Six rang in the big beech. Morning is real." },
      {
        when: has(Flag.BELLS + Hour.nine),
        text: "Nine rang under water. You feel that one in the teeth.",
      },
      { when: has(Flag.BELLS + Hour.noon), text: "Noon rang on the Stair. Bring your own shade." },
      { when: has(Flag.BELLS + Hour.dusk), text: "Dusk rang in the lighthouse. It's red." },
      {
        when: has(Flag.BELLS + Hour.midnight),
        text: "Midnight rang in the cistern. There are holes in the sky with light in them.",
      },
    ],
    done: { count: [[Flag.BELLS, 6, 5]] },
  },
  {
    title: "The tarn",
    lines: [
      {
        when: has(asked("tarn")),
        text: "Half a millimetre, eight thousand times. Four metres of water lean on the hill. Emmet knew. Nobody asked him.",
      },
      {
        when: has(asked("tarn")),
        text: "Sluice, channel, weir. Left is the lake, right is the Burn.",
      },
      { when: has(Flag.TARN_SLUICE), text: "The sluice is open." },
      { when: has(Flag.TARN_CHANNEL), text: "The channel is free." },
      { when: has(reading("tarn")), text: "The tarn is a puddle with an opinion of itself." },
    ],
    done: has(reading("tarn")),
  },
  {
    title: "The wall",
    lines: [
      {
        when: has(asked("wall")),
        text: "There was a wall above the school to turn the hill aside. There's a gap in it now.",
      },
      {
        when: has(Flag.MASONS),
        text: "Bram gives his north wall back. The hoist on the mill reaches as far as Sallow.",
      },
      { when: has(Flag.WALL_STONES), text: "The stones have gone over." },
      {
        when: has(Flag.TIMBER),
        text: "Corvin has props by the slide in the wood. They'd hold for a while. A while might do.",
      },
      { when: has(Flag.WALL_TIMBER), text: "The props have gone down." },
      { when: has(reading("wall")), text: "The gap is closed." },
    ],
    done: has(reading("wall")),
  },
  {
    title: "The road",
    lines: [
      {
        when: has(asked("road")),
        text: "A heap across the road and eleven holes in the bridge. Nobody can walk out of Sallow, even awake.",
      },
      {
        when: has(asked("road"), Told.met + 6),
        text: "A roller would go through that heap in a second, if it had a reason. Or the boulder that hangs over it.",
      },
      { when: has(Flag.PLANKS), text: "I've got planks." },
      { when: has(Flag.ROAD_CLEAR), text: "The heap is gone." },
      { when: has(Flag.BRIDGE), text: "The bridge has a floor again. Smooth side up." },
    ],
    done: has(reading("road")),
  },
  {
    title: "Six lamps",
    lines: [
      {
        when: has(asked("lamps")),
        text: "Never wake one alone. But if you wake everybody it's only morning. Six posts, six lamps.",
      },
      {
        when: has(asked("lamps")),
        text: "Nobody has one to spare. I have to ask people for the one they use.",
      },
      {
        when: { count: [[Flag.LAMPS, 10, 6]] },
        text: "I have six. They said yes so fast. They'd only been waiting for someone to ask.",
      },
      {
        when: { count: [[Flag.LAMP_POSTS, 6, 1]] },
        text: "The first one hangs. The frost goes round it in a ring.",
      },
      {
        when: has(reading("lamps")),
        text: "The houses along the road are awake, all at once. They're looking for their coats.",
      },
    ],
    done: has(reading("lamps")),
  },
  {
    title: "One long flash",
    lines: [
      {
        when: has(asked("warning")),
        text: "The lighthouse could tell the whole valley. It needs its lens, from the captain's cabin in the wreck.",
      },
      { when: has(asked("warning")), text: "Or sunlight, from two of the mirrors on the hills." },
      {
        when: has(asked("warning")),
        text: "And four sensible people must know what it means. If I can find four.",
      },
      { when: has(Flag.LENS), text: "I have the lens. I haven't breathed on it." },
      { when: { count: [[Told.signal, 6, 4]] }, text: "I found four. It wasn't even hard." },
      { when: has(Flag.LIGHTHOUSE), text: "It shines inland." },
    ],
    done: has(reading("warning")),
  },
  {
    title: "Bram's commas",
    lines: [
      {
        when: has(Told.proposalRead),
        text: "There's a letter from Bram on the desk in the school. She has corrected it. She says yes.",
      },
      { when: has(Told.proposalTold), text: "I told him. He had to be busy with a sack." },
    ],
    done: has(Told.proposalTold),
  },
  {
    title: "Half of a joke",
    lines: [
      {
        when: has(Told.jokeHeard),
        text: "Corvin has the beginning. Anselm has the end. He's in the hay over Sallow with his mouth open.",
      },
      { when: has(Told.jokeEnd), text: "I know the end. It's terrible. Corvin will love it." },
    ],
    done: has(Told.jokeTold),
  },
  {
    title: "Half an hour",
    lines: [
      {
        when: has(Told.gretaAsked),
        text: "Jory wants to know how long it will be. Ask Ilse, the midwife. Only the edge of the light.",
      },
      { when: has(Told.gretaWord), text: "Half an hour. And bring towels." },
    ],
    done: has(Told.gretaTold),
  },
  {
    title: "A table for two",
    lines: [
      {
        when: has(Told.tableAsked),
        text: "The captain would like to know if six still suits Lotte Weir. She's at the washing place, laughing.",
      },
      { when: has(Told.tableAnswer), text: "Half past. No flowers. There'll be flowers." },
    ],
    done: has(Told.tableTold),
  },
  {
    title: "Older than Father",
    lines: [
      {
        when: has(Told.olderAsked),
        text: "Dov is forty-one and his father is forty. What does his father say to a man of forty-one?",
      },
      { when: has(Told.olderWord), text: "Stop lifting with your back." },
    ],
    done: has(Told.olderTold),
  },
  {
    title: "The School for How to Sleep",
    lines: [
      {
        when: has(Told.schoolAsked),
        text: "Pim needs a song that gets slower, a piece of proper dark, and a very good yawn.",
      },
      { when: has(Told.schoolSong), text: "The song. Down, down, a bit, down." },
      { when: has(Told.schoolDark), text: "The dark. A whole yard. It's heavier than it looks." },
      { when: has(Told.schoolYawn), text: "The yawn. I can't write it down without doing it." },
    ],
    done: has(Told.schoolDone),
  },
  {
    title: "The darkest cloth",
    lines: [
      {
        when: has(Told.clothAsked),
        text: "Nettie weaves the night from memory. If I ever stand in a real one I'm to hold this up and compare.",
      },
      { when: has(Told.clothAsked, Flag.HOURS + Hour.midnight), text: "I've got a midnight now." },
    ],
    done: has(Told.clothTold),
  },
  {
    title: "But slightly",
    lines: [
      {
        when: has(asked("tarn"), Told.met + 3),
        text: "Halla thinks that Emmet is being poetic. Somebody should tell her about the four metres.",
      },
    ],
    done: { any: [Told.slightlyTold, reading("tarn")] },
  },
];
