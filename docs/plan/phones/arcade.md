# arcade: Deck 9, Parkour Tag, Drone Heist

1. **Drone Heist** has no touch controls: give each role (thief, drone, whatever the game offers) a pad of its own from `createPad`, with buttons that show only when they can do something.
   Aiming needs a gentle curve and some help, as phone shooters have.
2. **Deck 9 and Parkour Tag** have controls that were never played seriously: drive a lap and run a round with `fingers`, look at every picture, fix what a thumb hides or cannot reach. Move Parkour Tag to the shared
   pad if that makes less code. Wall runs and jumps must work with one thumb on the stick and one on jump.
3. **Menus, HUD, results, settings** at all sizes of the plan; settings for the size and place (left or right hand) of the controls, once in the kit for all games.
4. **Vibration** where the browser has it (Android), never needed.
5. **Memory** of what the games bring themselves, with the engine session's table.
6. A test per game: an emulated phone plays a match with fingers only, from the menu to the results and into the next one (`play.mjs phone`).
