/** Midnight before every cluster, where `Cluster.now` is 0. A Friday, naturally. */
export const START = Date.UTC(2026, 2, 13);

/** The second `now` as Kubernetes writes it. */
export const iso = (now: number): string =>
  new Date(START + Math.floor(now) * 1000).toISOString().replace(".000Z", "Z");

/** `Cluster.now` for a timestamp. */
export const seconds = (timestamp: string): number => (Date.parse(timestamp) - START) / 1000;

/** `duration.HumanDuration` of Kubernetes: the AGE column. */
export function human(total: number): string {
  const s = Math.floor(total);
  if (s < -1) return "<invalid>";
  if (s < 0) return "0s";
  if (s < 120) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 10) return s % 60 ? `${m}m${s % 60}s` : `${m}m`;
  if (m < 180) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 8) return m % 60 ? `${h}h${m % 60}m` : `${h}h`;
  if (h < 48) return `${h}h`;
  const d = Math.floor(h / 24);
  if (h < 192) return h % 24 ? `${d}d${h % 24}h` : `${d}d`;
  if (d < 730) return `${d}d`;
  const y = Math.floor(d / 365);
  if (d < 2920) return d % 365 ? `${y}y${d % 365}d` : `${y}y`;
  return `${y}y`;
}

/** Since a timestamp, "<unknown>" without one. */
export const age = (timestamp: string | undefined | null, now: number): string =>
  timestamp ? human(now - seconds(timestamp)) : "<unknown>";
