# What the story needs from the places

For `places-west`, `places-east`, `wardens`, `valley`. The story knows only flags. **You** set the flags in capitals from the sim when the thing is done, in any
order, also when nobody has asked for it yet. **The story** sets readings, talks and journal from them. Names and numbers:
`crates/longshadow/src/flags.rs`. How each step is solved is yours, as long as both ways named here work; better ideas are welcome.

Positions of people, letters and signs: one table, `apps/longshadow/src/story/where.ts`. They are guesses from the empty map: move them there
when your place is built. A test checks nothing about them.

## Opening (west, Haverley)

| Step | What must be there                                                                                                                        | Flag         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1    | Bram on the bench outside the mill; Tam starts ten steps from him. He gives her the lamp                                                  | `TOOLS`+0    |
| 2    | The wheel stands in the mill's own shade. A lamp within reach wakes it. The way there is ten seconds and needs no fight                   | `MILL_WHEEL` |
| 3    | Bram gives her parasol and striker. Edge of the terrace: view of Needle, shadow, hanging slope, and a drop of 15 m that asks to be glided | `TOOLS`+1, 2 |

`hero`: lamp, parasol and strike do nothing until their flag is set. For stills and tests set all three.

## Bells (all)

When the striker hits the bell, set `BELLS`+hour **and** `HOURS`+hour in the same tick. `BELL_WARDENS`+hour when its warden is broken. Oda speaks by herself.

## The five readings

| Reading     | Step and place                                                                                    | Two ways                                                                                                   | Flag                            |
| ----------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **tarn**    | sluice at the tarn above the Stair, its wheel held in shade                                       | an hour that lights it, or the lamp set down beside it while the wardens are busy                          | `TARN_SLUICE`                   |
|             | channel below it, blocked by a rock hanging in mid-fall                                           | let light make it fall through, or go behind the held water and push it over from there                    | `TARN_CHANNEL`                  |
|             | a weir with one lever: water to the lake (Jory floats) or to the Burn (orchards). Either is right | the choice stays open until the hour strikes; exactly one of the two flags is set                          | `TARN_TO_LAKE` / `TARN_TO_BURN` |
| **wall**    | the mill at Haverley: its north wall is the old wall. Hoist and cable to Sallow. Needs `MASONS`   | the wheel drives the hoist while light is on it, or crank it by hand, all breath, three times              | `WALL_STONES`                   |
|             | log slide in Corrie Wood. Needs `TIMBER`                                                          | whichever hour frees the slide, or a lamp                                                                  | `WALL_TIMBER`                   |
|             | gap in the wall above the school. Needs one of the two                                            | with stones: hold the capstone in mid-fall with the parasol. With timber: wedge the props                  | `WALL_GAP`                      |
| **road**    | heap of mine spoil across the road out of Sallow                                                  | lead a roller through it, or let a held rock above fall on                                                 | `ROAD_CLEAR`                    |
|             | bridge below Sallow with eleven planks missing. Needs `PLANKS`                                    | `use` at the bridge. The planks come from talks: Dov's den, or Corvin                                      | `BRIDGE`                        |
| **lamps**   | six old lamp posts along the road through Sallow. `use` hangs a lamp                              | as many as people gave: `count(LAMPS, 10) > count(LAMP_POSTS, 6)`. Lampbearers walk here and put lamps out | `LAMP_POSTS`+0..5               |
| **warning** | lens of the lighthouse, in the wreck                                                              | on foot over the flats at an hour that holds the tide, or swim                                             | `LENS`                          |
|             | lamp room, blind on the land side. Needs `LENS`, or two heliographs lit                           | put the lens in, or turn the beam of a heliograph onto the old mirror                                      | `LIGHTHOUSE`                    |

`tarn` needs sluice, channel and one of the two weir flags. `warning` also needs four people who know what the signal means: that happens in talks.

## Heliographs (valley picks four hilltops, places build them)

`HELIOGRAPHS`+0..3. On the foot of each stands a small brass plate with one keepers' sign: a figure with, in this order, one arm raised (**hold**), both arms
raised (**let go**), a hand on the hat (**I see you**), a hand at the ear (**say it again**). The text is a note of the story in `where.ts` (`plate0`..`plate3`). They matter: the last
talk turns on them. Please make the figures readable without the text.

## Sallow (east, people)

- **`hero`, `Light::lit`:** inside the strip of the Quarter the sun never counts as light, at any hour; a lamp does. Otherwise the slope falls at noon.
- When `READINGS`+3 (lamps) is set, Greta, Ilse, Agnes and Tobias are awake without Tam's lamp and wait. Nobody goes before everybody goes.
- `people`: at midnight whoever is awake has a candle in the hand. Who gave Tam a lamp has none on the belt any more.
- **Ines** on the road below the bridge, right arm straight up, face towards the Needle. She must be the first person seen from the road, against the sky.
- The other twenty where `where.ts` puts them; what each is doing is in `story/sallow.ts` (`doing`). In the school: a teacher's desk with a letter on it.
- They wake in lamplight, say a line, and are held again when it goes. `people`: they do not walk while awake, they turn to the lamp.
- Frost and motes stay on everybody until the light is on them.

