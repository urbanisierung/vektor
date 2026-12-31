/** The long goal: the tower of the tide bell, chapter by chapter, and the letters of the one who kept it before. */
import type { Item } from "./blocks";

export interface Chapter {
  title: string;
  says: string;
  needs: Partial<Record<Item, number>>;
  /** Indices of what has to be brought from the ruins. */
  relics: readonly number[];
  /** Said when it is done. */
  done: string;
}
export const RELICS = [
  { name: "The Clapper", says: "Bronze, as long as an arm. It has been waiting." },
  { name: "The Yoke", says: "The beam that the bell hung from, black with age and sound." },
  { name: "The Great Wheel", says: "One rope, one hand, and the bell turns." },
  { name: "The Lip", says: "Half of a bell. Letters run around it: WHAT STAYS DRY" },
  { name: "The Crown", says: "The other half: AT DAWN IS THINE" },
  { name: "The Seal", says: "The seal of the tidewrights. It is yours now." },
] as const;

export const CHAPTERS: readonly Chapter[] = [
  {
    title: "A cold hearth",
    says: "Close the breach in the tower's wall and light the fire in it.",
    needs: { palestone: 12, timber: 4, amber: 1 },
    relics: [],
    done: "The fire burns. From now on the tower is a light that the night's guests avoid.",
  },
  {
    title: "The stair",
    says: "Planks for the stair, and the bell's clapper: it lies in a drowned house one metre below the middle of the tide.",
    needs: { plank: 18 },
    relics: [0],
    done: "The stair winds up again. One sees all the islands from there.",
  },
  {
    title: "Red and white",
    says: "Bricks and stone for the wall. The yoke lies half a metre deeper than the clapper did.",
    needs: { brick: 12, palestone: 20 },
    relics: [1],
    done: "The wall is whole. It is higher than any tide that has been.",
  },
  {
    title: "The wheel",
    says: "Copper and planks for the frame. The great wheel lies where only a spring ebb goes.",
    needs: { copper: 8, plank: 12 },
    relics: [2],
    done: "The wheel hangs in its frame and turns with one finger.",
  },
  {
    title: "Blue tiles",
    says: "A roof over the bell's floor, and glass around the light.",
    needs: { rooftile: 16, glass: 9 },
    relics: [],
    done: "Blue tiles, as in the letters. The rain stays out.",
  },
  {
    title: "The bell",
    says: "Two halves of a bell lie at the edge of the deep, and copper has to join them.",
    needs: { copper: 14 },
    relics: [3, 4],
    done: "It hangs. You strike it once, softly, and the whole sea listens.",
  },
  {
    title: "The light",
    says: "Amber and glow jelly for a light that can be seen from every island, and lime for the walls.",
    needs: { amber: 6, jelly: 2, limewash: 12 },
    relics: [],
    done: "The tower shines. And the almanac turns a page that you have not seen before.",
  },
  {
    title: "The great spring tide",
    says: "It comes six metres high. Keep the hearth dry, and at least four of the six tide stones around the tower, open to the sky.",
    needs: {},
    relics: [],
    done: "The bell rang all night, and the sea went home.",
  },
];
/** Chapter that is not one of goods but of a night. */
export const NIGHT = CHAPTERS.length - 1;
/** Stones that must be dry in the great night. */
export const DRY_STONES = 4;

export const LETTERS: readonly string[] = [
  "To whoever finds this: the sea is not your enemy. It is a neighbour with bad manners. Build accordingly. Maren Oss, tidewright",
  "The almanac never lies. When I drowned my beans it was not the almanac's fault.",
  "Sand holds for one night, soil for two if you are lucky. Clay and reed, woven, hold until you are bored of looking at them.",
  "Lamps! They hate lamps. I walked home between two of them last night like a queen.",
  "I dug my cellar at low water and slept in it at high water, three metres below the fish. Nobody has ever slept so well.",
  "A sluice is a door with an opinion. Out, it says, but never in.",
  "Every fourth night is a spring tide. Every fourth day the ebb goes far out, and one can walk where the old village was.",
  "They were not drowned, you know. They moved, one summer, with all their hens. They only left what was too heavy: the bell.",
  "When the bell rings, the ones with claws go home. I have always wondered what it says to them.",
  "Jory asks why I stay. I showed him the clover on the ground that I took from the sea, and he took off his shoes.",
  "The six stones say how high the great tide may come. Keep them dry and under the open sky, and the sea will know you.",
  "I am old, and the bell has come down in the storm. Somebody will hang it again. I have left the hearth as it was. You only need a little fire.",
];

/** What held ground earns. */
export const MARKS: readonly { held: number; says: string; gives: "heart" | "breath" | "stride" }[] = [
  { held: 12, says: "One more heart", gives: "heart" },
  { held: 40, says: "Longer breath under water", gives: "breath" },
  { held: 90, says: "A longer stride", gives: "stride" },
  { held: 160, says: "One more heart", gives: "heart" },
  { held: 300, says: "One more heart", gives: "heart" },
]; // prettier-ignore
