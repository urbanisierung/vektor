/** 3:07.42 */
export function clock(seconds: number, digits = 2): string {
  const unit = 10 ** digits;
  const all = Math.max(0, Math.floor(seconds * unit + 1e-6));
  const rest = all % (60 * unit);
  const s = Math.floor(rest / unit);
  const part = digits ? `.${String(rest % unit).padStart(digits, "0")}` : "";
  return `${Math.floor(all / (60 * unit))}:${String(s).padStart(2, "0")}${part}`;
}
/** +0.8 or -1.2 */
export const gap = (seconds: number): string =>
  `${seconds < 0 ? "-" : "+"}${Math.abs(seconds).toFixed(1)}`;
