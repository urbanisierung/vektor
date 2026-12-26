/** Seconds as minutes, seconds and thousandths. */
export const clock = (t: number): string => {
  if (!(t > 0)) return "-:--.---";
  const ms = Math.round(t * 1000);
  const [m, s, rest] = [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60, ms % 1000];
  return `${m}:${String(s).padStart(2, "0")}.${String(rest).padStart(3, "0")}`;
};
