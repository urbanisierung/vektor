/** The city's budget and curves, and the data views. Neither stops the game. */
import { useSignals } from "@cascivo/react";
import { paletteOf } from "../apply";
import { legend, VIEWS } from "../views";
import { CityPanel } from "./City";
import { Goals } from "./Tale";
import { type Actions, panel, settings, view } from "./store";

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
  const on = view.value;
  return (
    <aside className="panel sheet side" aria-label="Data views">
      <Head title="Data views" act={act} />
      {on >= 0 && (
        <div className="legend">
          <b>{VIEWS[on]!.name}</b>
          <ol>
            {legend(on, paletteOf(settings.value)).map(({ color, label }) => (
              <li key={color}>
                <i style={{ background: color }} />
                {label}
              </li>
            ))}
          </ol>
          <p>{VIEWS[on]!.about}</p>
        </div>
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
