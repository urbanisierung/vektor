# story: talks, quests, endings

You are the writer and quest designer. `apps/longshadow/src/story/`. The frame is `story.md`; read it twice, keep its tone, and improve what is
weak in it (then change it there). Dialogue in simple, exact, funny English; no line that a hurried player would skip. Everything is data in the
form of `types.ts`, plus what shows and runs it.

## S1: runner

Condition check, choices, flags by `command`, what is remembered (all in flags), a check over all talks: every node reachable, every flag that is asked for is set
somewhere, no dead end, line lengths. Tests. The talk window: quiet, large type, keyboard, gamepad and touch, readable for everyone (`aria-live`).

## S2: the main line

Opening (three minutes until she can go anywhere: Bram, the lamp, the first shade), Oda's voice from the Needle at each bell, five bells, five readings
as chains of quests with two to four steps each and more than one way, the walk to the top, the talk with Oda, the ending from the five readings:
32 cases built from parts, each one true to what the player did. The evening after it.

## S3: the small things

Twelve people with three to six talks each that change with the hour, the bells and what you did; eight side stories; 24 lost minutes (name, one sentence, the
idea of the puzzle; `places` builds them); letters, signs, Sister Halla's weather reports; what the held people of Sallow were doing at twenty to five.
Journal: what I know, what I promised, never a list of markers.

Give `places-west`, `places-east` and `wardens` early what they need from you: `quests.md` beside this file, one line per step: where, what must be there, which flags.
