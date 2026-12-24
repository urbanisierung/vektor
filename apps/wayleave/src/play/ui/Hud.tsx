import { useSignals } from "@cascivo/react";
import { GROUPS, kindOf } from "../catalog";
import { dateOf, short, signed } from "../format";
import { DATA_VIEWS } from "../views";
import { Menu } from "./Menu";
import { Panels } from "./Panels";
import { type Actions, card, lines, numbers, panel, says, screen, tool, view } from "./store";

const WISHES = ["Houses", "Flats", "Shops", "Offices", "Industry"];
const SPEEDS = ["Pause", "1×", "3×", "8×"];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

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
          {view.value < 0 ? "Views" : `View: ${DATA_VIEWS[view.value]![0]}`}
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

function Tools({ act }: { act: Actions }) {
  useSignals();
  const held = JSON.stringify(tool.value);
  return (
    <nav className="panel tools" aria-label="Tools">
      {GROUPS.map((group) => (
        <div key={group.name} role="group" aria-label={group.name}>
          {group.offers.map((offer) => (
            <button
              key={offer.name}
              type="button"
              aria-pressed={JSON.stringify(offer.tool) === held}
              title={offer.price ? `${offer.price} coins, ${offer.upkeep} a month` : offer.name}
              onClick={() => act.pick(offer.tool)}
            >
              <Icon d={offer.icon} />
              <span>{offer.name}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

function Card({ act }: { act: Actions }) {
  useSignals();
  const c = card.value;
  if (!c) return null;
  return (
    <aside className="panel card" aria-label="Building">
      <b>{kindOf(c.zone, c.item)}</b>
      <span>Level {c.level}</span>
      {c.people > 0 && <span>{c.people} people live here</span>}
      {c.workers > 0 && <span>{c.workers} people work here</span>}
      <button type="button" onClick={() => act.close()}>
        Close
      </button>
    </aside>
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
  return says.value ? <p className="panel says">{says.value}</p> : null;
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
          <Says />
          <Tools act={act} />
        </>
      )}
      <Menu act={act} />
    </>
  );
}
