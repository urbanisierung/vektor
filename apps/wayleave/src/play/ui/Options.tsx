/** How the tool in the hand works: which road and how it is drawn, how zones are painted, how land is shaped. */
import { useSignals } from "@cascivo/react";
import { RoadKind, Shape } from "@vektor/wayleave-wasm";
import { pictureOf } from "../../civic/pictures";
import type { RoadWay, Tool, ZoneWay } from "../hands";
import { same, shelfOf } from "../catalog";
import { short } from "../format";
import { isLocked, LOCKED } from "../scenario/read";
import { type Actions, prices, tale, tool, ways } from "./store";

const KINDS: readonly [string, number][] = [
  ["Lane", RoadKind.lane],
  ["Street", RoadKind.street],
  ["Trees", RoadKind.trees],
  ["One way", RoadKind.oneWay],
  ["Avenue", RoadKind.avenue],
  ["Boulevard", RoadKind.boulevard],
  ["Highway", RoadKind.highway],
  ["Footpath", RoadKind.path],
];
const ROAD_WAYS: readonly [string, RoadWay][] = [
  ["Straight", "straight"],
  ["Curve", "curve"],
  ["Freehand", "free"],
  ["Grid", "grid"],
];
const LEVELS: readonly [string, number][] = [
  ["Tunnel", -1],
  ["Ground", 0],
  ["Bridge", 1],
];
const ZONE_WAYS: readonly [string, ZoneWay][] = [
  ["Brush", "brush"],
  ["Along a road", "road"],
  ["Rectangle", "box"],
];
const SHAPES: readonly [string, number][] = [
  ["Raise", Shape.raise],
  ["Lower", Shape.lower],
  ["Level", Shape.level],
  ["Slope", Shape.slope],
];

function Row<T>({
  label,
  of,
  now,
  pick,
  locked = () => false,
}: {
  label: string;
  of: readonly [string, T][];
  now: T | null;
  pick: (value: T) => void;
  locked?: (value: T) => boolean;
}) {
  return (
    <div role="group" aria-label={label}>
      {of.map(([name, value]) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === now}
          aria-disabled={locked(value)}
          title={locked(value) ? `${name}: ${LOCKED}` : name}
          onClick={() => pick(value)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** On a phone the options take the place of the tools: this leads back. */
const Back = ({ act }: { act: Actions }) => (
  <div className="back">
    <button type="button" onClick={() => act.pick({ do: "look" })}>
      Done
    </button>
    <button type="button" onClick={() => act.undo()}>
      Undo
    </button>
  </div>
);

export function Options({ act }: { act: Actions }) {
  useSignals();
  const held = tool.value;
  const { roadWay, zoneWay, brush, level } = ways.value;
  const locks = tale.value?.locks;
  const size = (
    <label className="size">
      <span>Size</span>
      <input
        type="range"
        min={8}
        max={160}
        step={4}
        value={brush}
        aria-valuetext={`${brush} metres`}
        onChange={(e) => act.ways({ brush: Number(e.currentTarget.value) })}
      />
    </label>
  );
  if (held.do === "road" || held.do === "upgrade") {
    const of = (kind: number): Tool => ({ do: held.do, kind }) as Tool;
    return (
      <section className="panel options" aria-label="Road">
        <Back act={act} />
        <Row
          label="Kind of road"
          of={KINDS}
          now={held.kind}
          pick={(kind) => act.pick(of(kind))}
          locked={(kind) => locks !== undefined && isLocked(locks, of(kind))}
        />
        {held.do === "road" && (
          <div>
            <Row
              label="How it is drawn"
              of={ROAD_WAYS}
              now={roadWay}
              pick={(next) => act.ways({ roadWay: next })}
            />
            <Row
              label="Over or under"
              of={LEVELS}
              now={level}
              pick={(next) => act.ways({ level: next })}
            />
          </div>
        )}
      </section>
    );
  }
  if (held.do === "zone")
    return (
      <section className="panel options" aria-label="Zone">
        <Back act={act} />
        <Row
          label="How it is painted"
          of={ZONE_WAYS}
          now={zoneWay}
          pick={(next) => act.ways({ zoneWay: next })}
        />
        {zoneWay === "brush" && size}
      </section>
    );
  if (held.do === "shape")
    return (
      <section className="panel options" aria-label="Land">
        <Back act={act} />
        <Row
          label="What the land does"
          of={SHAPES}
          now={held.how}
          pick={(how) => act.pick({ do: "shape", how })}
        />
        {size}
      </section>
    );
  const shelf = shelfOf(held);
  if (shelf)
    return (
      <section className="panel options" aria-label={shelf.name}>
        <Back act={act} />
        <div role="group" aria-label={shelf.name}>
          {shelf.things.map(({ name, tool: own }) => {
            const locked = locks !== undefined && isLocked(locks, own);
            const price = own.do === "place" ? prices.value[own.item] : undefined;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={same(own, held)}
                aria-disabled={locked}
                title={
                  locked
                    ? `${name}: ${LOCKED}`
                    : price
                      ? `${name}: ${price.cost.toLocaleString("en")} coins, ${price.upkeep.toLocaleString("en")} a month`
                      : name
                }
                onClick={() => act.pick(own)}
              >
                {own.do === "place" && <i style={pictureOf(own.item)} />}
                {name}
                {price && <small>{short(price.cost)}</small>}
              </button>
            );
          })}
        </div>
      </section>
    );
  return null;
}