## The Needle (east)

| Step | What must be there                                                                      | Flag             |
| ---- | --------------------------------------------------------------------------------------- | ---------------- |
| 1    | the door opens when any bell has rung: `count(BELLS, 6) > 0`                            |                  |
| 2    | three landings, each with something of hers: a made bed, a table laid for two, a cradle | `LANDINGS`+0..2  |
| 3    | the Escapement (`wardens`)                                                              | `BELL_WARDENS`+0 |
| 4    | Oda at the works, both hands on the balance. The talk sets                              | `HOUR_STRUCK`    |

**Last sequence.** From `HOUR_STRUCK` on the story plays one beat after another and tells you which: `story.beat` (type `Beat` in `story/ending.ts`), with
`fate[reading]`: `"safe"`, `"ines"` (she fetched them) or `"lost"`. You show it, in this order: `strike`, `sun` (it moves on, for good), `slope` (lets go), then the
five in the order road, tarn, lamps, wall, warning, then `ines`, `dusk`. Each beat stays as long as its words. After the last the story sets `EVENING`.
The camera never shows anybody being hit. We see dust, and then who walks out of it.

## The 24 lost minutes

`MINUTES`+i. `valley` has the spots, the place builds it. One new thought each, one to three minutes, no text needed to solve it. The name appears when it is found.

| i   | Place          | Name                                  | Idea                                                                                      |
| --- | -------------- | ------------------------------------- | ----------------------------------------------------------------------------------------- |
| 0   | Haverley       | The minute the kettle boiled          | a held kettle over a cold hearth; the lamp wakes the fire, steam lifts a trapdoor         |
| 1   | Haverley       | The minute the cat was let out        | door that swings only in light; follow the cat over three roofs by turning its sunny spot |
| 2   | Haverley       | The minute somebody hummed            | three sheets on a line; the hour that lines their shadows up opens the wash-house         |
| 3   | The Needle     | The minute between two ticks          | a pendulum outside the works: hold it at the top with the parasol's shade and step across |
| 4   | The Needle     | The minute the shadow was measured    | stand where the tip of the shadow falls at nine; the ring stones give the line            |
| 5   | The Needle     | The minute for looking up             | climb a held fall of rubble that only exists as steps in shade                            |
| 6   | The Glasswater | The minute the fish jumped            | a held splash as a stepping stone; the lamp drops you, so go without it                   |
| 7   | The Glasswater | The minute of oars                    | a stranded boat on rollers: wake the stream under it, ride it to the reeds                |
| 8   | The Glasswater | The minute nobody owed                | a belfry bell under water, rung by a stone that falls when the sun reaches it             |
| 9   | Corrie Wood    | The minute the tree decided           | a beech in mid-fall: let it come down as a bridge, from the correct side                  |
| 10  | Corrie Wood    | The minute the owl waited             | held leaves as a stair through the crowns; the lamp makes them leaves again               |
| 11  | Corrie Wood    | The minute the smoke stood up         | glide up a smoke column that stands still in shade and rises in light                     |
| 12  | The Stair      | The minute Sister Halla looked away   | an icicle organ: drip by drip in the light, stop it at the right height with shade        |
| 13  | The Stair      | The minute the echo came back         | strike the small bell; follow where bronze answers across three ledges                    |
| 14  | The Stair      | The minute of snow                    | a held avalanche the size of a room: a tunnel through it by lamp, without waking the roof |
| 15  | Sallow         | The minute of the skipping rope       | a rope held in the air is a tightrope; its shadow shows the gap                           |
| 16  | Sallow         | The minute the milk went over         | spilled milk hangs as a ramp to a loft; one side of it is still milk                      |
| 17  | Sallow         | The minute of the last bite           | a thrown apple in the air marks a line; look along it to the open window                  |
| 18  | The Burn       | The minute before the shade was built | turn three awnings so that one stone lies in shade at nine and at noon                    |
| 19  | The Burn       | The minute the well answered          | drop a held rock down the cistern by lamp from below, and be elsewhere                    |
| 20  | The Burn       | The minute of the last apple          | dead orchard: only one tree still throws a living shadow at dusk                          |
| 21  | Saltreach      | The minute the tide thought about it  | wade out while the water is held, back before the light moves                             |
| 22  | Saltreach      | The minute the table was laid         | wreck's cabin on its side: put four things back where their dust marks are                |
| 23  | Saltreach      | The minute the gull said nothing      | glide from cliff to mast using the warm wall, and only at the hour it is warm             |
