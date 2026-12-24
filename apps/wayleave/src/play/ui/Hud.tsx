import { useSignals } from "@cascivo/react";
import { dateOf, short, signed } from "../format";
import { VIEWS } from "../views";
import { Card } from "./Card";
import { Menu } from "./Menu";
import { Panels } from "./Panels";
import { Ending, Opening, Story } from "./Tale";
import { Tools } from "./Tools";
import { type Actions, lines, numbers, panel, screen, tale, view, why } from "./store";

const WISHES = ["Houses", "Flats", "Shops", "Offices", "Industry"];
const SPEEDS = ["Pause", "1×", "3×", "8×"];

function Top({ act }: { act: Actions }) {
  useSignals();
  const n = numbers.value;
  if (!n) return null;
  return (
    <header className="panel top">
      <div>
        <b>Wayleave</b>
        <span>{dateOf(n.day)}</span>
      </div>
      <div className="speeds" role="group" aria-label="Speed">
        {SPEEDS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={n.speed === i}
            onClick={() => act.speed(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <div>
        <b>{short(n.money)}</b>
        <span>{signed(n.income - n.expenses)} a month</span>
      </div>
      <div>
        <b>{short(n.people)}</b>
        <span>people</span>
      </div>
      <div className="doors">
        {tale.value && (
          <button
            type="button"
            aria-expanded={panel.value === "goals"}
            onClick={() => act.panel(panel.value === "goals" ? "none" : "goals")}
          >
            Goals
          </button>
        )}
        <button
          type="button"
          aria-expanded={panel.value === "city"}
          onClick={() => act.panel(panel.value === "city" ? "none" : "city")}
        >
          City
        </button>
        <button
          type="button"
          aria-expanded={panel.value === "views"}
          onClick={() => act.panel(panel.value === "views" ? "none" : "views")}
        >
          {view.value < 0 ? "Views" : `View: ${VIEWS[view.value]!.name}`}
        </button>
        <button type="button" onClick={() => act.openMenu()}>
          Menu
        </button>
      </div>
      <ul className="wishes" aria-label="Wishes">
        {n.wish.map((w, i) => (
          <li
            key={WISHES[i]}
            title={`${WISHES[i]}: ${w > 0 ? "wanted" : "enough"}`}
            aria-label={`${WISHES[i]} ${Math.round(w * 100)} of 100`}
          >
            <i style={{ height: `${Math.max(0, w) * 100}%` }} />
            <small aria-hidden="true">{WISHES[i]![0]}</small>
          </li>
        ))}
      </ul>
    </header>
  );
}

function News({ act }: { act: Actions }) {
  useSignals();
  return (
    <ul className="news" aria-live="polite">
      {lines.value.map((line) => (
        <li key={line.key} className="panel">
          <button
            type="button"
            disabled={line.x === undefined}
            onClick={() => act.go(line.x!, line.z!)}
          >
            <b>{line.name}</b> {line.text}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Says() {
  useSignals();
  const text = why.value;
  return text ? (
    <p className="panel says" role="status">
      {text}
    </p>
  ) : null;
}

export function Hud({ act }: { act: Actions }) {
  useSignals();
  return (
    <>
      {screen.value !== "title" && (
        <>
          <Top act={act} />
          <News act={act} />
          <Card act={act} />
          <Panels act={act} />
          <Story act={act} />
          <Says />
          <Tools act={act} />
        </>
      )}
      <Menu act={act} />
      {screen.value === "play" && (
        <>
          <Opening act={act} />
          <Ending act={act} />
        </>
      )}
    </>
  );
}
