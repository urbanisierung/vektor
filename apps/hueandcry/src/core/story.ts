/** The story: three voices on the telephone, eight jobs each, and one for everybody. */
import { colour, Driver } from "./car";
import { DOG } from "./folk";
import { bring, brisk, course, dress, fetch, foot, type Giver, goal, intact, type Job, lead, lose, near, pass, pause, ride, rounds, slow, spotless, tail, tint, unseen, where } from "./job"; // prettier-ignore
import { ME } from "./police";
import { DT, HZ, paint } from "./tuning";

export const GIVERS: Readonly<Record<Giver, { name: string; what: string; hex: string }>> = {
  ottilie: { name: "Aunt Ottilie", what: "Taught drawing for forty years. Forges only what deserves it.", hex: "#c9566b" }, // prettier-ignore
  bruno: {
    name: "Bruno Lack",
    what: "Sprayer, tenor, martyr. Everything is an opera.",
    hex: "#e08a2c",
  },
  quill: {
    name: "Quill",
    what: "Trusts nobody. Has code names for the code names.",
    hex: "#4f8f8b",
  },
};

// prettier-ignore
const OTTILIE: readonly Job[] = [
  {
    id: "errand", title: "A Small Errand", giver: "ottilie", phone: "p-heart", hour: 10, rain: 0, pay: 60,
    call: [
      ["ottilie", "Primer, dear. Alderman Grout has a cat of ours on his wall. A painted one."],
      ["ottilie", "I have swapped it for a better cat. His stays here, ours goes home to the museum."],
      ["ottilie", "The van is outside. If anybody sees you, remember: they will describe the VAN, not you."],
    ],
    set: (r, w) => {
      r.car(w, "van", "van", "blue", "studio", 6);
      r.person(w, "guard", "The museum guard", "blue", "museum", 1, 4);
    },
    steps: [
      ride("van", "Get into the blue van by the Studio"),
      bring("van", "museum", "Bring the cat to the Museum of the Hand"),
      pause(2.5, "Hang it on its old nail", { lines: [["someone", "STOP! That cat was not there yesterday!"]] }),
      lose("Get away. They look for what the guard has seen", {
        on: (r, w) => r.alarm(w, "guard", 20),
        lines: [["ottilie", "Oh dear, he saw the van. A sprayer's, a side street, a quiet cup of tea. Whatever suits you."]],
      }),
    ],
    strokes: [brisk(150), spotless()],
    after: [["ottilie", "He gave them a fine description. I have marked it: seven out of ten."]],
  },
  {
    id: "piano", title: "The Flat Seven", giver: "ottilie", phone: "p-lines", hour: 14, rain: 0, pay: 80,
    call: [
      ["ottilie", "The Theatre lent Mr. Grout its piano. He had it painted grey. The keys, too."],
      ["ottilie", "It is clean again, and goes to the Grand Hotel, where somebody can play it."],
      ["ottilie", "A piano has feelings, dear. Corners slowly. No kerbs."],
    ],
    set: (r, w) => {
      r.car(w, "lorry", "flatbed", "green", "theatre", 2).load = "piano";
      r.fragile = "lorry";
      r.whole = 1;
    },
    steps: [
      ride("lorry", "Take the lorry with the piano, at the Theatre", { meter: (r) => ["In tune", r.whole] }),
      bring("lorry", "coat-tailor", "First the tailor: a cover for it", { meter: (r) => ["In tune", r.whole] }),
      bring("lorry", "hotel", "Now to the Grand Hotel, gently", { meter: (r) => ["In tune", r.whole] }),
    ],
    strokes: [intact(0.85, "Hardly a note out of tune"), brisk(150)],
    after: [["ottilie", "The pianist wept. In the right key."]],
  },
  {
    id: "parade", title: "The Parade", giver: "ottilie", phone: "p-crook", hour: 11, rain: 0, pay: 110,
    call: [
      ["ottilie", "Founder's Day. They drive our bronze lady through the town, to be melted into doorknobs."],
      ["ottilie", "The procession halts at the Town Hall for a speech. Mr. Grout's speeches are long."],
      ["ottilie", "Long enough to get in and drive off with her. Wave, dear. In a parade one waves."],
    ],
    set: (r, w) => {
      const first = r.car(w, "band", "bus", "red", "hotel", 16);
      const float = r.car(w, "float", "flatbed", "orange", "hotel", 4);
      r.car(w, "last", "limousine", "black", "hotel", -7);
      first.load = "band";
      float.load = "statue";
      r.person(w, "mayor", "Alderman Grout", "black", "townhall", 1, 3);
      r.person(w, "g1", "A trombonist", "red", "townhall", 1, 6);
      r.person(w, "g2", "A lady with a flag", "lilac", "townhall", 2, -3);
      r.drive("band", ["townhall"], 0.62);
      r.drive("float", ["townhall"], 0.62);
      r.drive("last", ["townhall"], 0.62);
    },
    steps: [
      { text: "Stroll to the Town Hall and wait for the parade",
        goal: (_, w) => { const p = where(w, "townhall"); return goal("foot", p.x, p.z, 30); },
        done: (r, w) => {
          const f = r.cars.get("float")!;
          const p = where(w, "townhall");
          if (Math.hypot(f.x - p.x, f.z - p.z) > 26 || !near(w, p.x, p.z, 50)) return false;
          for (const s of r.scripts) [s.arrived, s.at, s.car.way, s.car.driver, s.car.hand] = [true, 9, null, Driver.none, true];
          return true;
        } },
      ride("float", "He is speaking. Take the orange float with the statue", {
        lines: [["someone", "Citizens! Colour is a kind of noise, and noise must cease..."]],
      }),
      lose("The whole town has seen you. Make the float into something else", { on: (r, w) => { r.alarm(w, "mayor", 34); r.alarm(w, "g1", 6); } }),
      bring("float", "school", "Bring her to the School of Drawing"),
    ],
    strokes: [brisk(240), spotless("Not a scratch on the float")],
    after: [["ottilie", "She stands in the life class now. She has always wanted to be drawn, not polished."]],
  },
  {
    id: "opening", title: "Opening Night", giver: "ottilie", phone: "p-long", hour: 19.2, rain: 0, pay: 120,
    call: [
      ["ottilie", "Tonight the whole council sits in the Theatre. Under a chandelier, beside our Vermouth."],
      ["ottilie", "Vermouth, dear. A very minor master. I shall arrive as a countess and leave with it."],
      ["ottilie", "You are the chauffeur. Black coat, white limousine, not one scratch. My little blue car is at the Seamen's Mission, where the coats are."],
    ],
    set: (r, w) => {
      r.car(w, "mine", "bean", "blue", "coat-mission", 7);
      r.car(w, "limo", "limousine", "white", "customs", 0);
      r.person(w, "aunt", "The Countess", "lilac", "hotel", 2, 5);
      r.person(w, "usher", "An usher", "red", "theatre", 1, -5);
    },
    steps: [
      dress("black", "A chauffeur wears black. The Mission has coats"),
      ride("limo", "The limousine waits at the Custom House"),
      fetch("limo", "aunt", "Fetch the Countess at the Grand Hotel"),
      bring("limo", "theatre", "To the Theatre Royal, in style"),
      pause(7, "Wait. Look bored", { lines: [["ottilie", "Two minutes. Keep the engine warm and your face cold."]] }),
      { ...bring("limo", "wharf", "Go! To Strand Wharf"), on: (r, w) => r.alarm(w, "usher", 30),
        lines: [["someone", "THE VERMOUTH! Stop that car!"], ["ottilie", "The second act was weak in any case."]] },
      lose("And now become invisible"),
    ],
    strokes: [spotless("The limousine without a scratch"), brisk(330)],
    after: [["ottilie", "They hung my copy up again by mistake. I am insulted and delighted."]],
  },
  {
    id: "tide", title: "High Tide", giver: "ottilie", phone: "p-pointer", hour: 6.6, rain: 0, pay: 120,
    call: [
      ["ottilie", "The lighthouse on the Thumb has a lens of cut glass, a century old. It makes rainbows."],
      ["ottilie", "Grey & Sons will replace it with a sensible bulb. On Monday. So, today."],
      ["ottilie", "The bridge is shut, they are painting it. Take the ferry at Strand Wharf. Sit still on it."],
    ],
    set: (r, w) => { r.car(w, "van", "van", "white", "p-pointer", 7); },
    steps: [
      ride("van", "Take the white van"),
      bring("van", "wharf", "To the ferry at Strand Wharf"),
      { text: "Onto the ferry", goal: (_, w) => { const p = where(w, "wharf"); return goal("use", p.x, p.z, 7); }, done: (_, w) => w.me.x > 285 && w.ferry.t <= 0 },
      { ...bring("van", "lighthouse", "Drive to the lighthouse"), on: (_, w) => { w.thumb = true; } },
      pause(3, "Unscrew it. Clockwise. The other clockwise", { lines: [["quill", "This is the lamp. No names. The bridge is open again: they have run out of grey."]] }),
      bring("van", "studio", "Bring the lens to the Studio, over the bridge", {
        on: (r, w) => { r.cars.get("van")!.load = "lens"; r.alarm(w, "", 26); },
        lines: [["ottilie", "They know that something is gone. Nobody saw what drove away. Keep it so."]],
      }),
      lose(),
    ],
    strokes: [unseen(3), brisk(330)],
    after: [["ottilie", "It lies on the kitchen table. The milk jug has a rainbow."]],
  },
  {
    id: "hand", title: "A Question of Time", giver: "ottilie", phone: "p-fate", hour: 16, rain: 0, pay: 130,
    call: [
      ["ottilie", "The Town Hall clock runs eleven minutes fast, so that everybody hurries. Mr. Grout's idea."],
      ["ottilie", "We need a long ladder, a loud reason and a red vehicle."],
      ["ottilie", "The Fire Station has all three. The horn turns on the siren, and with a siren nobody asks."],
    ],
    set: (r, w) => {
      r.car(w, "sink-engine", "engine", "red", "firehouse", 0);
      r.person(w, "chief", "The fire chief", "blue", "firehouse", 1, 5);
      r.person(w, "clerk", "A town clerk", "brown", "townhall", 1, 5);
    },
    steps: [
      ride("sink-engine", "Borrow the fire engine"),
      bring("sink-engine", "townhall", "To the Town Hall. The horn is the siren", { on: (r, w) => r.alarm(w, "chief", 16) }),
      pause(5, "Up the ladder. Eleven minutes back", { lines: [["someone", "Is it burning?"], ["me", "Only time, madam."]] }),
      { ...bring("sink-engine", "firehouse", "Bring the engine back before they miss it"), on: (r, w) => r.alarm(w, "clerk", 26) },
      foot("p-lines", "Walk away to the telephone on Head Line"),
      lose("Look like somebody who has never seen a ladder"),
    ],
    strokes: [brisk(270), spotless("The engine as good as new")],
    after: [["ottilie", "The whole town came home eleven minutes early to its supper. I had soup."]],
  },
  {
    id: "rehearsal", title: "Dress Rehearsal", giver: "ottilie", phone: "p-little", hour: 21.5, rain: 0, pay: 140,
    call: [
      ["ottilie", "Forty barrels of Municipal Grey stand at the Fish Market, for all the houses of the town."],
      ["ottilie", "I should like them to be in the sea. Off the end of Long Quay it is deep, and nobody swims."],
      ["ottilie", "Do get out before it goes in. Or just after. The water is warm this month."],
    ],
    set: (r, w) => {
      r.car(w, "sink-lorry", "flatbed", "grey", "hall", 0).load = "barrels";
      r.person(w, "watch", "The night watchman", "mustard", "hall", 3, 9);
    },
    steps: [
      ride("sink-lorry", "Take the lorry with the barrels, in the Fish Market"),
      pass("sink-lorry", "tip", "To the end of Long Quay", { on: (r, w) => r.alarm(w, "watch", 36), lines: [["someone", "My barrels! All forty of my barrels!"]] }),
      { text: "Over the edge with it, at the very end",
        goal: (r, w) => { const v = r.cars.get("sink-lorry")!; const [x, z] = END(w); return v.sunk > 0 ? null : w.me.car !== v ? goal("enter", v.x, v.z, 3, v) : goal("sink", x, z, 8, v); },
        done: (r) => r.cars.get("sink-lorry")!.sunk > 1 },
      lose("You are wet, but you are nobody. Get lost"),
    ],
    strokes: [brisk(240), unseen(6)],
    after: [["ottilie", "The herrings are a little grey this week. They think it is fog."]],
  },
  {
    id: "portrait", title: "Portrait of an Inspector", giver: "ottilie", phone: "p-moon", hour: 9.5, rain: 0, pay: 140,
    call: [
      ["ottilie", "Inspector Vane turns fifty. Nobody at the station has thought of it. I have painted a portrait."],
      ["ottilie", "It is very like. That is the trouble: it shows who has been hanging about there all year."],
      ["ottilie", "Carry it in by the front door. In a white coat one is always from the laboratory."],
    ],
    set: (r, w) => {
      r.car(w, "bean", "bean", "pink", "p-moon", 7);
      r.person(w, "desk", "The desk sergeant", "black", "station", 1, 5);
      w.post("coat-tailor");
    },
    steps: [
      dress("white", "White coat first. The tailor's door is watched, others are not"),
      ride("bean", "The portrait is in the pink car"),
      bring("bean", "station", "To the Police Station, like somebody with a parking permit"),
      foot("station", "In by the front door"),
      { ...lose("They have looked at the back of the picture. Your name is not on it. Run"), on: (r, w) => { r.alarm(w, "desk", 34); },
        lines: [["vane", "It is excellent. It is ME. Who... STOP THAT LABORATORY!"]] },
    ],
    strokes: [brisk(270), unseen(8)],
    after: [["ottilie", "He has hung it in his office. Facing the wall, but he turns it round at lunch."]],
  },
];
const END = (w: Parameters<typeof where>[0]): [number, number] => {
  const p = w.city.place("tip");
  const l = Math.hypot(p.x - p.roadX, p.z - p.roadZ);
  return [p.x + ((p.x - p.roadX) / l) * 26, p.z + ((p.z - p.roadZ) / l) * 26];
};

