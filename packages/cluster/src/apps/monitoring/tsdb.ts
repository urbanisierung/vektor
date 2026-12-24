/** The samples of the last hour, one every 15 seconds. */

export type Labels = Record<string, string>;

export interface Series {
  labels: Labels;
  times: number[];
  /** Null: the series has gone ("stale"). */
  values: (number | null)[];
  /** The scrape that saw it last. */
  seen: number;
  /** Who writes it. */
  from: string;
}

/** One hour of scrapes. */
const KEPT = 240;
/** As `--query.lookback-delta`. */
const LOOKBACK = 300;

export const keyOf = (labels: Labels): string => {
  let key = "";
  for (const name in labels) key += `${name}\u0001${labels[name]}\u0002`;
  return key;
};

export class Tsdb {
  private readonly names = new Map<string, Map<string, Series>>();
  private scrape = 0;
  samples = 0;

  /** Starts a scrape: what is not written until `end` is stale. */
  begin(): void {
    this.scrape++;
  }

  /** `target`: labels of whoever was asked, the same for all that it says. */
  add(name: string, labels: Labels, time: number, value: number, from = "", target?: Labels): void {
    let all = this.names.get(name);
    if (!all) this.names.set(name, (all = new Map()));
    // Objects are made only for a new series: this runs thousands of times a scrape.
    const key = target ? keyOf(labels) + keyOf(target) : keyOf(labels);
    let series = all.get(key);
    if (!series) {
      const full = { __name__: name, ...labels, ...target };
      all.set(key, (series = { labels: full, times: [], values: [], seen: 0, from }));
    }
    series.seen = this.scrape;
    this.push(series, time, value);
  }

  private push(series: Series, time: number, value: number | null): void {
    series.times.push(time);
    series.values.push(value);
    this.samples++;
    if (series.times.length > KEPT) {
      series.times.shift();
      series.values.shift();
      this.samples--;
    }
  }

  end(time: number): void {
    for (const [name, all] of this.names) {
      for (const [key, series] of all) {
        // What a recording rule wrote is not of this scrape.
        if (series.seen === this.scrape || series.from === "rules") continue;
        if (series.values.at(-1) !== null) this.push(series, time, null);
        else if (time - series.times.at(-1)! > KEPT * 15) all.delete(key);
      }
      if (all.size === 0) this.names.delete(name);
    }
  }

  /** All series, or those of one name. */
  *series(name: string): Iterable<Series> {
    if (name) yield* this.names.get(name)?.values() ?? [];
    else for (const all of this.names.values()) yield* all.values();
  }

  metrics(): string[] {
    return [...this.names.keys()].toSorted();
  }
}

/** The index of the last sample at or before `time`, -1 without one. */
export function lastAt({ times }: Series, time: number): number {
  let i = times.length - 1;
  while (i >= 0 && times[i]! > time) i--;
  return i;
}

/** What an instant query sees of the series at `time`. */
export function valueAt(series: Series, time: number): number | undefined {
  const i = lastAt(series, time);
  if (i < 0 || time - series.times[i]! > LOOKBACK) return undefined;
  return series.values[i] ?? undefined;
}
