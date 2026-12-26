/** Every sentence the city can say. `{n}` is the item's count and must read right for any count above 0. */
import type { Line, NewsCode } from "../ports";

type Adviser = Exclude<Line["who"], "citizen">;

export const ADVISERS: Record<Adviser, { name: string; temper: string }> = {
  money: { name: "Odile Farthing", temper: "careful and dry" },
  building: { name: "Gus Trowel", temper: "eager and hands-on" },
  people: { name: "Marigold Bellamy", temper: "warm and hopeful" },
};

export const CITIZENS: readonly string[] = [
  "Pip Alder",
  "Nan Thimble",
  "Otto Brindle",
  "Sunny Okafor",
  "Mabel Quince",
  "Teo Larkspur",
  "Ines Pebble",
  "Barnaby Wick",
  "Lulu Fennel",
  "Rafi Sorrel",
  "Greta Plum",
  "Hugo Marrow",
];

export const TEXTS: Record<NewsCode, Record<Line["who"], string[]>> = {
  welcome: {
    money: [
      "Welcome. I count the money. Please give me something pleasant to count.",
      "Good day. The treasury is open, and for once it is not empty.",
      'I am your money adviser. I say "no" kindly and often.',
    ],
    building: [
      "At last, a mayor! I have had my shovel ready since breakfast.",
      "All this empty land. I can hardly stand still.",
      "Draw me a road and I will show you what happens next.",
    ],
    people: [
      "Welcome! A city is only people, so please be nice to them.",
      "Hello, mayor. I will tell you how everyone feels, even before coffee.",
    ],
    citizen: [
      "Is this the new town? I brought my own chair, just in case.",
      "So you are the mayor. You look taller on the posters we have not printed yet.",
      "Nice field. I hear it will be a city one day.",
      "Good luck, mayor. We are all pretending we know what we are doing.",
    ],
  },
  firstHouse: {
    money: [
      "Our first taxpayer. Somebody frame this moment.",
      "One house. The budget has stopped crying.",
      "The first house is up. I have already started a very small ledger for it.",
    ],
    building: [
      "Look at that roof! Straight as a ruler. Nearly.",
      "The first house! I may shed a tear into the cement.",
      "One door, two windows and a chimney. This is how great cities begin.",
    ],
    people: [
      "Somebody lives here now. We are officially not a field.",
      "Our first neighbours, although they have nobody to be neighbours with.",
    ],
    citizen: [
      "We moved in first, so we choose the street names. That is the rule, yes?",
      "The view is wonderful. There is nothing in the way at all.",
      "I love my new house. The nearest noise is a bird.",
      "First house on the street. Also the only house on the street.",
    ],
  },
  newcomers: {
    money: [
      "New residents: {n}. I can hear the tax forms rustling.",
      "More people, more income, more forms. A lovely day.",
      "Arrivals today: {n}. I shall greet each one with a receipt.",
    ],
    building: [
      "People keep coming. We had better keep building.",
      "Moving vans are queuing. Music to my ears.",
    ],
    people: [
      "Newcomers: {n}. Someone should bake a very large cake.",
      "Fresh faces in town! I will try to learn every name.",
      "Arrived and unpacking: {n}. Please wave at them.",
    ],
    citizen: [
      "We just arrived. Where does one find a good loaf of bread?",
      "I came for a weekend and I have bought curtains.",
      "My cousin said this town is nice. My cousin is coming too.",
      "The new people next door returned my ladder. I never lent it, but still.",
    ],
  },
  leavers: {
    money: [
      "Residents gone: {n}. Each one took a wallet with them.",
      "People are leaving. My columns are getting shorter, and not in a good way.",
    ],
    building: [
      "Empty windows. Houses do not like that, and neither do I.",
      "Some homes are dark now. Let us find out why before we build more.",
    ],
    people: [
      "Moved away: {n}. They promised to send a postcard.",
      "People are packing. Ask what they miss here, then give it to the rest of us.",
      "Departures: {n}. Goodbyes are bad for morale.",
    ],
    citizen: [
      "We are moving. It is not you. Well, it is a little bit you.",
      "I am off to somewhere with fewer problems, if I can find it on a map.",
      "My neighbour left and took the good gossip with him.",
      "We liked it here. We would like it more with a few repairs.",
      "The moving van is booked. Change something, and I may cancel it.",
    ],
  },
  milestone: {
    money: [
      "Population: {n}. I have bought a bigger calculator.",
      "A round number! Accountants are allowed one smile for this.",
    ],
    building: [
      "We have reached {n} people. I remember when this was mud.",
      "Look how far we have come. Mostly by road.",
      "A new mark for the city. I suggest a statue of a shovel.",
    ],
    people: [
      "Now we are {n}. That is a lot of birthdays to remember.",
      "The city has grown up a little. I am so proud I might sing.",
      "A great day! Even the man who complains about everything is clapping.",
    ],
    citizen: [
      "Do we get free cake at {n}? I am asking for a friend.",
      "I was here before it was popular. I will mention this often.",
      "Bigger city, same pigeon outside my window.",
      "Fireworks tonight! Small ones, the mayor is careful.",
    ],
  },
  needHomes: {
    money: [
      "Every family without a home is a tax form without a name.",
      "Demand for homes is high. This is the cheerful kind of problem.",
    ],
    building: [
      "People want homes: {n}. Give me some plots and stand back.",
      "We need more houses. I have bricks, I have time, I need land.",
      "Mark out some space for homes. My trowel is getting bored.",
    ],
    people: [
      "Folk would love to live here, if only there were a door for them.",
      "Waiting for a home: {n}. Let us not keep them on the pavement.",
      "My waiting list for homes is longer than my arm.",
    ],
    citizen: [
      "I have been living in my aunt's spare room. My aunt asks you to build.",
      "I would move here tomorrow. Under what roof, though?",
      "Three of us share one kettle. Please, more houses.",
      "I want a little house with a red door. Any colour of door, really.",
    ],
  },
  needJobs: {
    money: [
      "People without work pay very little tax. I have checked twice.",
      "Looking for work: {n}. That is a lot of idle wallets.",
    ],
    building: [
      "Zone somewhere for workshops and I will put chimneys on it.",
      "We need places to work. Sheds, yards, offices, anything with a clock.",
    ],
    people: [
      "People want something to do in the morning. Let us help.",
      "Without a job: {n}. They have mown every lawn twice.",
      "Too many clever hands are sitting still.",
    ],
    citizen: [
      "I can weld, bake and type. Sadly, not here.",
      "I have cleaned my house nine times. I need a job.",
      "Any work going? I own a very serious tie.",
      "My husband is at home all day. Please, somebody hire him.",
      "I have started to give the cat instructions. I miss having a job.",
    ],
  },
  needShops: {
    money: [
      "Money is sleeping in people's pockets. Shops would wake it up.",
      "No shop, no sale, no sales tax. It pains me.",
    ],
    building: [
      "Give me a corner plot. I feel a bakery coming.",
      "Zone some space for shops. I love hanging a good sign.",
    ],
    people: [
      "A town without a shop has nowhere to bump into friends.",
      "People need somewhere to buy milk and hear the news.",
    ],
    citizen: [
      "I walked for an hour to buy a single lemon.",
      "Where can a person buy socks around here? I ask politely.",
      "We have been trading eggs for haircuts. Please send shops.",
      "I dream of a shop that sells biscuits. Just one.",
      "Customers without a shop: {n}. We are starting to look at each other's pantries.",
    ],
  },
  noPower: {
    money: [
      "No power means no work, and no work means no tax. Please hurry.",
      "Without power: {n}. My adding machine is one of them.",
    ],
    building: [
      "The lights are out. Check the plants and the lines.",
      "Some places have no electricity. A new plant, or a better link, will fix it.",
      "Dark windows: {n}. I can build in the dark, but not well.",
    ],
    people: [
      "People are cold and the kettle is quiet. Power, please.",
      "Waiting for power: {n}. Candles are selling fast.",
    ],
    citizen: [
      "My toaster and I are not speaking. Where is the electricity?",
      "It is very romantic by candlelight. For the first night.",
      "I read the same page four times. It is dark in here.",
      "The freezer is off, so we are all eating ice cream now. Still, please fix it.",
      "No power again. My children have discovered conversation.",
    ],
  },
  noWater: {
    money: [
      "Dry taps lose residents, and residents are where I find coins.",
      "Without water: {n}. I have priced a bucket, and it is not a plan.",
    ],
    building: [
      "No water there. Check the pumps and the pipes.",
      "The pipes are empty. Give me a pump or a longer line.",
      "Dry buildings: {n}. A water tower would look handsome, too.",
    ],
    people: [
      "People cannot make tea. This is now a serious matter.",
      "Thirsty households: {n}. Please send water before tempers rise.",
    ],
    citizen: [
      "I turned on the tap and it sighed at me.",
      "I am washing with a damp memory.",
      "My plants are giving me looks. Water, please.",
      "We are saving every drop. There are not many to save.",
      "The dog has not had a bath in weeks. He is delighted. We are not.",
    ],
  },
  rubbish: {
    money: [
      "Collecting rubbish costs money. Not collecting it costs more.",
      "Bins overflow and the rent drops. A simple and sad sum.",
    ],
    building: [
      "Rubbish is piling up. We need a place to take it.",
      "Give me a depot for the waste, and the streets will shine.",
      "Waiting for the bin cart: {n}. I have seen smaller hills with names.",
    ],
    people: [
      "The smell is making people say unkind things.",
      "Please, somebody empty the bins. Spirits are low and noses are high.",
    ],
    citizen: [
      "The bag mountain by my gate now has its own weather.",
      "A seagull has moved into our rubbish. He seems to like it here.",
      "I hold my breath from my door to the corner.",
      "We would recycle it, if anyone would come to fetch it.",
      "Left with full bins: {n}. The foxes send their thanks.",
    ],
  },
  crime: {
    money: [
      "Every stolen bicycle is a small hole in the economy.",
      "Safety is not cheap. Trouble is dearer.",
    ],
    building: [
      "A police station would fit nicely over there. I have the drawings.",
      "Broken locks and painted walls. I would like to stop repairing both.",
    ],
    people: [
      "People feel uneasy. Some more patrols would calm them.",
      "Living where mischief is worst: {n}. People do worry.",
    ],
    citizen: [
      "Somebody borrowed my garden gnome without asking.",
      "My bicycle has left without me. I doubt it went alone.",
      'Someone took the doormat that says "Welcome". Too welcome, I suppose.',
      "I lock my door twice now. Once for hope.",
      "A pie went missing from my window. I want justice, and a new pie.",
      "An officer on this street would be a comfort.",
    ],
  },
  fire: {
    money: [
      "Fire! Think of the property values. After the firefighters have done so.",
      "Buildings on fire: {n}. Everyone is out; only the budget is sweating.",
      "Fire costs a fortune. A fire station costs less.",
    ],
    building: [
      "Smoke! Everybody is safely outside. Now save the building.",
      "Something is burning. Send the crews, and I will bring new beams later.",
      "Fires: {n}. Wood is lovely until it does this.",
    ],
    people: [
      "Fire! All the neighbours are safe and offering opinions.",
      "Flames in town. Nobody is hurt, but someone's curtains are finished.",
      "Burning now: {n}. Everyone got out, and so did the cat.",
    ],
    citizen: [
      "We are all out and fine. The kitchen is not.",
      "I only wanted toast. Please send the fire crew.",
      "There is smoke over the roofs. We are safe across the street.",
      "The fire engine is our favourite thing today. If we have one.",
    ],
  },
  sick: {
    money: [
      "Sick workers stay home. The ledger feels unwell too.",
      "A clinic is cheaper than a town full of sniffles.",
    ],
    building: [
      "We need a clinic. White walls, wide doors, I can see it now.",
      "Put a health centre near the homes, and I will paint a friendly sign.",
    ],
    people: [
      "Lots of coughs going round. People need a doctor close by.",
      "Far from a doctor: {n}. Soup helps, but a clinic helps more.",
      "Half the town is sneezing. Bless you all.",
    ],
    citizen: [
      "I have a cold and no doctor. I have told the whole bus.",
      "Atchoo. That is my full report.",
      "The nearest doctor is so far away that I got better on the way.",
      "My nose is red, my tea is cold and I want a clinic.",
      "Everyone at work sounds like a goose.",
    ],
  },
  noSchool: {
    money: [
      "Schools cost money today and earn it for twenty years.",
      "Children without a school place: {n}. A poor investment, leaving them so.",
    ],
    building: [
      "Give me a plot and a bell, and you shall have a school.",
      "We need classrooms. I promise large windows to stare out of.",
    ],
    people: [
      "Children need somewhere to learn, and parents need the quiet.",
      "Pupils with no desk: {n}. They are learning mainly how to shout.",
    ],
    citizen: [
      "Where do my children go to school? They are on the roof again.",
      "My son has taught himself to open every jar. He needs lessons.",
      "I tried to teach fractions at dinner. We all cried.",
      "I want a school near us. A short walk, a good teacher.",
      "Mum says there is no school. I am not complaining. (She is.)",
    ],
  },
  noPark: {
    money: [
      "Parks earn nothing directly. The homes around them earn plenty.",
      "A bench is a very reasonable purchase. I checked.",
    ],
    building: [
      "A little green would suit this street. Trees ask for so little.",
      "Leave me a plot for a park and I will not put a single shed on it.",
    ],
    people: [
      "People need grass to sit on and a tree to sit under.",
      "No park nearby. Folk are having picnics on doorsteps.",
    ],
    citizen: [
      "My dog thinks a lamp post is a forest.",
      "I would like to see a tree before I forget the shape.",
      "We play football between the parked carts. Please, a park.",
      "Somewhere to stroll would be nice. I am tired of strolling to the sink.",
      "I hugged a potted plant today. It has come to that.",
    ],
  },
  dirtyAir: {
    money: [
      "Dirty air makes homes cheap, and not in a way I enjoy.",
      "Smoke drives people away. Clean air is good business.",
    ],
    building: [
      "Chimneys and bedrooms should not be such close friends.",
      "Move the smoky works downwind, or plant trees between.",
    ],
    people: [
      "People are coughing at the view. Or where the view was.",
      "The air is thick. Washing comes in greyer than it went out.",
    ],
    citizen: [
      "I hung out white sheets. I brought in grey ones.",
      "I can taste the factory. It needs salt.",
      "We keep the windows shut and argue about who smells of smoke.",
      "The sun came up today, I am told.",
      "My sparrows now wear a darker colour than before.",
    ],
  },
  noise: {
    money: [
      "Noisy streets rent for less. My pencil is sure of it.",
      "Quiet is worth money. Silence, sadly, cannot be taxed.",
    ],
    building: [
      "Keep the loud works away from the pillows, I say.",
      "A few trees or a wider gap would soften the racket.",
    ],
    people: [
      "People are tired and short with each other. It is too loud.",
      "Nobody can sleep. Even the owls are complaining.",
    ],
    citizen: [
      "WHAT? Sorry, it is very loud where I live.",
      "The hammering starts at dawn. I now wake up in rhythm.",
      "My baby finally slept, then a truck had something to say.",
      "I can hear three engines and one man's opinions.",
      "I would pay good money for one quiet afternoon.",
    ],
  },
  jam: {
    money: [
      "Every cart stuck in traffic is money standing still.",
      "Time in traffic is time not earning. I have done the sum.",
    ],
    building: [
      "The road is full. A second way round would help.",
      "Jams! Wider roads, more roads, or a bus. Pick your favourite.",
      "Vehicles stuck: {n}. I can see the queue from my ladder.",
    ],
    people: [
      "People are late for dinner, and dinner is getting cold.",
      "Tempers are short on the busy road. Horns are not a language.",
    ],
    citizen: [
      "I have been at this corner so long I now pay rent here.",
      "I know every brick of that wall. I have watched it for an hour.",
      "A snail passed us. It did not even wave.",
      "I left early to arrive late. A great success.",
      "We are not moving. The radio has started its songs again.",
    ],
  },
  broke: {
    money: [
      "The treasury is empty. I have looked under the cushions.",
      "We are out of money. Stop buying things, please, especially large ones.",
      "No coins left. Raise income or cut costs, ideally both, today.",
    ],
    building: [
      "I hear we cannot afford nails. I shall hold the planks together with hope.",
      "Building must wait. There is nothing to pay for it.",
    ],
    people: [
      "No money. People fear their services will stop.",
      "The city is broke. Let us be honest with everyone and fix it together.",
    ],
    citizen: [
      "Is it true the mayor now counts buttons?",
      "The town hall asked to borrow my sugar.",
      "I hear the city is broke. Welcome to the club.",
      "The bank sent the mayor a letter with a very red stamp.",
    ],
  },
  rich: {
    money: [
      "Money in the bank: {n}. I am trying to stay calm.",
      "The vault is full. Please do not celebrate by spending all of it.",
      "We are rich. I have alphabetised the coins.",
    ],
    building: [
      "So much money! I have a few ideas. Forty, to be exact.",
      "The budget can bear a new project. I brought plans.",
    ],
    people: [
      "There is money to spare. Parks, schools, clinics, hint, hint.",
      "A full purse. Let people feel some of it.",
    ],
    citizen: [
      "I hear the city is rich. My pavement would like a word.",
      "Rich city, eh? A fountain would be nice. With a fish.",
      "The mayor bought the good biscuits. Times are fine.",
      "Can the city afford a second bench? I ask because the first one is taken.",
    ],
  },
  taxHigh: {
    money: [
      "Taxes are high. I love the income, but I can hear the grumbling.",
      "Squeeze too hard and the taxpayers move away with their taxes.",
    ],
    building: [
      "Few people want to build where the tax bill is that tall.",
      "High rates, quiet building sites. I do not like quiet sites.",
    ],
    people: [
      "People feel the pinch. A lower rate would cheer them.",
      "The talk at every table is tax, and it is not kind talk.",
    ],
    citizen: [
      "After tax, I can afford the smell of bread.",
      "I opened my tax bill and sat down. I am still sitting.",
      "Does the mayor need quite so much of my money?",
      "I would complain louder, but breath is probably taxed.",
      "My piggy bank has asked to move to another city.",
    ],
  },
  taxLow: {
    money: [
      "Taxes are very low. Kind, but my columns are thin.",
      "At this rate we will be popular and poor.",
      "Low tax is like free soup: lovely until the pot is empty.",
    ],
    building: [
      "Cheap rates bring builders. Just leave something to build roads with.",
      "Low tax, busy hammers. Mind the upkeep, though.",
    ],
    people: [
      "People are pleased with their bills. A rare sight.",
      "Happy taxpayers! Let us hope the services can keep up.",
    ],
    citizen: [
      "Low taxes! I bought a second hat.",
      "I checked the bill twice. It is really that small.",
      "Whatever the mayor is doing with tax, please go on doing it.",
      "I have money left at the end of the month. I feel strange.",
    ],
  },
  built: {
    money: [
      "It is finished. The bill arrives shortly.",
      "Very handsome. I hope it earns its keep.",
      "Another thing with upkeep. I will add a line.",
    ],
    building: [
      "Done! Level, square and only slightly over budget.",
      "There she stands. I never tire of this part.",
      "The paint is wet. Look, but please do not lean.",
    ],
    people: [
      "That will make somebody's day easier. Well done.",
      "A new building! People are already walking past to look.",
    ],
    citizen: [
      "Oh, that is new. It was not there when I went for bread.",
      "I watched every brick. I have some notes.",
      "Very nice. Now do one near my house.",
      "The ribbon is cut. I kept a piece.",
    ],
  },
  season: {
    money: [
      "A new season. The heating and watering bills change their clothes.",
      "The calendar turns. So does my page.",
    ],
    building: [
      "Fresh weather. I will change my boots and carry on.",
      "Every season is building season, if you own a good coat.",
      "The light is different today. Good for measuring.",
    ],
    people: [
      "The season is changing. People are chatting about it, of course.",
      "A new season! Time for different soup.",
    ],
    citizen: [
      "I put away one coat and took out another.",
      "The trees have a new idea about colour.",
      "Same street, new weather. I like it.",
      "My garden has noticed the season. I am a little behind.",
      "Everyone says it was warmer last year. They say it every year.",
    ],
  },
  storm: {
    money: [
      "A storm. I am holding the papers down with both hands.",
      "Repairs after wind cost money. I am saving some now.",
    ],
    building: [
      "Storm coming through. I have tied down the loose timber.",
      "Strong wind! Roofs are being tested, and I built most of them.",
      "Lightning and hail. Check the power lines when it passes.",
    ],
    people: [
      "Everyone is indoors and safe, watching the sky perform.",
      "A storm is here. Neighbours are sharing blankets and biscuits.",
    ],
    citizen: [
      "My umbrella has gone to live in another district.",
      "We are safe inside. The washing was less lucky.",
      "That thunder was rude.",
      "A garden chair just flew past. It was not mine. Mine went earlier.",
      "The rain is going sideways. So are my plans.",
    ],
  },
  flood: {
    money: [
      "Water in the streets. The repair bill will not be small.",
      "Flooded buildings cost us dearly. Higher ground is cheaper.",
    ],
    building: [
      "The river is visiting. Next time, we build further up.",
      "Water where it should not be. Pumps, banks and patience.",
      "Flooded places: {n}. Everyone is dry upstairs; the floors are not.",
    ],
    people: [
      "The water is up. Everybody is safe, just very damp downstairs.",
      "Flood! People are moving their rugs upstairs and helping each other.",
    ],
    citizen: [
      "There is a duck in my kitchen. He was not invited.",
      "We are fine, upstairs, playing cards until it drains.",
      "My shoes sailed away. I wished them well.",
      "The street is a canal now. I have no boat.",
      "We are all safe. The carpet may never forgive you.",
    ],
  },
  cold: {
    money: [
      "Cold homes lose tenants. Heating is cheaper than empty rooms.",
      "A heating plant is a bill. A frozen town is a bigger one.",
    ],
    building: [
      "It is cold indoors. We need more heat, and soon.",
      "I can build a heating plant. I can also lend one scarf.",
    ],
    people: [
      "People are sitting in their coats. Please send warmth.",
      "Cold households: {n}. The soup is working very hard.",
    ],
    citizen: [
      "My tea goes cold before it reaches the table.",
      "I wear three jumpers. I own two.",
      "The cat now sleeps on me for both our sakes.",
      "Warm radiators, please. Any radiators.",
    ],
  },
  sewage: {
    money: [
      "Drains are dull to pay for and dreadful to go without.",
      "A sewage works earns no applause. Buy one anyway.",
    ],
    building: [
      "The drains have nowhere to go. We need a sewage works.",
      "Pipes need an ending. I can build one.",
    ],
    people: [
      "People would rather not describe the smell. Please act.",
      "The mood by the drains is very low.",
    ],
    citizen: [
      "Something is bubbling where it should not.",
      "I have opened every window and regret it.",
      "My bath empties into a mystery. Sometimes back again.",
      "Please, mayor. The drains. You know.",
    ],
  },
  fireOut: {
    money: ["The fire is out. I can put my pencil down.", "Out at last. Now to see what it costs."],
    building: ["Fire's out. I will look at the beams.", "The crews did well. Sweeping next."],
    people: [
      "The fire is out. Somebody make those firefighters tea.",
      "All calm again. Neighbours are drifting home.",
    ],
    citizen: [
      "It is out. I can stop holding my goldfish.",
      "Smells like a very large barbecue, but it is over.",
      "Well, that was enough excitement for a year.",
      "The firefighters were marvellous. I waved.",
    ],
  },
  burnt: {
    money: [
      "A building lost is rent lost, and worse for those inside it.",
      "Burnt down. Fire cover would have been the cheaper line.",
    ],
    building: [
      "It burnt to the ground. A fire station nearby helps next time.",
      "Nothing left to patch. Clear it and start again.",
    ],
    people: [
      "Homes are gone, though people are safe. Let us look after them.",
      "Left without a home: {n}. That is a heavy day.",
    ],
    citizen: [
      "Our home is ash. We are all right, mostly.",
      "I saved the photo album and one shoe.",
      "If the fire brigade had been closer, who knows.",
      "We are sleeping at my sister's. Again.",
    ],
  },
  schoolFull: {
    money: [
      "A full school needs a second school. I felt that in my purse.",
      "Pupils with no desk: {n}. An expensive thing to ignore.",
    ],
    building: [
      "The school is bursting. Another one would fit nicely nearby.",
      "Full to the rafters. Build, or raise the school budget.",
    ],
    people: [
      "Children are sharing chairs. Sharing is nice, up to a point.",
      "Too many children for one school. They need room.",
    ],
    citizen: [
      "My daughter learns on the windowsill.",
      "There are so many in class that the teacher uses a horn.",
      "My son has a quarter of a desk. The good quarter.",
      "Another school, please. Or a much wider one.",
    ],
  },
  highFull: {
    money: [
      "The high school is full. Schooling pays, so I would pay.",
      "No seats left upstairs. A budget line wants attention.",
    ],
    building: [
      "The high school needs more room. I have the drawings.",
      "Pupils in the corridors. Another high school would help.",
    ],
    people: [
      "Older pupils are being turned away. They deserve better.",
      "Without a seat: {n}. Teenagers standing about is never quiet.",
    ],
    citizen: [
      "I take my lessons standing up.",
      "Our class meets on the stairs.",
      "My boy wanted to study. The door was full.",
      "One more high school and I will stop writing letters.",
    ],
  },
  noFire: {
    money: [
      "No fire cover is a gamble, and I do not gamble.",
      "A fire house is small change next to a burnt street.",
    ],
    building: [
      "No fire brigade in reach. Let us put a fire house nearby.",
      "Lovely timber everywhere and nobody with a hose.",
    ],
    people: [
      "People worry at night. A fire station would let them sleep.",
      "Without fire cover: {n}. Let us not wait for smoke.",
    ],
    citizen: [
      "I keep a bucket by the door. It is a small bucket.",
      "Where is our fire brigade, exactly?",
      "My neighbour juggles candles. Please send cover.",
      "A fire house nearby would be a great comfort.",
    ],
  },
  ministry: {
    money: [
      "The ministry has paid our debts. It will be watching me count.",
      "A rescue, with strings attached. Let us be careful for a while.",
    ],
    building: [
      "The ministry is here. Small plans for a while, I suspect.",
      "Saved by the capital. I will keep my drawings modest.",
    ],
    people: [
      "We were helped out. People would rather it did not happen again.",
      "The city was rescued, though nobody feels like cheering.",
    ],
    citizen: [
      "A man from the ministry asked about my gate.",
      "So the grown-ups have arrived.",
      "I hear the capital is doing the mayor's sums.",
      "We have been rescued. Do we send flowers?",
    ],
  },
  heat: {
    money: [
      "A heat wave. Water and power will not be cheap to stretch.",
      "Hot days. I am counting coins in the shade.",
    ],
    building: [
      "Heat wave. Watch the power and the water.",
      "Too hot to lay brick. I will do it anyway, slowly.",
    ],
    people: [
      "It is very hot. Everyone should drink something and sit down.",
      "A heat wave is here. Look in on your neighbours.",
    ],
    citizen: [
      "My butter has given up.",
      "I am sleeping in the bathtub.",
      "Even the shade is warm.",
      "The pavement is frying. I have no egg.",
    ],
  },
  floodOver: {
    money: ["The water is gone. The repairs are not.", "Dry again. I can unpack the ledgers."],
    building: [
      "The water has gone down. Time to look at the floors.",
      "Dry ground. Next time, let us build higher.",
    ],
    people: [
      "The flood is over. People are hanging out rugs.",
      "Back to normal, slowly and with mops.",
    ],
    citizen: [
      "My kitchen is mine again. The duck has left.",
      "Everything smells of river.",
      "I found my shoe three gardens away.",
      "Dry at last. I may never complain about rain. I will.",
    ],
  },
  hands: {
    money: [
      "Jobs standing empty: {n}. That is tax not being paid.",
      "Work with nobody to do it earns nothing.",
    ],
    building: [
      "Firms cannot find staff. More homes, or more schooling.",
      "Empty benches in the workshops. Bring people to them.",
    ],
    people: [
      "There are jobs going begging. Let us make room for who would take them.",
      "Employers are looking about hopefully. Who can we invite?",
    ],
    citizen: [
      "My boss does three jobs and complains in all of them.",
      "The bakery sign says help wanted. It has faded.",
      "We are short of hands at work. Mine are full.",
      "Know anyone who wants a job? Anyone at all?",
    ],
  },
  level: {
    money: ["A finer building pays a finer tax.", "Values are rising. I approve quietly."],
    building: [
      "Somebody has built up in the world. Look at that.",
      "The first of its kind. The street is growing up.",
    ],
    people: [
      "People are doing well enough to build better. Lovely.",
      "A proud day for that address.",
    ],
    citizen: [
      "Have you seen the new building? Very grand.",
      "My neighbours have gone up in the world. Literally.",
      "I now feel underdressed on my own street.",
      "It has a proper doorway. We are all impressed.",
    ],
  },
  needWork: {
    money: [
      "Firms are asking for space. They bring taxes with them.",
      "There is money waiting to set up shop. Well, to set up works.",
    ],
    building: [
      "Businesses want room. Zone industry or offices.",
      "Give me land for work and I will fill it.",
    ],
    people: [
      "Employers would like to come. Shall we let them?",
      "There could be more work here, if there were somewhere to put it.",
    ],
    citizen: [
      "My cousin wants to open a workshop. Where?",
      "I have a business plan and no address.",
      "Some firm asked me the way to the empty plots.",
      "More places to work would suit us fine.",
    ],
  },
  trade: {
    money: ["Goods that cannot leave earn nothing.", "Our exports are stuck. So is my patience."],
    building: [
      "The goods cannot get out. Mind the way to the highway, or add a harbour or railway.",
      "Crates are piling up. They need a road out.",
    ],
    people: [
      "Workshops are worried: their goods are going nowhere.",
      "People's work depends on getting goods out of town.",
    ],
    citizen: [
      "We made a thousand chairs. They are all still here.",
      "The warehouse is full to the door.",
      "I stack boxes, then stack them again.",
      "Somebody find us a way out of town. For the parcels.",
    ],
  },
  loanPaid: {
    money: [
      "A loan is paid off. I shall draw a neat line through it.",
      "One debt fewer. I may hum.",
    ],
    building: [
      "Paid off! That leaves room for bricks.",
      "The bank is happy. So my plans are back on the table.",
    ],
    people: [
      "A debt is settled. Everyone can breathe a little.",
      "Good news from the bank, for once.",
    ],
    citizen: [
      "The mayor paid something off. I am rather proud.",
      "Does this mean a party?",
      "One less letter from the bank.",
      "I paid off my bicycle too. Just saying.",
    ],
  },
};
