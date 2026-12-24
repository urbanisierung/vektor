/** The city's money, services, policies and past. It does not stop the game. */
import { useSignals } from "@cascivo/react";
import { useState } from "react";
import { short, signed } from "../format";
import { loansLocked, policiesLocked, taxesLocked } from "../scenario/read";
import { Chart } from "./Chart";
import { Lines } from "./Lines";
import { Head } from "./Panels";
import { type Actions, council, disasters, numbers, past, tab, tale, taxes } from "./store";

const ZONES = ["Houses", "Flats", "Shops", "Offices", "Industry"];
const TABS = [
  ["money", "Money"],
  ["services", "Services"],
  ["policies", "Policies"],
  ["lines", "Lines"],
  ["past", "History"],
] as const;
const FIXED = "Cannot be changed in this scenario, or not yet.";

function Money({ act }: { act: Actions }) {
  useSignals();
  const n = numbers.value!;
  const c = council.value!;
  const locks = tale.value?.locks;
  const fixed = locks !== undefined && taxesLocked(locks);
  const noLoans = locks !== undefined && loansLocked(locks);
  return (
    <>
      <dl className="budget">
        <dt>Last month's income</dt>
        <dd>{short(n.income)}</dd>
        <dt>Last month's expenses</dt>
        <dd>{short(n.expenses)}</dd>
        <dt>Balance</dt>
        <dd>{signed(n.income - n.expenses)}</dd>
      </dl>
      {c.ministry > 0 && (
        <p className="note">The ministry watches the books for {c.ministry} more months.</p>
      )}
      <h3>Taxes</h3>
      {fixed && <p>{FIXED}</p>}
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
      <h3>Loans</h3>
      {noLoans && <p>{FIXED}</p>}
      {c.offers.map((o, i) => (
        <button
          key={o.coins}
          type="button"
          className="wide"
          disabled={noLoans}
          onClick={() => act.borrow(i)}
        >
          Borrow {short(o.coins)}: {Math.round(o.months / 12)} years at{" "}
          {Math.round(o.interest * 100)}% a year
        </button>
      ))}
      {c.loans.map((loan, i) => (
        // The place in the list is what the sim knows a loan by.
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className="item">
          <span>
            {short(loan.left)} owed, {short(loan.rate)} a month
          </span>
          <button type="button" className="boxed" onClick={() => act.repay(i)}>
            Repay
          </button>
        </div>
      ))}
      <h3>Disasters</h3>
      <p className="minor">
        Fires, storms, heat waves and floods.
        {disasters.value === null && " A new city has them."}
      </p>
      <div className="row" role="group" aria-label="Disasters">
        {[true, false].map((on) => (
          <button
            key={String(on)}
            type="button"
            className="boxed"
            aria-pressed={disasters.value === on}
            onClick={() => act.disasters(on)}
          >
            {on ? "On" : "Off"}
          </button>
        ))}
      </div>
    </>
  );
}

function Budget({ row, act }: { row: { of: number; percent: number }; act: Actions }) {
  // While the slider is held, it shows where it is; the sim hears of it when let go.
  const [held, setHeld] = useState<number | null>(null);
  const value = held ?? row.percent;
  const done = (): void => {
    if (held === null) return;
    setHeld(null);
    act.budget(row.of, held);
  };
  return (
    <span className="slider">
      <input
        type="range"
        min={50}
        max={150}
        step={10}
        value={value}
        aria-label="Budget"
        aria-valuetext={`${value} percent`}
        onChange={(e) => setHeld(Number(e.target.value))}
        onPointerUp={done}
        onKeyUp={done}
        onBlur={done}
      />
      <output>{value}%</output>
    </span>
  );
}

function Services({ act }: { act: Actions }) {
  useSignals();
  return (
    <ul className="rows">
      {council.value!.services.map((row) => (
        <li key={row.of}>
          <h3>{row.name}</h3>
          <p className="minor">
            {row.use && `${row.use}. `}Costs {short(row.cost)} a month.
          </p>
          <Budget row={row} act={act} />
        </li>
      ))}
    </ul>
  );
}

function Policies({ act }: { act: Actions }) {
  useSignals();
  const locks = tale.value?.locks;
  const fixed = locks !== undefined && policiesLocked(locks);
  return (
    <>
      {fixed && <p>{FIXED}</p>}
      <ul className="rows">
        {council.value!.policies.map((p) => (
          <li key={p.number}>
            <label className="check">
              <input
                type="checkbox"
                checked={p.on}
                disabled={fixed}
                onChange={(e) => act.policy(p.number, e.target.checked)}
              />
              <span>
                <b>{p.title}</b>
              </span>
            </label>
            <p>{p.gain}</p>
            <p className="minor">
              {p.price}.{p.likes.length > 0 && ` Liked by ${p.likes.join(", ")}.`}
              {p.minds.length > 0 && ` Minded by ${p.minds.join(", ")}.`}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

function History() {
  useSignals();
  const series = past.value;
  if (!series[0]?.values.length) return <p>A point is noted at the end of every month.</p>;
  return (
    <>
      {series.map((s) => (
        <Chart key={s.title} title={s.title} values={s.values} />
      ))}
    </>
  );
}

export function CityPanel({ act }: { act: Actions }) {
  useSignals();
  const at = tab.value;
  if (!numbers.value || !council.value) return null;
  return (
    <aside className="panel sheet side" aria-label="City">
      <Head title="City" act={act} />
      <div className="tabs" role="group" aria-label="Pages">
        {TABS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={at === key}
            onClick={() => (tab.value = key)}
          >
            {name}
          </button>
        ))}
      </div>
      {at === "money" && <Money act={act} />}
      {at === "services" && <Services act={act} />}
      {at === "policies" && <Policies act={act} />}
      {at === "lines" && <Lines act={act} />}
      {at === "past" && <History />}
    </aside>
  );
}
