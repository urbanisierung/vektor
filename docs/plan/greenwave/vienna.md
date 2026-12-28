# Green Wave: Vienna

What is where, how to change it, what to look out for. The plan of these five cities: [cities-2.md](cities-2.md).

| Piece                              | Where                                                                                                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Houses: which front, roof, shops   | `packages/newyork/src/fronts/vienna.ts`: `PALACES` stand under floodlights, `MARKET` is the strip of stalls, `REMOVED` what the map has too much                     |
| The fronts themselves              | `apps/greenwave/src/cities/vienna/fronts.wgsl`: 80 stucco, 82 plain, 84 Otto Wagner's two houses, 86 palace, 88 market stall; an odd one under a pitched roof        |
| Landmarks, south                   | `models/south.ts`: Secession, Opera, Outer Castle Gate, Neue Burg and the riders of Heldenplatz, both museums with Maria Theresia between them, St Charles's         |
| Landmarks, north                   | `models/north.ts`: Parliament, town hall, Burgtheater, university, Votive Church, stock exchange, cathedral; `models/wheel.ts`: the great wheel at the finish        |
| Lamps on ropes, signals, trams     | `street.ts`: `createRopes`, `SIGNALS`, `TRAMS` with rails and wires beside the walls of the Ring (metre 4,080 to 6,120), `createPillars` for the advertising columns |
| Light on the big fronts            | `floodlights.ts`: lamps from below, first in the list wins when there are too many; `models/relit.ts`: near models glow little, far ones as before                   |
| The square at the finish           | `models/praterstern.ts`: station, column, fun fair; `finish.ts`: lamps, a standing tram; `avenue` in `street.ts`: trees                                              |
| Taxi, van, bus                     | `traffic.ts`                                                                                                                                                         |
| Limes and chestnuts                | `trees.json`, written by `node tool/plant.ts vienna`; `offTracks` leaves out those on the tracks                                                                     |
| What the map leaves out for models | `landmarks` in `packages/cities/places/vienna.json`, then `CITY=vienna python mark.py <id>` and `CITY=vienna node tall.ts` in `packages/newyork/tool`                |

## How to see it

```bash
cd apps/greenwave && npx vp build
node ../../packages/shell/shot.mjs out.png "city=vienna&hud=0&settle=2&tier=medium&reach=1200&shot=at:4100,at:4900:3:-50" 960x540
npx vp test run src/cities/vienna   # budgets, no model, tree or tram in the course
```

The first view takes about 100 seconds, each further one 25 to 40. `at:<metre>:<height>:<degrees to the right>`. Good ones: 3300 market, 3700 Secession,
4100 Ring with the Opera behind, 4500:3:-60 museums, 4900:3:-50 Parliament, 5190:3:60 Burgtheater, 9030:3:-60 station, column and
great wheel.

## Traps

- The course lay in steps of 5 m beside the open railway cut of the Wienzeile, because the height data knows the cut. `ground` and `flat` in
  `vienna.json` give it the height of the street. After a change there run the races again.
- The ramp before the Parliament is a raised road for the map: a concrete wall before the portico. `bare` in `index.ts` needs every corner of a road
  to leave it out, not only the raised ones.
- A roof with a shape but no height gets one from the house's width, up to 15 m, and a blank gable to the street. `dress` gives it a height.
- The engine adds a parapet to flat roofs by the last four bits of the kind: 1.4 m for 89. A stall of 3.8 m became one of 5.2 m with a row of windows.
- A stuff with `atNight` glows with its emissive times its base colour, so `warmWindow` with its near black base is grey by night. The landmarks here use
  `roomWarm` (`apps/hudson/src/landmarks/kit/stuffs.ts`).
- Memory on phones counts over a whole race, not in a still: the houses' words grew twice on the way, 179 MB at most. Houses more than 150 m from the
  course (`COURSE` and `SEEN` in `fronts/vienna.ts`) now have flat roofs. After a change of the course write `COURSE` anew.
- Pieces of raised roads stood in the lanes at 25 places, mostly at the quay: `node src/cities/vienna/make-bare.ts` finds them and writes `bare.json`.
- The painter gives small streets (kind 6) a strip of grass at the kerb. Where the course is wider than the street it lies in the lanes: `QUAY` in
  `fronts/vienna.ts` makes three of them bigger streets, `ISLANDS` paves the traffic islands there.
- WGSL has reserved words that read like names: `crate`.
- The course keeps away from Schwedenplatz (attack of 2020) and crosses the canal on the Augartenbrücke.

## State

Built 2026-12-27: all of the table above. The computer drives the course (9,080 m, 68 signals) in 210 to 258 s, depending on the level. A whole race and
one against its ghost link work in the page. Graphics memory on the emulated phone during a whole race:
148 MB, at most 155 MB (limit 160).
Never measured: a real graphics card, a real phone, how it feels in the hands. Open: the ground
of the Praterstern itself is that of the map, plain paving and lawn.
