import "server-only";

/**
 * In-memory store for the mock services (flag-only features). Data lives in this server
 * process: it is lost on restart and not shared between instances. Never enable
 * NEXT_PUBLIC_ENABLE_NEW_FEATURES in production while these are mocks (BACKEND_TODO.md).
 */
const stores = new Map<string, Map<number, unknown>>();

export function userStore<T>(name: string, userId: number, seed: () => T): T {
  let store = stores.get(name);
  if (!store) stores.set(name, (store = new Map()));
  if (!store.has(userId)) store.set(userId, seed());
  return store.get(userId) as T;
}

/** Every user's entry in a store (admin views across students). */
export function allEntries<T>(name: string): [number, T][] {
  return [...(stores.get(name)?.entries() ?? [])] as [number, T][];
}

/** A single shared value (not per user), e.g. the announcement list or the hybrid plan. */
export function sharedStore<T>(name: string, seed: () => T): T {
  return userStore(`shared:${name}`, 0, seed);
}

export function setSharedStore<T>(name: string, value: T): void {
  let store = stores.get(`shared:${name}`);
  if (!store) stores.set(`shared:${name}`, (store = new Map()));
  store.set(0, value);
}

export function mockId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}
