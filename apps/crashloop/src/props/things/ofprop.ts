/** Which model each thing, food and mug of the packs is. */
import type { Prop } from "@vektor/incidents";
import { drawingOf } from "../drawing";
import { seeded } from "../random";
import type { MakeOptions, Model } from "../types";
import { mugSheet } from "./drinks";
import { HOSTS } from "./hosts";
import { MODELS } from "./index";

/** Things and food by id. The prop's own text goes to the maker. */
export const MODEL_OF: Readonly<Record<string, string>> = {
  "ada-fresh-rolls": "rollbasket",
  "ada-apron": "apronchair",
  "ada-default-box": "defaultbox",
  "ada-badge": "visitorbadge",
  "ada-phonebook": "phonecushion",
  "ada-usb-stick": "toaststick",
  "ada-exhibits": "evidencebags",
  "ada-snooze": "snoozeclock",
  "ada-jam-shelf": "jamjars",
  "ada-lonely-drawer": "lonelydrawer",
  "ada-stamp-album": "stampheap",
  "ada-beach-photo": "holidayphoto",
  "ada-robot-passport": "passport",
  "ada-empty-desk": "emptyframes",
  "ada-bricked-door": "brickeddoor",
  "ada-kevin-jacket": "kevinjacket",
  "ada-tiny-key": "tinykey",
  "ada-mirror": "suspects",
  "rye-card": "businesscard",
  "label-maker": "dymo",
  "lodger-key": "taggedkey",
  "lodger-toothbrush": "toothmug",
  "phone-book": "phonebook",
  doormat: "doormat",
  "wet-hat": "wethat",
  towel: "beachtowel",
  "velvet-rope": "velvetrope",
  "pause-button": "resumebutton",
  scarf: "longscarf",
  milk: "milk",
  "spare-candle": "candlebox",
  extinguisher: "fireextinguisher",
  "kevin-stamp": "rubberstamp",
  "megacrop-basket": "giftbasket",
  "old-newspaper": "newspaper",
  "robot-badge": "robotbadge",
  "ghost-sheet": "ghost",
  "sealed-box": "earthlink",
  "lobby-parcel": "parcel404",
  "lobby-plant-staging": "stagingplant",
  "desk-duck": "duck",
  "desk-drawer": "junkdrawer",
  "kitchen-donut-box": "donutbox",
  "kitchen-sourdough": "sourdough",
  "kitchen-cake": "cutcake",
  "warroom-phone": "confphone",
  "warroom-candle": "candle",
  "warroom-pizza": "lastslice",
  "noc-moon": "owltrophy",
  "console-show-toaster": "showtoaster",
  "console-legacy-browser": "legacypc",
  "customers-doily": "doily",
  "operator-suggestion": "suggestionbox",
  "platform-yaml-ruler": "yamlruler",
  "platform-tape": "pipetape",
  "vault-box-7": "depositbox",
  "storage-backup-box": "backupbox",
  "storage-floppy": "floppydome",
  "nodes-penguin": "visitorpenguin",
  "controlplane-relic": "relic",
  "security-approved": "twostamps",
  "security-lunchbox": "lunchbox",
  "legacy-cobweb": "cobweb",
  "legacy-cardigan": "cardigan",
  "rooftop-pigeon": "pigeon",
  "rooftop-ashtray": "sparklertin",
  "rooftop-deckchair": "deckchair",
  "td-butter": "butterdish",
  "td-shirt": "toastshirt",
  "td-stopwatch": "stopwatch",
  "td-tape": "cartridge",
  "td-second-chair": "campchair",
  "td-clock": "threeclocks",
  "friday-clock": "fridayclock",
  "friday-gloves": "campgloves",
  "friday-remote": "remotecontrol",
  "friday-brake": "emergencybrake",
  "traffic-knives": "knifeset",
  "traffic-free-parcel": "freeparcel",
  "traffic-cuckoo": "cuckooclock",
  "operator-under-desk": "marvinsnest",
  "operator-parlour": "emptyparlour",
  "operator-crown": "papercrown",
  "operator-gloves": "ovenmitts",
  "operator-cookie-tin": "cookietin",
  "operator-eraser": "eraser",
  "operator-old-robot": "oldrobot",
  "td-chairs": "reservedchairs",
};

/** The model whose words a prop uses; the longest wins. Furniture holds props, it is none. */
function byWords(sources: readonly string[]): string | undefined {
  for (const source of sources) {
    const said = ` ${source.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
    let [found, length]: [string | undefined, number] = [undefined, 0];
    for (const [name, { words }] of Object.entries(MODELS)) {
      if (Object.hasOwn(HOSTS, name)) continue;
      for (const word of words) {
        const plain = word.replaceAll("-", " ");
        if (word.length > length && (said.includes(` ${plain} `) || said.includes(` ${plain}s `)))
          [found, length] = [name, word.length];
      }
    }
    if (found) return found;
  }
  return undefined;
}

/** What a thing, food or mug looks like in the room. Never throws and never comes back empty. */
export function modelFor(prop: Prop): Model {
  const { id, kind, text, picture, inspect } = prop;
  const options = (): MakeOptions => ({
    random: seeded(id),
    ...(text && { text }),
    ...(picture && { picture }),
  });
  if (kind === "mug") {
    const mug = MODELS["mug"]!.make({ random: seeded(id) });
    return { ...mug, sheets: [...mug.sheets, mugSheet(drawingOf(prop)!)] };
  }
  const name = Object.hasOwn(MODEL_OF, id)
    ? MODEL_OF[id]
    : byWords([id, text ?? "", inspect ?? ""]);
  if (name)
    try {
      return MODELS[name]!.make(options());
    } catch {
      // A maker found by its words may not understand this text: the box will do.
    }
  // The last resort says at least what it should have been.
  return MODELS["box"]!.make({ random: seeded(id), text: id.replace("-", "\n") });
}
