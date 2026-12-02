/**
 * New items in a newest-first feed (wallet transfers, pool trades).
 * First look returns nothing and remembers the newest id, so a new watch never floods the chat with history.
 */
export function freshItems<T extends { id: string }>(
  newestFirst: T[],
  lastSeen: string | null,
): { fresh: T[]; newest: string | null } {
  const newest = newestFirst[0]?.id ?? lastSeen;
  if (lastSeen === null) return { fresh: [], newest };
  const idx = newestFirst.findIndex((x) => x.id === lastSeen);
  const slice = idx === -1 ? newestFirst : newestFirst.slice(0, idx);
  return { fresh: slice.reverse(), newest };
}

/**
 * Dust and spam filter for wallet transfers. Address-poisoning spam sends tiny amounts
 * or tokens with invisible names; people do not want those pings.
 */
export function worthShowing(symbol: string, usdValue: number | null, minUsd = 1): boolean {
  if (usdValue !== null) return usdValue >= minUsd;
  return /^[A-Za-z0-9$._-]{1,15}$/.test(symbol) && symbol !== "?";
}

/** Group transfers of one transaction into one message, keeping order. */
export function groupBy<T>(items: T[], key: (t: T) => string): T[][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    const list = map.get(k);
    if (list) list.push(it);
    else map.set(k, [it]);
  }
  return [...map.values()];
}
