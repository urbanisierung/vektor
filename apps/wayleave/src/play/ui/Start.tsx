/** How a game begins: one of the ten scenarios, or a free city on any map. */
import { useSignals } from "@cascivo/react";
import { MAPS } from "@vektor/wayleave-wasm";
import { useState } from "react";
import { TALES } from "../../story";
import { MEDALS } from "../scenario/medals";
import { type Actions, medals } from "./store";

export function Scenarios({ act }: { act: Actions }) {
  useSignals();
  return (
    <>
      <p className="minor">The autosave will follow the new city; your slots stay.</p>
      <ol className="choices tales">
        {Object.entries(TALES).map(([n, tale], i) => {
          const best = medals.value[Number(n)];
          return (
            <li key={n}>
              <button
                type="button"
                autoFocus={i === 0}
                onClick={() => act.begin({ scenario: Number(n), name: tale.title })}
              >
                <b>
                  {n}. {tale.title}
                </b>
                <span className="minor">{tale.place}</span>
                <span>{tale.about}</span>
                <span className="medal">{best ? `${MEDALS[best]} medal` : "No medal yet"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function FreePlay({ act }: { act: Actions }) {
  const [map, setMap] = useState(1);
  const [rich, setRich] = useState(false);
  return (
    <>
      <p>The autosave will follow the new city; your slots stay.</p>
      <label className="check">
        <input type="checkbox" checked={rich} onChange={(e) => setRich(e.target.checked)} />
        <span>No money worries: everything is free</span>
      </label>
      <button
        type="button"
        className="go"
        autoFocus
        onClick={() => act.begin({ scenario: 0, map, rich, name: "My city" })}
      >
        Found it on {MAPS[map - 1]!.name}
      </button>
      <fieldset className="maps">
        <legend>Map</legend>
        {MAPS.map((m, i) => (
          <label key={m.name} className="check">
            <input type="radio" name="map" checked={map === i + 1} onChange={() => setMap(i + 1)} />
            <span>
              <b>{m.name}</b> {m.land}
            </span>
          </label>
        ))}
      </fieldset>
    </>
  );
}
