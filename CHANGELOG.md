# Changelog

## unreleased

- Touch controls for phones and tablets.
- Two more games: Parkour Tag and Drone Heist, each solo or online with computer players.
- The site starts with a choice of the games. Deck 9's own page moved to `/deck9/`.
- A fourth game, CrashLoopBackOff: first person on call in a building that is a Kubernetes cluster, ten incidents with 85 problems, the real kubectl.
- A fifth game: Longshadow, an open world adventure for one player, with six bells, 24 lost minutes and an ending that depends on whom you made ready.
- A sixth game: Hudson, a flight over the real New York.
- Happy Path, a puzzle game in BPMN diagrams, with five cases. Each diagram is a world of islands: you run through it as a hare, along its flows and
  through its gateways, and redraw the bridges that lead astray.
- After Hours, a museum to walk through: eight rooms with real paintings, gold screens and scanned sculptures (Smithsonian Open Access).
- After Hours has a lift to five other places for art: a reef, a station in orbit whose floor bends upwards, lanterns on a lake, a quarry with paintings
  as large as cliffs, and a desk for a visitor two centimetres tall.
- Rug Railway, a toy railway for young children: draw track with a finger, get into the train, bring six toys where they want to go.
- Private rooms in Deck 9, Parkour Tag and Drone Heist: send a link, wait together, keep the seat after a lost connection.
- Voice in private rooms of Parkour Tag: talk, mute yourself or others, and see who is talking.
- Keeplight, learning cards as a night flight: your own sets by pasting, rules that make sums, sets shared as links, no accounts and no server.
- Games start faster on a first visit: all shaders are compiled side by side (not in Safari). No more pauses when people or places appear.
- The engine loads glTF models with their images, bones and animation clips (`vektorama/models`).
- The first game checks once, in a second or two, whether the browser uses the graphics card and how fast it is; all games pick their first settings from that. `?check` in the address checks again.
- Sharper pictures: every computer gets the full resolution as soon as its graphics card has time for it, and a picture drawn smaller is enlarged without teeth on edges.
- "Graphics" in the menu of every game: whether the browser uses the graphics card, and which quality and resolution it draws.
- Kettle Run, a jump-and-run with Tilly, an otter who carries a kettle on her back: eight levels from the garden over the roofs to a night train, steam as second jump and burst, for keys, gamepad and thumbs.
- Plumb, a first test with five islands: a dormouse on a giant hanging mobile, where every step, pumpkin and sack of acorns tips the balance. The first game whose whole world is moved by the physics package.
- Second Hand, a defence in a time loop: thirty seconds on a giant clock come again and again, and all your earlier selves fight beside you. Ten weapons, twenty-two gears, twelve hours of difficulty, the same night for everybody each day, and links that bring a friend's self along.
- Tidewright, building against the sea: seeded islands of six-sided columns, water that flows wherever a dike has a gap, a tide that comes higher every night, eight chapters, a quiet mode and a tide of the day.
- Knell, duels to the toll of bells: a drowned city of five districts, ten kinds of foe, five great bells, three endings, and softer bells for whoever wants them.
- Fair Share, a puzzle about size: 34 rooms, six harder appeals and a room of the day in which a glove takes from one thing what it gives to another.
- Tub Thumpers, a sport for toy boats: water that carries ball and boats, five tubs, eight boats, leagues, cups, ten drills, and two players at one screen.
- Slowacre, a farm on a walking tortoise: seven roads through six countries, ten neighbours whose stories end, and nothing that withers while you are away.
- Hudson: short jobs in every place, a logbook with ranks, a flight of the day to share, air that rises over slopes and bumps in clouds, landings you can hear, a photo row, keys of your own, and nights that glow.
- Hudson: a fourth long flight from Karlsruhe, to the Riviera, in four stages past the Eiger and round the Matterhorn to Monte Carlo and Nice. All long flights stand on a map in the menu, with their length and time.
- Hudson teaches you to fly: a first flight in three minutes, an instructor who lets go as you get better, a landing trainer, and a licence for each aircraft. Lost? Press G anywhere and be talked down.
- Hudson flies down the Rhine: past the Loreley and its castles, around Cologne's cathedral, to the canals, windmills and beaches of Amsterdam.
- Hudson flies west: from Karlsruhe over Paris and the white cliffs of Étretat to Mont-Saint-Michel. Boats no longer sail through moles.
- Hudson: trees, cars and trains are back in every place outside New York, and snow lies softly on rock.
- Hudson: living water, a soft horizon, clouds without steps, lit windows at night, a new menu and a display readable on snow and at night.
- Hue and Cry, a city caper seen from above: a port in the shape of a hand, witnesses who tell only what they could see, 25 jobs, and an errand of the day.
- Thaw, a jump-and-run with weight: twelve halls of ice that melt minute by minute, duels, seven endings, halls against the clock and a new tower each day.
- Nightcap, a puzzle with a crowd: sleepwalkers, nine dreams that pass from one to the next, 45 nights that can be wound back, a night of the day and a workshop with links.
- Lost Property, a point-and-click comedy: seventeen scenes, a town full of people, hints in three steps, no dead ends, and a lost item of the day.
- Shortcut, a maze that changes as it is mown: forty nights in five gardens, five animals that each find you in their own way, and two players at one screen.
- The engine: after a cut the fog no longer shows a frame of the place before, and a scene without bounce light after one with it is no longer black.
- Smaller downloads: a game fetches only those parts of the engine that it uses, about 165 kB less (compressed) for the small games. Rust games are built with SIMD and are smaller, too.
- Damaged or hostile glTF files are refused with a clear message instead of exhausting memory or hanging the page.
- The site and the server send security headers, with a content policy that allows only the scripts of the page itself.
- Floodlight teaches its controls: seventeen short lessons with the keys on the screen, and all of them on one page in the pause.
