/** The city's budget and curves, and the data views. Neither stops the game. */
import { useSignals } from "@cascivo/react";
import { short, signed } from "../format";
import { paletteOf } from "../apply";
import { DATA_VIEWS, legend, VIEWS } from "../views";
import { Chart } from "./Chart";
import { taxesLocked } from "../scenario/read";
import { Goals } from "./Tale";
import { type Actions, history, numbers, panel, tale, taxes, settings, view } from "./store";

const ZONES = ["Houses", "Flats", "Shops", "Offices", "Industry"];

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

function CityPanel({ act }: { act: Actions }) {
  useSignals();
  const n = numbers.value;
  const past = history.value;
  const fixed = tale.value !== null && taxesLocked(tale.value.locks);
  if (!n) return null;
  return (
    <aside className="panel sheet side" aria-label="City">
      <Head title="City" act={act} />
      <dl className="budget">
        <dt>Last month's income</dt>
        <dd>{short(n.income)}</dd>
        <dt>Last month's expenses</dt>
        <dd>{short(n.expenses)}</dd>
        <dt>Balance</dt>
        <dd>{signed(n.income - n.expenses)}</dd>
      </dl>
      <h3>Taxes</h3>
      {fixed && <p>Taxes cannot be changed in this scenario, or not yet.</p>}
      {ZONES.map((name, i) => (
        <label key={name} className="slider">
          <span>{name}</span>
          <input
            type="range"
            disabled={fixed}
            min={0}
            max={30}
            step={1}
            value={taxes.value[i] ?? 0}
            aria-valuetext={`${taxes.value[i]} percent`}
            onChange={(e) => act.tax(i + 1, Number(e.target.value))}
          />
          <output>{taxes.value[i]}%</output>
        </label>
      ))}
      <Chart title="Money" values={past.money} />
      <Chart title="People" values={past.people} />
      <p className="minor">A point a month, since you opened this city.</p>
    </aside>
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
        {DATA_VIEWS.map(([name], i) => (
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
