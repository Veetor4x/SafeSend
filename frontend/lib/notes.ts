// "What's it for?" notes live on this phone only (never on-chain), keyed by transaction hash.
const key = (owner: string) => `safesend:notes:${owner.toLowerCase()}`;

export function getNotes(owner: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key(owner)) ?? "{}");
  } catch {
    return {};
  }
}

export function saveNote(owner: string, hash: string, note: string) {
  if (!note.trim()) return;
  try {
    const n = getNotes(owner);
    n[hash.toLowerCase()] = note.trim();
    localStorage.setItem(key(owner), JSON.stringify(n));
  } catch {
    /* ignore */
  }
}
