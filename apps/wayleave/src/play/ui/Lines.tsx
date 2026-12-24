/** Lines of buses and trams: what runs, how full, and a new one drawn stop by stop on the map. */
import { useSignals } from "@cascivo/react";
import { Service } from "@vektor/wayleave-wasm";
import { short } from "../format";
import type { LineCard } from "../lines";
import { type Actions, lineList } from "./store";

function Stepper(props: {
  name: string;
  value: string;
  down: () => void;
  up: () => void;
  least: boolean;
  most: boolean;
}) {
  return (
    <div className="item" role="group" aria-label={props.name}>
      <span>
        {props.name}: {props.value}
      </span>
      <span>
        <button
          type="button"
          className="boxed"
          aria-label={`Fewer: ${props.name}`}
          disabled={props.least}
          onClick={props.down}
        >
          −
        </button>{" "}
        <button
          type="button"
          className="boxed"
          aria-label={`More: ${props.name}`}
          disabled={props.most}
          onClick={props.up}
        >
          +
        </button>
      </span>
    </div>
  );
}

function One({ line, act }: { line: LineCard; act: Actions }) {
  const set = (vehicles: number, fare: number): void => act.line(line, vehicles, fare);
  return (
    <li>
      <h3>{line.title}</h3>
      {line.broken ? (
        <p className="note">Its way is gone: the roads have changed.</p>
      ) : (
        <p className="minor">
          {line.stops.length} stops, {short(line.riders)} riders a day, one every{" "}
          {Math.max(1, Math.round(line.headway / 60))} min.
          {line.full > 1 && " People are left standing."}
        </p>
      )}
      <Stepper
        name="Vehicles"
        value={String(line.vehicles)}
        least={line.vehicles <= 1}
        most={line.vehicles >= 40}
        down={() => set(line.vehicles - 1, line.fare)}
        up={() => set(line.vehicles + 1, line.fare)}
      />
      {line.addCost > 0 && <p className="minor">One more vehicle: {short(line.addCost)}.</p>}
      <Stepper
        name="Fare"
        value={line.fare.toFixed(1)}
        least={line.fare <= 0}
        most={line.fare >= 10}
        down={() => set(line.vehicles, line.fare - 0.5)}
        up={() => set(line.vehicles, line.fare + 0.5)}
      />
      <div className="row">
        <button
          type="button"
          className="boxed"
          onClick={() => act.go(line.stops[0]!.x, line.stops[0]!.z)}
        >
          Show
        </button>
        <button type="button" className="boxed" onClick={() => set(0, line.fare)}>
          Remove
        </button>
      </div>
    </li>
  );
}

export function Lines({ act }: { act: Actions }) {
  useSignals();
  const lines = lineList.value;
  return (
    <>
      <div className="row">
        {(
          [
            [Service.bus, "New bus line"],
            [Service.tram, "New tram line"],
          ] as const
        ).map(([kind, name]) => (
          <button
            key={kind}
            type="button"
            className="boxed"
            onClick={() => {
              act.pick({ do: "line", kind });
              act.panel("none");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="minor">
        Point at stops along streets, one after the other; point at the last again to finish. Trams
        need wide streets.
      </p>
      {lines.length === 0 && <p>No line runs yet.</p>}
      <ul className="rows">
        {lines.map((line) => (
          <One key={line.id} line={line} act={act} />
        ))}
      </ul>
    </>
  );
}
