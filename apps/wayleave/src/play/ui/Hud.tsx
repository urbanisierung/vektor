import { useSignals } from "@cascivo/react";
import { GROUPS, kindOf, SHELVES, shelfOf } from "../catalog";

import type { Tool } from "../hands";
import { dateOf, short, signed } from "../format";
import { DATA_VIEWS } from "../views";
import { Menu } from "./Menu";
import { Options } from "./Options";
import { Panels } from "./Panels";
import { isLocked, LOCKED } from "../scenario/read";
import { Ending, Opening, Story } from "./Tale";
import {
  type Actions,
  card,
  lines,
  numbers,
  panel,
  says,
  screen,
  tale,
  tool,
  view,
  why,
} from "./store";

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
  const held = tool.value;
  const holds = (offered: Tool): boolean =>
    offered.do === held.do &&
    (offered.do === "road" ||
      offered.do === "upgrade" ||
      offered.do === "shape" ||
      JSON.stringify(offered) === JSON.stringify(held));
  const locks = tale.value?.locks;
  const free = (t: Tool): boolean => locks === undefined || !isLocked(locks, t);
  return (
    <nav className="panel tools" aria-label="Tools">
      {GROUPS.map((group) => (
        <div key={group.name} role="group" aria-label={group.name}>
          {group.offers.map((offer) => {
            // A shelf puts the first thing into the hand that may be had; the rest stand beside it.
            const shelf = SHELVES.find((s) => offer.items && s.name === offer.name);
            const first = shelf?.things.find((t) => free(t.tool)) ?? shelf?.things[0];
            const own = offer.tool ?? first!.tool;
            const locked = !free(own);
            return (
              <button
                key={offer.name}
                type="button"
                aria-pressed={shelf ? shelfOf(held) === shelf : holds(own)}
                // Not `disabled`: it stays in reach, and says why when pressed.
                aria-disabled={locked}
                title={locked ? `${offer.name}: ${LOCKED}` : offer.name}
                onClick={() => act.pick(own)}
              >
                <Icon d={offer.icon} />
                <span>{offer.name}</span>
                {locked && <span className="lock">locked</span>}
              </button>
            );
          })}
        </div>
      ))}
      <div role="group" aria-label="Undo">
        <button type="button" title="Take back the last build (Ctrl+Z)" onClick={() => act.undo()}>
          <Icon d="M8 5L3 10l5 5M3 10h11a6 6 0 010 11h-3" />
          <span>Undo</span>
        </button>
      </div>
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
  // Cost and reason stand beside the pointer: here only for those who listen.
  const text = why.value || says.value;
  return text ? (
    <p className={why.value ? "panel says" : "aloud"} role="status">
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
          <div className="bottom">
            <Options act={act} />
            <Tools act={act} />
          </div>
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
