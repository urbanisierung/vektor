/** One curve: a crosshair under the pointer or the arrow keys, its value in words, and a table. */
import { useState } from "react";
import { short } from "../format";
import { shape } from "../history";

const [WIDE, HIGH] = [300, 80];

export function Chart({ title, values }: { title: string; values: readonly number[] }) {
  const [at, setAt] = useState<number | null>(null);
  if (values.length === 0) return null;
  const { points, zero, low, high } = shape(values, WIDE, HIGH);
  const last = values.length - 1;
  const shown = Math.min(at ?? last, last);
  const [x, y] = points[shown]!;
  const when = shown === last ? "now" : `${last - shown} months ago`;
  const pick = (i: number): void => setAt(Math.min(last, Math.max(0, i)));
  return (
    <figure className="chart">
      <figcaption>
        <b>{title}</b>
        <span aria-live="polite">
          {short(values[shown]!)} {when}
        </span>
      </figcaption>
      <svg
        className="plot"
        viewBox={`-4 -4 ${WIDE + 8} ${HIGH + 8}`}
        preserveAspectRatio="none"
        role="img"
        tabIndex={0}
        aria-label={`${title}, ${values.length} months, from ${short(low)} to ${short(high)}. Arrow keys read each month.`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          pick(Math.round(((e.clientX - box.left) / box.width) * last));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          e.stopPropagation();
          pick(shown + step);
        }}
      >
        <line className="zero" x1={0} x2={WIDE} y1={zero} y2={zero} />
        <polyline points={points.join(" ")} />
        <line className="cross" x1={x} x2={x} y1={0} y2={HIGH} />
        <line className="dot" x1={x} x2={x} y1={y} y2={y} />
      </svg>
      <details>
        <summary>As a table</summary>
        <table>
          <thead>
            <tr>
              <th>Months ago</th>
              <th>{title}</th>
            </tr>
          </thead>
          <tbody>
            {values.map((v, i) => (
              // The place in the series is what the row is.
              // eslint-disable-next-line react/no-array-index-key
              <tr key={i}>
                <td>{last - i}</td>
                <td>{short(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
