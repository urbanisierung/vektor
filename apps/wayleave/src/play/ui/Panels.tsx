/** The city's budget and curves, and the data views. Neither stops the game. */
import { useSignals } from "@cascivo/react";
import { VIEWS } from "../views";
import { CityPanel } from "./City";
import { Legend } from "./Tools";
import { Goals } from "./Tale";
import { type Actions, asked, panel, view } from "./store";

export function Head({ title, act }: { title: string; act: Actions }) {
  return (
    <div className="head">
      <h2>{title}</h2>
      <button type="button" onClick={() => act.panel("none")}>
        Close
      </button>
    </div>
  );
}

function ViewsPanel({ act }: { act: Actions }) {
  useSignals();
  const on = asked.value;
  const shown = view.value;
  return (
    <aside className="panel sheet side" aria-label="Data views">
      <Head title="Data views" act={act} />
      {shown >= 0 && (
        <p>
          <b>{VIEWS[shown]!.name}</b>: {VIEWS[shown]!.about}
          <br />
          <Legend which={shown} />
        </p>
      )}
      <div className="views" role="group" aria-label="View">
        <button type="button" aria-pressed={on < 0} onClick={() => act.view(-1)}>
          Off
        </button>
        {VIEWS.map(({ name }, i) => (
          <button key={name} type="button" aria-pressed={on === i} onClick={() => act.view(i)}>
            {name}
          </button>
        ))}
      </div>
    </aside>
  );
}

export function Panels({ act }: { act: Actions }) {
  useSignals();
  if (panel.value === "city") return <CityPanel act={act} />;
  if (panel.value === "views") return <ViewsPanel act={act} />;
  if (panel.value === "goals") return <Goals act={act} />;
  return null;
}
