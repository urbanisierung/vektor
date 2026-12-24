/** The best medal of each scenario, 1 bronze to 3 gold. Stored values are untrusted; nothing here throws. */
const KEY = "wayleave.medals";

export const MEDALS = ["", "Bronze", "Silver", "Gold"] as const;

/** `ended` of the sim: 2 to 4 are bronze to gold. */
export const medalOf = (ended: number): number => (ended >= 2 && ended <= 4 ? ended - 1 : 0);

function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadMedals(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): Record<number, number> {
  const out: Record<number, number> = {};
  try {
    const read = Object(JSON.parse(storage?.getItem(KEY) ?? "null")) as Record<string, unknown>;
    for (const [n, m] of Object.entries(read))
      if (m === 1 || m === 2 || m === 3) out[Number(n)] = m;
  } catch {
    // Rubbish in the store: no medals.
  }
  return out;
}

export function recordMedal(
  scenario: number,
  medal: number,
  storage: Pick<Storage, "getItem" | "setItem"> | null = safeStorage(),
): Record<number, number> {
  const all = loadMedals(storage);
  if (medal <= (all[scenario] ?? 0)) return all;
  all[scenario] = medal;
  try {
    storage?.setItem(KEY, JSON.stringify(all));
  } catch {
    // Private mode or a full quota.
  }
  return all;
}