// prettier-ignore
const BRUNO: readonly Job[] = [
  {
    id: "wet", title: "Wet Paint", giver: "bruno", phone: "p-ring", hour: 9, rain: 0, pay: 70,
    call: [
      ["bruno", "PRIMER! They have done it. Three cars of Grey & Sons, on MY street, in GREY. I am blind."],
      ["bruno", "You have the atomiser? A little press, and it sings. Any colour. I beg you. Not grey."],
      ["bruno", "It is only watercolour. But so is life!"],
    ],
    set: (r, w) => {
      r.car(w, "a", "van", "grey", "spray-ring", 17);
      r.car(w, "b", "saloon", "grey", "works", 0);
      r.car(w, "c", "van", "grey", "customs", 0);
      r.car(w, "mine", "scooter", "green", "p-ring", 5);
      r.drive("c", ["p-pointer", "hotel", "p-long", "customs"], 0.7, true);
    },
    steps: [
      tint("a", null, "Spray the grey van near Lack & Sons"),
      tint("b", null, "And the grey saloon before their works on Long Quay", { lines: [["bruno", "Bellissimo! I heard it from here."]] }),
      tint("c", null, "The last one is on the move. Follow it and spray"),
      lose("Now look innocent"),
    ],
    strokes: [brisk(240), unseen(2)],
    after: [["bruno", "I cried. My wife cried. The dog cried, but he always does."]],
  },
  {
    id: "milk", title: "Milk Before Seven", giver: "bruno", phone: "p-moon", hour: 5.3, rain: 0, pay: 70,
    call: [
      ["bruno", "My cousin Alfio has the milk round, and a cold like Vesuvius. You drive. He sneezes at home."],
      ["bruno", "Under the crates lie leaflets for a concert that is not allowed. Five doors. Before seven!"],
      ["bruno", "It is a milk float. Do not ask it to hurry. It has its pride."],
    ],
    set: (r, w) => { r.car(w, "float", "float", "white", "dairy", 0); },
    steps: [
      ride("float", "The milk float stands at the Dairy"),
      rounds("float", ["observatory", "depot", "studio", "paper", "bakery"], "Five doors: stop at each", { on: (r) => { r.clock = 205; } }),
    ],
    strokes: [{ text: "Half a minute to spare", test: (r) => r.clock > 30 }, spotless("Not a drop spilt")],
    after: [["bruno", "Four hundred came! Alfio sang! With the cold it was even better."]],
  },
  {
    id: "round", title: "Round and Round", giver: "bruno", phone: "p-cuff", hour: 15, rain: 0, pay: 90,
    call: [
      ["bruno", "Ottilie needs the Museum empty of police. All of them. For a minute only."],
      ["bruno", "So! You take my own car, red as my heart, and you show it to them. ALL of it."],
      ["bruno", "Let them come after you, and do not let them have you. Then: poof!"],
    ],
    set: (r, w) => { r.car(w, "sports", "sports", "red", "p-cuff", 7); },
    steps: [
      ride("sports", "Take Bruno's red sports car"),
      lead(36, "Get the police behind you, and keep them there", { on: (r, w) => {
          w.telling.push({ due: w.tick + 60, by: null, who: "Bruno, disguising his voice", from: "call", street: "Cuff Road", x: w.me.x, z: w.me.z, deed: "job", heat: 34, seen: { colour: 1 << paint("red"), kind: 1 << 6, coat: 255, plate: "?????", way: 6, foot: false, far: 0 } });
        },
        lines: [["bruno", "Hallo, police? A RED SPORTS CAR! With a beautiful driver! No, I am nobody!"]] }),
      lose("Enough! Now disappear", {
        // A piano across the road: whoever is behind me has to go round it.
        on: (_, w) => {
          w.heat = Math.min(w.heat, 34);
          for (const c of w.cops) if (c.target === ME && c.car) c.car.halt = Math.max(c.car.halt, w.tick + 9 * HZ);
        },
        lines: [["quill", "Removal van across the road behind you. Two men, one piano, no hurry. You have nine seconds."]],
      }),
    ],
    strokes: [brisk(170), spotless("Bruno's car without a scratch")],
    after: [["bruno", "Eleven minutes she had the whole Museum. She only moved one picture. To the left."]],
  },
  {
    id: "mayor", title: "The Mayor's New Colour", giver: "bruno", phone: "p-mount", hour: 12, rain: 0, pay: 120,
    call: [
      ["bruno", "Every noon Grout drives from his villa to the harbour, in black, in the back, asleep."],
      ["bruno", "You will paint his car. Pink! While he is IN it. While it is DRIVING."],
      ["bruno", "Then stay with him to the end. I want to know what face he makes. Describe me the face!"],
    ],
    set: (r, w) => {
      r.car(w, "mine", "saloon", "blue", "p-mount", 6);
      r.car(w, "limo", "limousine", "black", "villa", 0);
      r.drive("limo", ["school", "townhall", "customs"], 0.85);
      r.script("limo")!.until = w.tick + 25 * HZ;
    },
    steps: [
      tint("limo", "pink", "Load PINK and spray the mayor's black limousine", { lost: (r) => (r.script("limo")?.arrived ? "He has arrived, and he is still black." : null) }),
      tail("limo", ["townhall", "customs"], "Follow him. He must not notice you", { lines: [["someone", "Hmm? Smells of roses. Drive on, Pym."]] }),
      pause(3, "Look at that face", { lines: [["someone", "WHO... WHAT... PYM! WHY AM I PINK?"], ["bruno", "Tell me. Slowly. Leave nothing out."]] }),
      lose("Go, before he describes you"),
    ],
    strokes: [brisk(260), unseen(3)],
    after: [["bruno", "He has kept it! His wife likes it! It is a catastrophe, it is a triumph!"]],
  },
  {
    id: "quick", title: "Quick Brushes", giver: "bruno", phone: "p-crook", hour: 18.4, rain: 0, pay: 130,
    call: [
      ["bruno", "The brothers Tint say that they are faster than you. They say it in MY shop, eating MY olives."],
      ["bruno", "From Crook Place around the whole hand and back. A bean against a bean."],
      ["bruno", "If you lose I must give them the recipe for my red. Do not look at me. DRIVE."],
    ],
    set: (r, w) => {
      r.car(w, "mine", "bean", "red", "p-crook", 0);
      r.car(w, "t1", "bean", "blue", "p-crook", 9);
      r.car(w, "t2", "bean", "yellow", "p-crook", -7);
    },
    steps: [
      ride("mine", "Take the red one"),
      pause(3, "Ready...", { lines: [["someone", "Ciao, slowcoach!"]], tick: (r, w) => { const v = r.cars.get("mine")!; if (r.since < 3 * HZ - 5 && w.me.car === v) { v.vx *= 0.8; v.vz *= 0.8; } } }),
      course("mine", ["hotel", "townhall", "studio", "observatory", "bakery", "railway", "school", "belvedere", "p-crook"], "Around the hand. Be back first", ["t1", "t2"]),
    ],
    strokes: [brisk(175), spotless("Not a scratch, not even from the brothers")],
    after: [["bruno", "They ate their own hats. No olives for them. NEVER again olives."]],
  },
  {
    id: "herring", title: "Herring Red", giver: "bruno", phone: "p-little", hour: 13, rain: 0, pay: 140,
    call: [
      ["bruno", "In ten minutes the whole police will look for one RED VAN. Yours. You cannot help it, it will be on the wireless."],
      ["bruno", "So I ask you: what if there are THREE red vans? Two poor souls, one sinner!"],
      ["bruno", "Paint two others red. Then yours may be seen. Let them count!"],
    ],
    set: (r, w) => {
      r.car(w, "van", "van", "red", "p-little", 7);
      r.car(w, "h1", "van", "white", "hall", 21);
      r.car(w, "h2", "van", "green", "townhall", 0);
      r.drive("h1", ["studio", "p-ring", "hall"], 0.9, true);
      r.drive("h2", ["paper", "theatre", "townhall"], 0.9, true);
      r.marks.wrong = w.stats.wrong;
    },
    steps: [
      ride("van", "Take the red van"),
      tint("h1", "red", "Load RED and spray the white van"),
      tint("h2", "red", "And the green one"),
      bring("van", "works", "Now to Grey & Sons: their order books want to go for a ride"),
      lose("One red van among three. Drive like the other two", { on: (r, w) => { r.person(w, "porter", "The porter of Grey & Sons", "brown", "works", 1, 6); r.alarm(w, "porter", 46); },
        lines: [["someone", "A van! A RED one! No, that one! No, THAT one!"]] }),
    ],
    strokes: [{ text: "An innocent van was stopped", test: (r, w) => w.stats.wrong > (r.marks.wrong ?? 0) }, brisk(300)],
    after: [["bruno", "They have arrested a florist, a florist's cousin and themselves. Bravo!"]],
  },
  {
    id: "bus", title: "Nobody's Bus", giver: "bruno", phone: "p-fate", hour: 17, rain: 0, pay: 140,
    call: [
      ["bruno", "Grout has cancelled the number nine. The bus of the grandmothers! How do they get to the opera?"],
      ["bruno", "It stands in the Tram Depot. Take it. Drive the line one last time. All the stops!"],
      ["bruno", "And be gentle. My grandmother is on it. She has a handbag."],
    ],
    set: (r, w) => {
      r.car(w, "bus", "bus", "green", "depot", 0);
      r.person(w, "keeper", "The depot keeper", "blue", "depot", 1, 8);
      r.fragile = "bus";
      r.whole = 1;
      r.frail = 0.2;
      r.broken = "The grandmothers have got off. They walk, and they talk about you.";
    },
    steps: [
      ride("bus", "Take the bus at the Tram Depot"),
      rounds("bus", ["studio", "townhall", "hotel"], "The number nine: stop everywhere", {
        on: (r, w) => r.alarm(w, "keeper", 10), meter: (r) => ["The grandmothers", r.whole],
        lines: [["bruno", "They look for a GREEN bus. So let it be another colour! Nonna has always wanted a yellow one."]] }),
      bring("bus", "theatre", "And now to the Theatre. The curtain waits", { meter: (r) => ["The grandmothers", r.whole] }),
    ],
    strokes: [intact(0.7, "No grandmother has complained"), brisk(300)],
    after: [["bruno", "Nonna says you brake like her second husband. It is a compliment. I think."]],
  },
  {
    id: "airmail", title: "Air Mail", giver: "bruno", phone: "p-long", hour: 16.5, rain: 0, pay: 150,
    call: [
      ["bruno", "Listen. LISTEN. Between Ring Quay and Long Quay there is water. And a board. And I have an idea."],
      ["bruno", "The police close the bridges tonight. So we do not use the bridges!"],
      ["bruno", "Fast, faster, then nothing under you but herrings. Bring the parcel over. Sing while you fly!"],
    ],
    set: (r, w) => {
      r.car(w, "sports", "sports", "yellow", "p-ring", 7);
      w.put(w.city.place("p-ring").doorX, w.city.place("p-ring").doorZ, 0);
    },
    steps: [
      ride("sports", "Take the yellow car on Ring Quay"),
      { text: "Over the water from Tar Lane, at full speed",
        goal: (r, w) => { const v = r.cars.get("sports")!; if (w.me.car !== v) return goal("enter", v.x, v.z, 3, v); const p = w.city.ramps[1]!; return goal("sink", p.x, p.z, 6, v); },
        lines: [["bruno", "From the far end of the lane! Aim for the board! Do NOT brake!"]],
        done: (r, w) => { const v = r.cars.get("sports")!; const p = w.city.ramps[1]!; return w.me.car === v && !v.flying && v.sunk === 0 && (v.x - p.x) * p.dx + (v.z - p.z) * p.dz > 22 && Math.abs(-(v.x - p.x) * p.dz + (v.z - p.z) * p.dx) < 40; } },
      bring("sports", "railway", "And now to Cuff Station with it. The 17:14 does not wait", { on: (r, w) => { r.clock = 110; r.alarm(w, "", 24); } }),
    ],
    strokes: [brisk(120), { text: "Landed 20 metres or further", test: (_, w) => w.farthest >= 20 }],
    after: [["bruno", "I watched it with one eye. The other eye I had closed, to pray."]],
  },
];
// prettier-ignore
const QUILL: readonly Job[] = [
  {
    id: "look", title: "What Did He Look Like?", giver: "quill", phone: "p-crook", hour: 11, rain: 0, pay: 60,
    call: [
      ["quill", "Do not say your name. Do not say my name. Do not say 'hello', it is a pattern."],
      ["quill", "A test. I have already telephoned the police. They have your description. Read the slip."],
      ["quill", "Change every single thing that is on it. Then drive past their own front door, slowly."],
    ],
    set: (r, w) => { r.car(w, "car", "saloon", "red", "p-crook", 7); },
    steps: [
      ride("car", "Get into the red saloon"),
      { text: "The slip knows a colour. Take another one", goal: (_, w) => goal("spray", w.me.x, w.me.z, 99, w.me.car, paint("blue")),
        on: (_, w) => { const v = w.me.car!; w.telling.push({ due: w.tick + 90, by: null, who: "A voice through a handkerchief", from: "call", street: "Crook Place", x: v.x, z: v.z, deed: "take", heat: 16, seen: { colour: 1 << colour(v), kind: 1 << v.kind, coat: 1 << w.me.coat, plate: "?????", way: -1, foot: false, far: 0 } }); },
        lines: [["quill", "Hold the atomiser on your own car. Or a sprayer's. I look away."]],
        done: (r, w) => r.since > 100 && w.me.car !== null && !(w.slip.colour & (1 << colour(w.me.car))) },
      { text: "It knows a coat, too. Put on another one", goal: (_, w) => { const p = w.city.place("coat-theatre"); return goal("coat", p.doorX, p.doorZ, 3); },
        lines: [["quill", "Tailors, launderettes, stage doors. They sell coats and forget faces."]],
        done: (_, w) => !(w.slip.coat & (1 << w.me.coat)) || w.slip.empty },
      { ...pass("", "station", "Now past the Police Station. Slowly. Nod, if you must"), lost: (_, w) => (w.chased ? "They have recognised you. What was on the slip?" : null) },
    ],
    strokes: [brisk(210), { text: "Nobody even looked closer", test: (_, w) => w.why === null }],
    after: [["quill", "Adequate. I did not recognise you either, and I followed you the whole way."]],
  },
  {
    id: "followed", title: "Not Followed", giver: "quill", phone: "p-heart", hour: 13, rain: 0, pay: 70,
    call: [
      ["quill", "A grey saloon leaves the tailor's soon. In it sits a man who looks into his mirror. Constantly."],
      ["quill", "I want to know where he goes. Not too near: he remembers cars. A car, that is, of ONE colour."],
      ["quill", "You have an atomiser. I say no more. I have already said too much."],
    ],
    set: (r, w) => {
      r.car(w, "mine", "bean", "yellow", "p-heart", 6);
      r.car(w, "he", "saloon", "grey", "coat-tailor", 0);
    },
    steps: [
      ride("mine", "Take the small yellow car"),
      tail("he", ["paper", "theatre", "townhall", "p-ring", "netloft"], "Follow the grey saloon, not too near", { on: (r, w) => { r.drive("he", ["paper", "theatre", "townhall", "p-ring", "netloft"], 0.95); void w; } }),
      { ...foot("netloft", "He has gone into the net loft. Listen at the door"), lines: [["quill", "The net loft. Of course. Naturally. Where is that?"]] },
      pause(3, "Listen", { lines: [["someone", "...every house in Palmouth, one single grey. The Alderman signs on Founder's Day..."]] }),
    ],
    strokes: [brisk(230), { text: "Changed colour on the way", test: (_, w) => (w.me.car ?? w.me.last)?.over !== -1 || w.stats.painted > 0 }],
    after: [["quill", "One single grey. I like grey. But not THAT much grey."]],
  },
  {
    id: "phones", title: "Three Telephones", giver: "quill", phone: "p-fate", hour: 17.5, rain: 0, pay: 80,
    call: [
      ["quill", "This line is unsafe. Go to the box on Station Street. You have fifty seconds."],
      ["quill", "Why fifty? Because they need sixty."],
    ],
    set: (r, w) => { r.car(w, "mine", "scooter", "red", "p-fate", 6); },
    steps: [
      { ...foot("p-moon", "To the telephone on Station Street"), on: (r) => { r.clock = 55; } },
      { ...foot("p-heart", "To the telephone on Heart Line"), on: (r) => { r.clock = 65; }, lines: [["quill", "Unsafe, too. I can hear myself. Heart Line, now."]] },
      { ...foot("p-ring", "To the telephone on Ring Quay"), on: (r) => { r.clock = 70; }, lines: [["quill", "Somebody is breathing. Perhaps I. Ring Quay!"]] },
      pause(3, "Listen", { lines: [["quill", "Good. The message is: 'Buy eggs.' That is all. We have no eggs."]] }),
    ],
    strokes: [brisk(140), unseen(0)],
    after: [["quill", "The eggs were excellent. Burn this telephone."]],
  },
  {
    id: "taxi", title: "Taxi, Please", giver: "quill", phone: "p-crook", hour: 18.8, rain: 0, pay: 110,
    call: [
      ["quill", "Where does one hide a leaf? In a wood. Where does one hide a forger? In a taxi."],
      ["quill", "Fetch my friend, code name Teaspoon, at the Seamen's Mission. The police have a yellow taxi on their slip."],
      ["quill", "There are nineteen yellow taxis. Drive like the other eighteen."],
    ],
    set: (r, w) => {
      r.car(w, "taxi", "taxi", "yellow", "rank", 0);
      r.person(w, "spoon", "Teaspoon", "brown", "coat-mission", 3, 5);
      r.marks.chases = w.stats.chases;
    },
    steps: [
      ride("taxi", "Take the taxi at the rank on Crook Place"),
      fetch("taxi", "spoon", "Fetch Teaspoon at the Seamen's Mission"),
      { ...bring("taxi", "paper", "To the Palmouth Palm. Calmly"), on: (_, w) => { w.telling.push({ due: w.tick + 60, by: null, who: "The Mission's cook", from: "call", street: w.city.nameAt(w.me.x, w.me.z), x: w.me.x, z: w.me.z, deed: "job", heat: 40, seen: { colour: 1 << paint("yellow"), kind: 1 << 3, coat: 255, plate: "?????", way: 2, foot: false, far: 0 } }); },
        lines: [["someone", "Is that a police car? Is THAT one? Are you one?"]] },
      bring("taxi", "railway", "He has changed his mind: Cuff Station", { lines: [["someone", "No, no. Too obvious. The station. Trains have two ends."]] }),
      lose("Teaspoon is on his train. Now you"),
    ],
    strokes: [spotless("A clean taxi"), { text: "At most one chase", test: (r, w) => w.stats.chases - (r.marks.chases ?? 0) <= 1 }],
    after: [["quill", "He left you a tip. It is a spoon."]],
  },
  {
    id: "rain", title: "Rain Check", giver: "quill", phone: "p-pointer", hour: 15, rain: 1, pay: 120,
    call: [
      ["quill", "Atomiser paint is watercolour. It is raining. Do you see the difficulty? I do. I always do."],
      ["quill", "The buyer at the Cuff Gate takes the parcel only out of a GREEN car. Green when it ARRIVES."],
      ["quill", "The car is white. The rain has time. You have not."],
    ],
    set: (r, w) => { r.car(w, "car", "saloon", "white", "p-pointer", 7); },
    steps: [
      ride("car", "Take the white saloon"),
      { ...bring("car", "gate", "To the Cuff Gate, and be GREEN when you get there"), on: (r) => { r.clock = 190; },
        goal: (r, w) => { const g = bring("car", "gate", "").goal(r, w)!; return g.how === "stop" ? { ...g, colour: paint("green") } : g; },
        lines: [["quill", "Paint it near the end. Under a roof, if you can. Rain does not come round corners."]],
        done: (r, w) => { const p = where(w, "gate"); return near(w, p.x, p.z, 7) && slow(w) && w.me.car === r.cars.get("car") && colour(w.me.car!) === paint("green"); } },
      bring("car", "wash-lantern", "He is content. Now wash it off, at Lantern Street"),
    ],
    strokes: [brisk(170), spotless()],
    after: [["quill", "He said: 'Nice green.' I have been analysing the sentence for an hour."]],
  },
  {
    id: "dog", title: "Vane's Dog", giver: "quill", phone: "p-moon", hour: 10.5, rain: 0, pay: 120,
    call: [
      ["quill", "Inspector Vane has lost his dog. Code name: Biscuit. Real name also Biscuit. A grave security flaw."],
      ["quill", "It follows only one thing in the world: the tune of an ice-cream van."],
      ["quill", "It sits by the Moon Pond. Lead it home to the station. Slowly. It has short legs and high standards."],
    ],
    set: (r, w) => {
      r.car(w, "ices", "ices", "pink", "school", 0);
      r.person(w, "dog", "Biscuit", "brown", "pondside", DOG, 3);
    },
    steps: [
      ride("ices", "An ice-cream van stands at the School of Drawing"),
      bring("ices", "pondside", "Drive to the Moon Pond"),
      { text: "Lead the dog to the Police Station. Not faster than it runs", meter: (r) => ["Biscuit still hears it", 1 - r.meterValue],
        goal: (r, w) => { const v = r.cars.get("ices")!; if (w.me.car !== v) return goal("enter", v.x, v.z, 3, v); const p = where(w, "station"); return goal("lead", p.x, p.z, 8, v); },
        tick: (r, w) => {
          const d = r.people.get("dog")!;
          const v = r.cars.get("ices")!;
          const [dx, dz] = [v.x - Math.cos(v.yaw) * 4.4 - d.x, v.z - Math.sin(v.yaw) * 4.4 - d.z];
          const far = Math.hypot(dx, dz);
          const fast = far > 26 || w.me.car !== v ? 0 : Math.min(8.4, far * 2.4);
          d.mood = 5;
          d.vx = far > 0.4 ? (dx / far) * fast : 0;
          d.vz = far > 0.4 ? (dz / far) * fast : 0;
          r.meterValue = Math.max(0, Math.min(1, r.meterValue + (far > 26 ? 0.14 : -0.3) * DT));
        },
        lost: (r) => (r.meterValue >= 1 ? "Biscuit has lost the tune, and sat down." : null),
        done: (r, w) => { const p = where(w, "station"); const d = r.people.get("dog")!; return Math.hypot(d.x - p.x, d.z - p.z) < 14 && slow(w); } },
      lose("They would like to thank you. Do not let them", { on: (r, w) => { r.person(w, "desk", "The desk sergeant", "black", "station", 1, 5); r.alarm(w, "desk", 12); }, lines: [["vane", "BISCUIT! Who brought... an ice-cream van? Find that ice-cream van. Gently."]] }),
    ],
    strokes: [brisk(260), spotless("The van without a scratch")],
    after: [["quill", "The inspector smiled. I have a photograph. It is under my floor."]],
  },
  {
    id: "grey", title: "Grey Area", giver: "quill", phone: "p-ring", hour: 22.5, rain: 0, pay: 150,
    call: [
      ["quill", "Tonight at Grey & Sons: the recipe for Municipal Grey. One sheet. In a safe. The safe is grey."],
      ["quill", "Their chemists wear white coats. Nobody asks a white coat anything, for fear of an answer."],
      ["quill", "Leave the car round the corner. Whoever sees a car will describe a car."],
    ],
    set: (r, w) => {
      r.car(w, "mine", "saloon", "black", "p-ring", 7);
      r.person(w, "g1", "A night porter", "brown", "works", 1, 6);
    },
    steps: [
      dress("white", "A white coat. The Seamen's Mission is open all night"),
      foot("works", "Go into the works on Long Quay, on foot", { lost: (_, w) => (w.chased ? "Not tonight. They are awake now." : null) }),
      pause(5, "The combination is his birthday. It is always the birthday", { lines: [["someone", "Evening, Professor."], ["me", "Hm."]] }),
      { ...bring("", "studio", "Out, and to the Studio with it"), on: (r, w) => r.alarm(w, "g1", 34), lines: [["someone", "Wait. We have no professor."]] },
      lose(),
    ],
    strokes: [brisk(260), unseen(4)],
    after: [["quill", "The recipe: black, white, and no imagination. As I suspected."]],
  },
  {
    id: "night", title: "Night Flight", giver: "quill", phone: "p-pointer", hour: 23, rain: 0, pay: 160,
    call: [
      ["quill", "They have a helicopter now. I heard it think. It sees colour and shape, nothing else, and nothing through a roof."],
      ["quill", "I must be moved. Tonight. I am in the boot. Do NOT look, I am a surprise."],
      ["quill", "Through the Cuff Tunnel. In there we wait until it is bored. Then to the station."],
    ],
    set: (r, w) => { r.car(w, "car", "saloon", "violet", "p-pointer", 7); },
    steps: [
      ride("car", "Take the violet saloon"),
      { text: "Into the Cuff Tunnel, under Mount Vesper", 
        on: (_, w) => { w.telling.push({ due: w.tick + 30, by: null, who: "An anonymous grey gentleman", from: "call", street: "Pointer Quay", x: w.me.x, z: w.me.z, deed: "job", heat: 90, seen: { colour: 1 << paint("violet"), kind: 1 << 2, coat: 255, plate: "?????", way: 2, foot: false, far: 0 } }); },
        lines: [["quill", "That is it. The noise. Drive, but not like somebody who is driving."]],
        goal: (r, w) => { const v = r.cars.get("car")!; if (w.me.car !== v) return goal("enter", v.x, v.z, 3, v); const [x, z] = TUNNEL(w); return goal("stop", x, z, 14, v); },
        done: (r, w) => { const [x, z] = TUNNEL(w); return near(w, x, z, 16) && w.me.car === r.cars.get("car") && w.city.coverAt(w.me.x, w.me.z) > 0; } },
      { text: "Wait in the tunnel until nobody looks any more. Change, if you can", goal: () => goal("look", 0, 0, 0),
        done: (_, w) => w.stage < 3 && !w.chased, lines: [["quill", "Dark. Damp. Echo. I should like to live here."]] },
      bring("car", "railway", "Now to Cuff Station"),
    ],
    strokes: [brisk(330), { text: "Never caught in the searchlight for long", test: (r) => r.statements < 14 }],
    after: [["quill", "I am on the train. Or I want you to think so. Or I want you to think that."]],
  },
];
const TUNNEL = (w: Parameters<typeof where>[0]): [number, number] => {
  const e = w.city.edges.find((o) => o.tunnel)!;
  const a = w.city.nodes[e.a]!;
  return [a.x + e.dx * e.long * 0.5, a.z + e.dz * e.long * 0.5];
};
// prettier-ignore
const FINALE: Job = {
  id: "finale", title: "Hue and Cry", giver: "ottilie", phone: "p-heart", hour: 17.6, rain: 0, pay: 300, stubborn: true,
  call: [
    ["ottilie", "Founder's Eve, dear. At midnight Grey & Sons begin. Every house. Every door. One grey."],
    ["bruno", "OVER MY DEAD... over my GROUND COAT!"],
    ["quill", "I have a plan. It has nine parts. Five of them are diversions. One of the diversions is the plan."],
    ["ottilie", "The lens goes back to the lighthouse, and Mr. Lack has cut it like a paintbox. You need only drive."],
  ],
  set: (r, w) => {
    w.thumb = true;
    r.car(w, "sink-paint", "flatbed", "grey", "works", 0).load = "barrels";
    r.car(w, "engine", "engine", "red", "firehouse", 0);
    r.car(w, "sports", "sports", "white", "paper", 0).load = "lens";
    r.person(w, "bruno", "Bruno Lack", "red", "theatre", 3, 5);
    r.person(w, "porter", "The porter of Grey & Sons", "brown", "works", 1, 6);
    r.person(w, "mayor", "Alderman Grout", "black", "townhall", 1, 4);
  },
  steps: [
    ride("sink-paint", "First their lorry: the grey for tonight, at Grey & Sons"),
    { text: "Into the harbour with it, off the end of Long Quay", on: (r, w) => r.alarm(w, "porter", 26),
      lines: [["someone", "Not the barrels! Not AGAIN the barrels!"]],
      goal: (r, w) => { const v = r.cars.get("sink-paint")!; const [x, z] = END(w); return v.sunk > 0 ? null : w.me.car !== v ? goal("enter", v.x, v.z, 3, v) : goal("sink", x, z, 8, v); },
      done: (r, w) => r.cars.get("sink-paint")!.sunk > 1 && !w.me.car },
    fetch("", "bruno", "Any car. Bruno waits at the Theatre", { lines: [["bruno", "I wear my red coat! For history!"]] }),
    foot("firehouse", "To the Fire Station with him. He has mixed something"),
    ride("engine", "Take the fire engine", { lines: [["bruno", "In the tank: four thousand litres. Vermilion. Cobalt. A little nutmeg."]] }),
    bring("engine", "townhall", "To the Town Hall. Siren!"),
    pause(6, "Hose!", { on: (r, w) => { w.painted = true; r.alarm(w, "mayor", 60); }, lines: [["someone", "My beautiful grey Town Hall! It is... it is... Pym, what do you call that?"], ["bruno", "COLOUR, you doorknob!"]] }),
    lead(22, "All of them after you! The others need half a minute", { on: (r, w) => { w.heat = Math.max(w.heat, 90); r.chase(w, 2); }, lines: [["quill", "All units are behind you. This is diversion five. I am so proud. Delete that."]] }),
    ride("sports", "The lens: Ottilie's white car, at the Palmouth Palm", { lines: [["ottilie", "Change horses, dear. It looks for an engine now, not for a sports car."]] }),
    bring("sports", "lighthouse", "To the lighthouse, over the bridge, with everything they have behind you", {
      on: (_, w) => { w.heat = Math.max(w.heat, 60); }, lines: [["vane", "All cars. ALL cars. Whatever it looks like now: it looks like SOMETHING."]] }),
    pause(5, "Clockwise. The other clockwise", { on: (_, w) => { w.colours = true; w.calm(); }, lines: [["ottilie", "And now, Primer... look at the town."]] }),
  ],
  strokes: [brisk(600), spotless("With a car that one can show")],
  after: [
    ["vane", "I have here nine descriptions of you. A red van, a green coat, a duck. I shall write: 'Nobody in particular.'"],
    ["vane", "...The light. Is it going to stay like that? Good. Drive carefully."],
    ["ottilie", "Ten out of ten, dear. I do not give that."],
  ],
};
export const JOBS: readonly Job[] = [
  ...OTTILIE.flatMap((o, i) => (i < 8 ? [o, BRUNO[i]!, QUILL[i]!] : [])),
  FINALE,
];
/** How many must be done before the second and third act, and the last job. */
export const ACTS = [0, 7, 15, 24] as const;
export const actOf = (job: Job): number => {
  if (job.id === "finale") return 3;
  const list = job.giver === "ottilie" ? OTTILIE : job.giver === "bruno" ? BRUNO : QUILL;
  const i = list.indexOf(job);
  return i < 3 ? 0 : i < 6 ? 1 : 2;
};
/** What rings now: the next one of each giver, if its act has come. */
export function ringing(done: ReadonlySet<string>): Job[] {
  if (done.size >= ACTS[3] && !done.has("finale")) return [FINALE];
  const out: Job[] = [];
  for (const list of [OTTILIE, BRUNO, QUILL]) {
    const next = list.find((j) => !done.has(j.id));
    if (next && done.size >= ACTS[actOf(next)]!) out.push(next);
  }
  return out;
}
export const jobOf = (id: string): Job | undefined => JOBS.find((j) => j.id === id);
