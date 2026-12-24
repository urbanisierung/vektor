/** One building: who is there, how they feel and why. */
import { useSignals } from "@cascivo/react";
import { ITEMS, Lacks } from "@vektor/wayleave-wasm";
import { kindOf } from "../catalog";
import { short } from "../format";
import { moodWord, REASONS, type Way } from "../reasons";
import { type Actions, card } from "./store";

const STATES = [
  [Lacks.burning, "On fire"],
  [Lacks.ruin, "Burnt out"],
  [Lacks.flooded, "Flooded"],
  [Lacks.power, "No power"],
  [Lacks.water, "No water"],
] as const;

export function Card({ act }: { act: Actions }) {
  useSignals();
  const c = card.value;
  if (!c) return null;
  const go = (to: Way): void => {
    if ("view" in to) act.view(to.view);
    else if ("tool" in to) act.pick(to.tool);
    else act.city(to.city);
  };
  const thing = c.item > 0 && c.item <= ITEMS.length;
  return (
    <aside className="panel card" aria-label="Building">
      <div className="head">
        <h2>{kindOf(c.zone, c.item)}</h2>
        <button type="button" onClick={() => act.close()}>
          Close
        </button>
      </div>
      {!thing && <span>Level {c.level}</span>}
      {STATES.filter(([bit]) => c.state & bit).map(([bit, name]) => (
        <b key={bit} className="note">
          {name}
        </b>
      ))}
      {c.room > 0 && (
        <span>
          {c.people} of {c.room} people live here
        </span>
      )}
      {c.jobs > 0 && (
        <span>
          {c.workers} of {c.jobs} jobs taken
        </span>
      )}
      {thing && c.gives > 0 && (
        <span>
          {short(c.used)} of {short(c.gives)} places used
        </span>
      )}
      {thing && <span>Costs {short(c.upkeep)} a month</span>}
      {!thing && (c.people > 0 || c.workers > 0) && (
        <span>
          {moodWord(c.mood)}: mood {c.mood} of 100
        </span>
      )}
      <ul className="rows">
        {c.why.map(({ reason, points }) => {
          const told = REASONS[reason];
          if (!told) return null;
          const good = points > 0;
          return (
            <li key={reason}>
              <p>
                <b aria-hidden="true">{good ? "+ " : "− "}</b>
                {good ? told.good : told.bad}
              </p>
              <button type="button" className="boxed" onClick={() => go(told.to)}>
                {told.button}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
