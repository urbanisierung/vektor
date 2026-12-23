/** What lies, hangs and hums in the building every day, whatever is broken. The donut note starts the affair, see `errands.ts`. */
import type { Place, Prop, PropKind } from "../../format";

type Rest = Pick<Prop, "text" | "picture" | "inspect">;
/** The id begins with the place, so that ids of other authors stay free. */
const at =
  (place: Place) =>
  (id: string, kind: PropKind, where: string, rest: Rest): Prop => ({
    id: `${place}-${id}`,
    kind,
    place,
    where,
    ...rest,
  });

const lobby = at("lobby");
const desk = at("desk");
const kitchen = at("kitchen");
const warroom = at("warroom");
const noc = at("noc");
const hall = at("console");
const customers = at("customers");
const operator = at("operator");
const platform = at("platform");
const vault = at("vault");
const storage = at("storage");
const nodes = at("nodes");
const control = at("controlplane");
const security = at("security");
const legacy = at("legacy");
const rooftop = at("rooftop");

export const PROPS: readonly Prop[] = [
  // Lobby
  lobby("welcome", "sign", "above the reception desk", {
    text: "HYPERLOAF\nToast as a Service\n\n99.9 % golden",
    inspect: "Small print: “Golden is a colour, not a promise.”",
  }),
  lobby("days", "sign", "on the wall behind the reception, with a digit that flips", {
    text: "DAYS SINCE THE LAST INCIDENT\n0",
    inspect: "There is only one digit in the machine. Nobody ordered the others.",
  }),
  lobby("guestbook", "letter", "on the reception desk, open", {
    text: "NAME            REASON FOR VISIT\nMegaCorp Legal  legal\nMegaCorp Legal  legal\nMegaCorp Legal  lunch\nPlumber         “the pipeline”",
  }),
  lobby("parcel", "thing", "on the floor beside the turnstile", {
    inspect:
      "A parcel for `/api/v1/toast`. Returned three times. Stamp: 404, NOBODY HERE BY THAT NAME.",
  }),
  lobby("values", "poster", "by the revolving door", {
    text: "OUR VALUES\n1. Customers first\n2. Move fast\n3. Uptime\n(pick two)",
    picture:
      "Three slices of toast in business suits on a winners' podium that has only two steps.",
  }),
  lobby("plant-staging", "thing", "in a pot by the front window", {
    inspect:
      "A rubber plant with a name tag: `staging`. Deleted in 2022. The plant was never told and is doing very well.",
  }),
  lobby("dns-haiku", "poster", "beside the lifts", {
    text: "It is not the DNS.\nThere is no way it’s the DNS.\nIt was the ingress.",
    picture: "Cherry blossom in ink. Each blossom is a small network plug.",
  }),

  // Your desk
  desk("monitor-note", "postit", "on the edge of the monitor", {
    text: "Welcome!! Your password is\nunder the keyboard.\n- IT",
  }),
  desk("keyboard-note", "postit", "under the keyboard", { text: "Nice try.\n- Bob" }),
  desk("mug", "mug", "beside the laptop", {
    text: "I TEST IN PRODUCTION\n(I just call it Monday)",
    inspect: "It holds pens, a spoon and the rest of somebody's courage.",
  }),
  desk("sticker", "sticker", "on the lid of the laptop", {
    text: "MY OTHER CLUSTER\nIS ALSO ON FIRE",
  }),
  desk("duck", "thing", "next to the mouse", {
    inspect:
      "A rubber duck. It has heard everything and has never once interrupted. By far the best listener in the company.",
  }),
  desk("drawer", "thing", "in the top drawer", {
    inspect:
      "Four chargers for phones that nobody makes any more, one ketchup, a single Enter key, and a pager from 1998. The pager is on.",
  }),
  desk("chair", "sign", "on the back of the chair, printed and laminated", {
    text: "THIS CHAIR HAS BEEN\nREPORTED.\nTicket 4417 (2020)",
  }),
  desk("burning-kitchen", "poster", "on the partition wall", {
    text: "ALL GOOD HERE",
    picture:
      "A toaster with a small contented smile sits at a table in a kitchen that is completely on fire and holds a cup of coffee. The flames are drawn with care.",
  }),

  // Kitchen
  kitchen("donut-note", "postit", "on the empty donut box", {
    text: "Ate the last donut, sorry.\nWill bring new ones tomorrow!\n- M.",
    inspect:
      "Dated 13 months ago. The writer had turned the note round to sign it, in a hurry, so the letter stands on its head.",
  }),
  kitchen("donut-box", "food", "in the middle of the table", {
    inspect: "One crumb. Somebody has drawn a chalk line around it.",
  }),
  kitchen("fridge-rules", "sign", "on the fridge door", {
    text: "FRIDGE RULES\n1. Label your food\n2. No node labels\n3. Food older than its\n   certificate will be removed",
  }),
  kitchen("fridge-wifi", "postit", "on the fridge door, half hidden by a magnet", {
    text: "guest wifi: Toast123\nreal wifi: Toast1234",
  }),
  kitchen("coffee-error", "screen", "on the coffee machine", {
    text: "ERROR 418\nI AM A TEAPOT",
    inspect: "It is not a teapot. It has been told.",
  }),
  kitchen("coffee-list", "letter", "taped beside the coffee machine", {
    text: "COFFEE LIST\nDana     IIII IIII IIII IIII\nPriya    I (cold)\nnode-5   IIII",
    inspect: "Nobody has ever asked how node-5 pays.",
  }),
  kitchen("mug-blame", "mug", "in the sink, for weeks", { text: "git blame\nsomeone else" }),
  kitchen("dishwasher", "sign", "on the dishwasher", {
    text: "CLEAN",
    inspect:
      "On the back it says DIRTY. The sign turns when the door is closed firmly. This is called eventual consistency.",
  }),
  kitchen("sourdough", "food", "on the window sill, under a cloth", {
    inspect:
      "A sourdough starter in a jar. Name tag: `replica-1`. There is another jar behind it, `replica-2`. The third one did not pass its readiness probe.",
  }),
  kitchen("cake", "food", "in the fridge, second shelf", {
    inspect: "A cake with one slice missing. Written on it in icing: HAPPY 100 DAYS WITHOUT AN INC",
  }),
  kitchen("agile-toast", "poster", "above the toaster, which is unplugged", {
    text: "THE TOASTER OF THE\nTOASTER COMPANY\nIS OUT OF ORDER",
    picture:
      "A cobbler without shoes, a baker without bread, and a toaster without a plug, arm in arm.",
  }),

  // War room
  warroom("strategy", "whiteboard", "on the long wall", {
    text: "PLAN\n1. Stay calm\n2. Find out what happened\n3. ???\n4. Write it down",
    picture:
      "Step 3 is a large cloud with many arrows going in and one question mark coming out. DO NOT WIPE (2019).",
  }),
  warroom("distracted", "poster", "beside the door", {
    inspect: "Title of the work: “Focus (2022)”.",
    picture:
      "Three stick figures on a pavement. An engineer turns to admire a passing NEW FRAMEWORK. The one whose hand the engineer is holding, labelled THE BUG FROM MARCH, looks appalled.",
  }),
  warroom("bingo", "letter", "under the conference phone", {
    text: "OUTAGE BINGO\n[x] “that's strange”\n[x] “it worked yesterday”\n[x] “who is speaking?”\n[ ] “I read the docs”\n[x] “is it DNS?”",
  }),
  warroom("phone", "thing", "in the middle of the table", {
    inspect:
      "The conference phone. A call from last Tuesday is still going on. Somebody is on mute and does not know it.",
  }),
  warroom("blameless", "sign", "above the screen", {
    text: "THIS IS A BLAMELESS ROOM\n(we know it was Kevin)",
  }),
  warroom("escalation", "poster", "behind the head of the table", {
    text: "ESCALATION PATH\nyou > you, but later >\nPriya's calendar > Kevin (left) >\na candle",
    picture: "A staircase that goes up four steps and then calmly down into the sea.",
  }),
  warroom("candle", "thing", "on the window sill", {
    inspect: "A candle. Step four of the escalation path. It has been used.",
  }),
  warroom("pizza", "food", "on the chair in the corner", {
    inspect: "A pizza box from the outage of October. One slice is left. It is under legal hold.",
  }),

  // NOC
  noc("mttr", "screen", "on the wall of screens, bottom left", {
    text: "MEAN TIME TO REPAIR: 41 min\nMEAN TIME TO BLAME: 9 s",
  }),
  noc("lunch", "screen", "on the wall of screens, five of six", {
    text: "TODAY\nToast Hawaii\nToast\nHawaii (without toast)",
  }),
  noc("green", "sticker", "on the frame of the biggest screen", {
    text: "If everything is green,\ncheck the cable.",
  }),
  noc("mute", "sign", "on the big red bell", {
    text: "ALERT BELL\nDo not muffle with socks.",
    inspect: "There is a sock in it. It is a good sock.",
  }),
  noc("runbook", "letter", "on the desk, laminated", {
    text: "RUNBOOK: DISK FULL\n1. Buy a bigger disk\n2. Delete this runbook,\n   it is 40 GB",
  }),
  noc("cat", "poster", "beside the incident board", {
    text: "SHE HAS CLUSTER-ADMIN",
    picture:
      "A cat lies across a keyboard. The screen behind it says “deployment.apps deleted” in many, many rows. The cat is at peace.",
  }),
  noc("moon", "thing", "on top of the middle screen", {
    inspect:
      "A small figure of an owl with sunglasses. Trophy: “Most Night Shifts, 2020, 2021, 2022”. The name plate says Kevin. The last two years are engraved in a different hand.",
  }),

  // Console hall
  hall("show-toaster", "thing", "on a pedestal under a spotlight", {
    inspect: "The Hyperloaf One. 11 sensors, 2 cameras, a gyroscope. It toasts one side.",
  }),
  hall("roadmap", "whiteboard", "on wheels, by the entrance", {
    text: "Q1 dark mode\nQ2 dark mode\nQ3 dark toast (misread the ticket)\nQ4 dark mode",
  }),
  hall("feature-flag", "sign", "on a real flag pole, half way up", {
    text: "FEATURE_DARK_TOAST",
    inspect: "The flag has been at half mast since the launch.",
  }),
  hall("reviews", "screen", "on the pillar", {
    text: "★☆☆☆☆ “My toast has a login.”\n★★★★★ “My toast has a login!”",
  }),
  hall("commit", "postit", "on a developer's screen, one of many", {
    text: "fix\nfix 2\nfix final\nfix final really\nrevert everything",
  }),
  hall("friday", "sign", "above the big DEPLOY button", {
    text: "NOT ON A FRIDAY",
    inspect:
      "The glass over the button has been broken so often that they now keep a box of glass beside it.",
  }),
  hall("todo-counter", "screen", "beside the DEPLOY button", {
    text: "TODO comments in the code: 1,204\nof these from Kevin: 1,203",
  }),
  hall("legacy-browser", "thing", "in a glass case with a brass plate", {
    inspect:
      "“The last computer that opens the old admin page. In case of emergency, do not update.”",
  }),

  // Customers' wing
  customers("doily", "thing", "in the parlour, on top of the server", {
    inspect:
      "A crocheted cover, made to measure for a rack. It has a hole for the power button and a small one for the light.",
  }),
  customers("grandma-list", "letter", "in the parlour, beside the telephone", {
    text: "Whom to call when the toast is late:\n1. the young person\n2. the young person's superior\n3. the minister",
  }),
  customers("grandma-sampler", "poster", "in the parlour, over the sofa, embroidered", {
    text: "HOME IS WHERE\nTHE TOAST POPS",
    picture:
      "Cross-stitch with roses. If one looks closely the border is a line of uptime: one small red cross in eleven years.",
  }),
  customers("megacorp-nda", "sign", "on the door of the MegaCorp suite", {
    text: "By reading this sign you agree\nnot to have read it.",
  }),
  customers("megacorp-org", "poster", "in the MegaCorp suite, behind the counter", {
    text: "Toasters: 40,000\nLawyers: 11\nPeople who eat toast: 6",
    picture: "A pie chart in the shape of a slice of toast. The crust is labelled LEGAL.",
  }),
  customers("orbit-crumbs", "sign", "in the space module, at the hatch", {
    text: "NO CRUMBS IN ZERO G",
    inspect:
      "Below it, by hand: “They are everywhere, Houston-that-is-not-Houston. They are looking at us.”",
  }),
  customers("orbit-ping", "screen", "in the space module, beside the round window", {
    text: "ping hyperloaf: 600 ms\nping home: 14 days",
  }),
  customers("sla", "letter", "in the corridor, framed", {
    text: "SERVICE LEVEL AGREEMENT\nWe will do our best.\nGertrud will know if we did not.",
  }),

  // Operator
  operator("robot-badge", "sticker", "on the robot's chest", {
    text: "HELLO, MY NAME IS\nreconcile()",
  }),
  operator("suggestion", "thing", "on the workbench", {
    inspect:
      "A suggestion box. The robot empties it every ten seconds and puts it back exactly as it was.",
  }),
  operator("blueprint", "whiteboard", "beside the assembly line", {
    text: "WANTED: 1 customer\nFOUND: 1 customer\nTO DO: nothing\nMOOD: perfect",
  }),
  operator("sisyphus", "poster", "on the back wall", {
    text: "ONE MUST IMAGINE\nTHE CONTROLLER HAPPY",
    picture: "A robot pushes a huge round loaf up a hill. It has done this before. It is humming.",
  }),
  operator("moved-chair", "sign", "on the floor, in front of a chair on a chalk outline", {
    text: "PLEASE DO NOT\nMOVE THIS CHAIR",
    inspect:
      "You move it a hand's breadth. Behind you, something with rubber wheels starts to roll.",
  }),
  operator("crd", "letter", "clipped to the robot's drawing board", {
    text: "kind: Loaf\nspec:\n  plan: baguette\n  hopes: high\n  # unknown field “hopes”",
  }),

  // Platform
  platform("conveyor", "sign", "over the conveyor", {
    text: "RABBIT CROSSING\nPlease take a number.\nNow serving: 1\nYour number: 48,211",
  }),
  platform("redis-fridge", "sign", "on the cache fridge", {
    text: "FAST FOOD\n(may be gone\nwhen you look again)",
  }),
  platform("sso", "poster", "at the login gate", {
    text: "ONE LOGIN FOR EVERYTHING\nso that everything\ncan be down at once",
    picture: "A single tiny key on an enormous ring, carried by six people like a ship's anchor.",
  }),
  platform("yaml-ruler", "thing", "on the workbench", {
    inspect:
      "A wooden ruler with exactly two spaces marked on it. Engraved: “YAML gauge. Do not use tabs.”",
  }),
  platform("tape", "thing", "around the thickest pipe", {
    inspect:
      "Sticky tape. On it, in Kevin's hand: `# temporary`. Below, in the same hand, a year later: `# :(`",
  }),
  platform("mail-returned", "letter", "in the wire basket under the conveyor", {
    text: "Your toast is ready!\n(delivered after 3 days)\n\n> Dear young person,\n> I noticed. Regards, Gertrud",
  }),
  platform("latest", "sticker", "on a crate in the registry corner", {
    text: ":latest",
    inspect: "There are nine crates. All of them carry the same sticker. One of them ticks.",
  }),

  // Vault
  vault("door-note", "postit", "on the vault door, at eye level", {
    text: "vault is ALWAYS locked!\ncode is on the other side\nof this note",
  }),
  vault("door-note-back", "postit", "on the back of the note on the vault door", {
    text: "of THAT note. Nice try.\n- Bob",
  }),
  vault("base64", "poster", "beside the shelf", {
    text: "BASE64 IS NOT\nENCRYPTION",
    picture:
      "The word “secret” wears a hat, a false nose and a moustache. Everybody in the picture politely pretends not to recognise it.",
  }),
  vault("shares", "letter", "in a frame, by the terminal", {
    text: "KEY SHARES: 5. NEEDED: 3.\nPriya: in a meeting\nBob: will not say\nChad: “the cloud?”\nUte: in the safe\nKevin: left",
  }),
  vault("box-7", "thing", "in deposit box 7, slightly open", {
    inspect: "A single tea bag with a label: `api-key-do-not-lose`.",
  }),
  vault("rotate", "sign", "over the vault wheel", {
    text: "ROTATE SECRETS\nEVERY 90 DAYS\n(clockwise)",
  }),

  // Storage
  storage("hoarders", "poster", "by the door", {
    text: "YOU MIGHT\nNEED IT ONE DAY",
    picture:
      "A tank with a face, so full that its cheeks bulge. A small person holds one more log file and looks at it hopefully.",
  }),
  storage("backup-box", "thing", "on the top shelf", {
    inspect:
      "A box labelled BACKUP. In it is a box labelled BACKUP. In that one is a note: “todo”.",
  }),
  storage("logs", "sign", "on the tank with the logs", {
    text: "DEBUG LOGS 2019 TO 2024\n“will switch it off\nafter the weekend”",
  }),
  storage("retain", "sticker", "on a dusty drawer", {
    text: "reclaimPolicy: Retain",
    inspect:
      "The drawer belongs to a claim that was deleted four years ago. It still sets aside a place at the table.",
  }),
  storage("restore", "postit", "on the backup terminal", {
    text: "Backups: OK\nRestore: ask someone brave",
  }),
  storage("floppy", "thing", "under a glass dome", {
    inspect: "A floppy disk: `prod-db-final.zip (1 of 48,000)`.",
  }),

  // Nodes
  nodes("node-5-spill", "sign", "on the rack of node-5", {
    text: "WARRANTY VOID\nIF ESPRESSO",
    inspect:
      "There is a ring on top of the machine, exactly as large as a cup. Beside it is a second one. It is fresh.",
  }),
  nodes("node-5-receipt", "letter", "in the sleeve at the back of node-5", {
    text: "RECEIPT\n1 x coffee machine, office\n1 x server (free gift)\n\nThank you for your order!",
  }),
  nodes("penguin", "thing", "on top of the rack of node-1", {
    inspect:
      "A stuffed penguin with a visitor's badge. It is the only one here with an uptime of ten years.",
  }),
  nodes("cattle", "poster", "at the end of the aisle", {
    text: "SERVERS ARE CATTLE,\nNOT PETS",
    picture:
      "A server rack with a bow and a food bowl. The bowl says “node-3”. Somebody has knitted it a scarf.",
  }),
  nodes("cable", "sign", "on a thick blue cable that goes into the ceiling", {
    text: "WHAT DOES THIS DO?\n- not sure (2018)\n- do not pull (2019)\n- pulled it. lights. (2019)",
  }),
  nodes("someone-else", "sticker", "on the rack door of node-4", {
    text: "THERE IS NO CLOUD.\nTHERE IS ONLY UTE'S INVOICE.",
  }),

  // Control plane
  control("hush", "sign", "at the entrance, in brass", {
    text: "PLEASE SPEAK SOFTLY.\nIT IS REACHING CONSENSUS.",
  }),
  control("relic", "thing", "in a niche with a small lamp", {
    inspect:
      "The first `kubeadm init`, printed out and framed. Somebody leaves fresh flowers. The token has expired.",
  }),
  control("quorum", "poster", "above the niche", {
    text: "WE DECIDE BY MAJORITY.\nTHERE IS ONE OF US.",
    picture:
      "A round table with three chairs in the style of an old council painting. One robot sits there with its hand raised.",
  }),
  control("scheduler-note", "postit", "on the scheduler's cabinet", {
    text: "table for 1 pod, 250m, by the\nwindow if possible. ssd.",
  }),
  control("manual", "letter", "chained to the lectern", {
    text: "How to upgrade the control plane\n\n1. Do not.\n\n(continued on page 340)",
  }),

  // Security
  security("policy", "poster", "behind Bob's desk", {
    text: "TRUST NO ONE\n(sign here to confirm)",
    picture: "A padlock that is chained to a larger padlock that is chained to Bob's chair.",
  }),
  security("approved", "thing", "on Bob's desk", {
    inspect: "Two stamps. DENIED is worn down to the wood. SIGH, APPROVED is on its third ink pad.",
  }),
  security("phishing", "letter", "on the notice board", {
    text: "PHISHING TEST, RESULTS\nClicked: 31\nReported: 1 (Gertrud)\nReplied with a joke: Priya",
  }),
  security("badge-log", "letter", "in the tray for things to look at later, near the bottom", {
    text: "BADGE LOG, NIGHT\n02:55 legacy IN   #0007\n03:10 legacy OUT  #0007\n(same as yesterday)\n(same as every day)",
  }),
  security("threats", "whiteboard", "beside the badge reader", {
    text: "TOP THREATS\n3. nation states\n2. ransomware\n1. Marvin, helping",
  }),
  security("password-rules", "sign", "on the door", {
    text: "PASSWORD: 14 characters, a digit,\na rune, no feelings,\nnot one of the last 60",
  }),
  security("lunchbox", "food", "on the filing cabinet", {
    inspect: "Bob's lunch box. It has two-factor authentication: a lock, and Bob.",
  }),

  // Legacy
  legacy("no", "sign", "on the door", { text: "NO." }),
  legacy("machine-label", "sticker", "on the side of the toastmaster-2000", {
    text: "TOASTMASTER-2000\nproperty of ______\npurpose: ______\nif found running,\nleave it running",
  }),
  legacy("cobweb", "thing", "between the machine and the wall", {
    inspect:
      "A cobweb with a label printer label: `temporary`. The path to the back of the machine is free of dust. As if somebody walked there often.",
  }),
  legacy("cup", "mug", "behind the machine", {
    text: "WORLD'S OKAYEST\nMAINTAINER",
    inspect: "The cup is clean. The spoon in it is still wet.",
  }),
  legacy("graffiti", "whiteboard", "behind the machine, small, in pencil on the wall", {
    text: "1984 1985 1986 1987",
    inspect: "A long row of numbers, one for every night. The last ones are very neat.",
  }),
  legacy("cardigan", "thing", "on a hook in the dark", {
    inspect:
      "A grey cardigan. A name is sewn into the collar: K. Weck. Below it, a smaller label: “three Kevins in this team, so please call me W.”",
  }),
  legacy("tickets", "letter", "on the floor under the door", {
    text: "FINAL NOTICE (2020)\nPlease document this machine.\n\nFINAL NOTICE (2021)\nFINAL NOTICE (2022)\nnever mind (2023)",
  }),

  // Rooftop
  rooftop("uplink", "sign", "on the mast of the antenna", {
    text: "UPLINK TO loaf-orbit\nDo not wave.\nIt counts as traffic.",
  }),
  rooftop("pigeon", "thing", "on the parapet", {
    inspect: "A pigeon with a small tag on its leg: “backup link, 0.4 Mbit/s, prefers sourdough”.",
  }),
  rooftop("ashtray", "thing", "beside the door", {
    inspect:
      "A tin full of extinguished sparklers. One for each time that the cluster was green for a whole day. There are four.",
  }),
  rooftop("cloud", "sign", "on the railing, with an arrow to the sky", {
    text: "THE CLOUD\n(actual size)",
  }),
  rooftop("deckchair", "thing", "in the sun behind the air conditioning", {
    inspect:
      "A deck chair with a towel on it and a note: “requested, not used”. It has been reserved since May.",
  }),
  rooftop("chad-helipad", "poster", "painted on the floor", {
    text: "H\n(phase 2)",
    picture: "A helicopter landing circle with a diameter of about one and a half metres.",
  }),
];
