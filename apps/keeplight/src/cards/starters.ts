/** Three small sets, so that there is a sea on the first evening. */
import { type CardSet, paste } from "./set";

const WORDS = `der Leuchtturm	lighthouse
die Insel	island
das Boot	boat
der Hafen	harbour
die Welle	wave
der Sturm	storm
das Gewitter	thunderstorm
der Nebel	fog
der Schatten	shadow
das Geheimnis	secret
die Erinnerung	memory
der Schlüssel	key
die Brücke	bridge
der Nachbar	neighbour
das Werkzeug	tool
die Landschaft	landscape
die Reise	journey
das Abenteuer	adventure
mutig	brave
neugierig	curious
müde	tired
leise	quiet
langweilig	boring
zuverlässig	reliable
entdecken	to discover
verschwinden	to disappear
erklären	to explain
übersetzen	to translate
schweigen	to be silent
versprechen	to promise`;

const CAPITALS = `Austria	Vienna
Belgium	Brussels
Croatia	Zagreb
Czechia	Prague
Denmark	Copenhagen
Finland	Helsinki
France	Paris
Germany	Berlin
Greece	Athens
Hungary	Budapest
Iceland	Reykjavik
Ireland	Dublin
Italy	Rome
Latvia	Riga
Netherlands	Amsterdam
Norway	Oslo
Poland	Warsaw
Portugal	Lisbon
Romania	Bucharest
Slovakia	Bratislava
Spain	Madrid
Sweden	Stockholm
Switzerland	Bern
Ukraine	Kyiv`;

const cards = (id: string, text: string): CardSet["cards"] =>
  paste(text).cards.map((c, i) => ({ ...c, id: `${id}${i}` }));

export const starters = (): CardSet[] => [
  { id: "start-words", name: "English words", ask: "both", cards: cards("w", WORDS) },
  { id: "start-times", name: "Times tables", ask: "front", cards: cards("t", "{3-9} × {3-9}") },
  { id: "start-capitals", name: "Capitals of Europe", ask: "front", cards: cards("c", CAPITALS) },
];
