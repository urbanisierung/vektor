/** Kubernetes quantities: "250m", "128Mi", "1.5", "2e3". */
const UNITS: Record<string, number> = {
  n: 1e-9,
  u: 1e-6,
  m: 1e-3,
  "": 1,
  k: 1e3,
  M: 1e6,
  G: 1e9,
  T: 1e12,
  P: 1e15,
  Ki: 2 ** 10,
  Mi: 2 ** 20,
  Gi: 2 ** 30,
  Ti: 2 ** 40,
  Pi: 2 ** 50,
};
const FORM = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([a-zA-Z]*)$/;

/** NaN for what is no quantity. */
export function quantity(value: unknown): number {
  if (value === undefined || value === null) return 0;
  const [, number, unit] = FORM.exec(String(value)) ?? [];
  return number === undefined ? Number.NaN : Number(number) * (UNITS[unit!] ?? Number.NaN);
}

/** In the way of `like`: "memory" in binary units, anything else plain or in thousandths. */
export function formatQuantity(value: number, like: string): string {
  if (/memory|storage/.test(like)) {
    for (const unit of ["Ti", "Gi", "Mi", "Ki"])
      if (value !== 0 && value % (UNITS[unit] ?? 1) === 0) return `${value / UNITS[unit]!}${unit}`;
    return String(Math.round(value));
  }
  return Number.isInteger(value) ? String(value) : `${Math.round(value * 1000)}m`;
}
