# The graphics check: what a computer can do

Every game calls `checkAbility` (`packages/shell/src/ability.ts`) once at its start, before the engine is made. The answer
is kept in the browser (`localStorage`, `vektor.ability.1`), so one check serves all games of the site. Another browser or
another graphics card gets a check of its own.

## What it finds out

- Whether the browser draws with the graphics card. With the processor, or without any adapter, the player is told
  which setting to switch on, in the words of the own browser.
- How fast the card is: `speed.ts` sends work like the lighting of a surface, in bursts that start tiny and aim at 7 ms,
  with a pause after each. One to two seconds in all. 1 is the shared M1 of GitHub's `xcode-27` runner, on which all games
  were measured: 16 checks there, in Chrome and WebKit, gave 0.87 to 1.12.

What it cannot find out: how much graphics memory there is. Browsers do not tell, and trying it out is what freezes
computers. A game that loses its graphics starts simpler the next time (`comeback.ts`).

## From speed to settings

`settingsFor` estimates a frame: the game's `cost` (milliseconds at 1920 x 1080 on "high" on the reference, in its
`main.ts`), times the tier's share, divided by the speed. More than half of a frame does not depend on the number of
pixels. The best tier whose frame fits into 20 ms wins, and its resolution starts where 14 ms are met. While one plays,
`createResolution` corrects that by what it measures. A quality that the player chose in a menu always wins.

## Rules

- A stop ends the check at once; the game then starts with simple settings and checks again the next time.
- A check during which the browser died, or the card hung, is not repeated: the card counts as slow.
- Phones are not checked, they have a tier of their own. Neither are stills, speed tests, `?tier=` and test browsers.
- `?check` in a game's address measures again. The result is in the console.
- A new game sets its `cost`: the median frame of `?bench&tier=high&size=1920x1080` on the runner.
