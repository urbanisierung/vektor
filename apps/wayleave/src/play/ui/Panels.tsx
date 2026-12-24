/** The city's budget and curves, and the data views. Neither stops the game. */
import { useSignals } from "@cascivo/react";
import { short, signed } from "../format";
import { DATA_VIEWS } from "../views";
import { Chart } from "./Chart";
import { type Actions, history, numbers, panel, taxes, view } from "./store";

const ZONES = ["Houses", "Flats", "Shops", "Offices", "Industry"];

function Head({ title, act }: { title: string; act: Actions }) {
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
      {ZONES.map((name, i) => (
        <label key={name} className="slider">
          <span>{name}</span>
          <input
            type="range"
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
        <p className="legend">
          <b>{DATA_VIEWS[on]![0]}</b>: {DATA_VIEWS[on]![1][0]} <i aria-hidden="true">→</i>{" "}
          {DATA_VIEWS[on]![1][1]}
        </p>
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
  return null;
}
