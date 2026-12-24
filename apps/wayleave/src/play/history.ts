/** The shape of one curve of the past. */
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
