/** The tools: groups in a bar, what a group offers above it, and how the tool in the hand works above that. */
import { useSignals } from "@cascivo/react";
import { GROUPS, groupOf } from "../catalog";
import type { RoadWay, Tool, ZoneWay } from "../hands";
import { isLocked, LOCKED } from "../scenario/read";
import { legend, VIEWS } from "../views";
import { paletteOf } from "../apply";
import {
  type Actions,
  brush,
  prices,
  roadWay,
  settings,
  tale,
  tool,
  tray,
  view,
  zoneWay,
} from "./store";

const ROAD_WAYS: readonly (readonly [RoadWay, string])[] = [
  ["straight", "Straight"],
  ["curve", "Curve"],
  ["free", "Freehand"],
  ["grid", "Grid"],
];
const ZONE_WAYS: readonly (readonly [ZoneWay, string])[] = [
  ["brush", "Brush"],
  ["road", "Along a road"],
  ["box", "Rectangle"],
];

export const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function Legend({ which }: { which: number }) {
  useSignals();
  const steps = legend(which, paletteOf(settings.value.palette));
  return (
    <span className="legend">
      {steps[0]!.label}
      <span aria-hidden="true" className="swatches">
        {steps.map((s) => (
          <i key={s.color} style={{ background: s.color }} />
        ))}
      </span>
      {steps.at(-1)!.label}
    </span>
  );
}

function Ways<T extends string>({
  name,
  all,
  on,
  pick,
}: {
  name: string;
  all: readonly (readonly [T, string])[];
  on: T;
  pick: (way: T) => void;
}) {
  return (
    <div role="group" aria-label={name}>
      {all.map(([key, label]) => (
        <button key={key} type="button" aria-pressed={on === key} onClick={() => pick(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Options({ act }: { act: Actions }) {
  useSignals();
  const t: Tool = tool.value;
  const sized = t.do === "shape" || (t.do === "zone" && zoneWay.value === "brush");
  if (t.do !== "road" && t.do !== "zone" && t.do !== "shape" && t.do !== "line") return null;
  return (
    <div className="panel options">
      {t.do === "road" && (
        <Ways name="Road shape" all={ROAD_WAYS} on={roadWay.value} pick={(w) => act.roadWay(w)} />
      )}
      {t.do === "zone" && (
        <Ways name="Zone way" all={ZONE_WAYS} on={zoneWay.value} pick={(w) => act.zoneWay(w)} />
      )}
      {sized && (
        <label className="slider">
          <span>Brush {Math.round(brush.value)} m</span>
          <input
            type="range"
            min={8}
            max={160}
            step={8}
            value={brush.value}
            onChange={(e) => act.brush(Number(e.target.value))}
          />
        </label>
      )}
      {t.do === "line" && <p>Point at stops in turn; the last one again finishes.</p>}
    </div>
  );
}

export function Tools({ act }: { act: Actions }) {
  useSignals();
  const held = JSON.stringify(tool.value);
  const inHand = groupOf(tool.value);
  const locks = tale.value?.locks;
  const open = GROUPS.find((g) => g.name === tray.value);
  return (
    <div className="dock">
      {view.value >= 0 && (
        <p className="panel key">
          <b>{VIEWS[view.value]!.name}</b> <Legend which={view.value} />
        </p>
      )}
      <Options act={act} />
      {open && (
        <div className="panel tray" role="group" aria-label={open.name}>
          {open.offers.map((offer) => {
            const locked = locks !== undefined && isLocked(locks, offer.tool);
            const price = offer.tool.do === "place" ? prices.value[offer.tool.item] : undefined;
            return (
              <button
                key={offer.name}
                type="button"
                aria-pressed={JSON.stringify(offer.tool) === held}
                // Not `disabled`: it stays in reach, and says why when pressed.
                aria-disabled={locked}
                title={locked ? `${offer.name}: ${LOCKED}` : offer.name}
                onClick={() => act.pick(offer.tool)}
              >
                <span>{offer.name}</span>
                {locked ? (
                  <span className="lock">locked</span>
                ) : (
                  price && (
                    <span className="minor">
                      {price.cost.toLocaleString("en")}, {price.upkeep.toLocaleString("en")}/month
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      )}
      <nav className="panel tools" aria-label="Tools">
        {GROUPS.map((group) => {
          const only = group.offers.length === 1 ? group.offers[0]! : null;
          return (
            <button
              key={group.name}
              type="button"
              aria-pressed={inHand === group.name}
              aria-expanded={only ? undefined : tray.value === group.name}
              onClick={() => {
                if (only) act.pick(only.tool);
                tray.value = only || tray.value === group.name ? "" : group.name;
              }}
            >
              <Icon d={group.icon} />
              <span>{group.name}</span>
            </button>
          );
        })}
        <button type="button" onClick={() => act.undo()}>
          <Icon d="M9 7L4 12l5 5M4 12h10a6 6 0 016 6" />
          <span>Undo</span>
        </button>
      </nav>
    </div>
  );
}
