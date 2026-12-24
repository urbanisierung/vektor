/** The curves of the past. The sim keeps none yet, so the page notes money and people once a month. */
export const MONTHS_KEPT = 120;

export interface History {
  money: readonly number[];
  people: readonly number[];
}

export const record = (h: History, money: number, people: number): History => ({
  money: [...h.money, money].slice(-MONTHS_KEPT),
  people: [...h.people, people].slice(-MONTHS_KEPT),
});

/** Where the values lie on a `wide` by `high` board, y down. Zero is always on it. */
export function shape(values: readonly number[], wide: number, high: number) {
  const low = Math.min(0, ...values);
  const top = Math.max(0, ...values);
  const span = top - low || 1;
  const y = (v: number): number => high - ((v - low) / span) * high;
  const points = values.map((v, i): [number, number] => [
    values.length > 1 ? (i / (values.length - 1)) * wide : wide,
    y(v),
  ]);
  return { points, zero: y(0), low, high: top };
}
