const DEFAULT_PINNED = ["garcia", "taiyo", "dad", "temmy", "veetor"];
const LAST = ["alyx", "friend"];

const key = (o: string) => `safesend:order:${o.toLowerCase()}`;
export const loadOrder = (o: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key(o)) ?? "[]");
    return Array.isArray(v) ? v.map((x) => String(x).toLowerCase()) : [];
  } catch {
    return [];
  }
};
export const saveOrder = (o: string, order: string[]) => {
  try {
    localStorage.setItem(key(o), JSON.stringify(order));
  } catch {
    /* ignore */
  }
};

type P = { address: string; name: string; sends: number };
/** Pinned order first (saved on this phone, else the default), then most-paid; Alyx and Friend last by default. */
export function orderPeople<T extends P>(list: T[], saved: string[]): T[] {
  const rank = (p: T) => {
    const si = saved.indexOf(p.address.toLowerCase());
    if (si >= 0) return [0, si, 0] as const;
    if (saved.length) return [1, 0, -p.sends] as const; // not placed yet: after the saved ones
    const n = p.name.trim().toLowerCase();
    const pi = DEFAULT_PINNED.indexOf(n);
    if (pi >= 0) return [0, pi, 0] as const;
    if (LAST.includes(n)) return [2, LAST.indexOf(n), 0] as const;
    return [1, 0, -p.sends] as const;
  };
  return [...list].sort((a, b) => {
    const x = rank(a), y = rank(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.name.localeCompare(b.name);
  });
}
