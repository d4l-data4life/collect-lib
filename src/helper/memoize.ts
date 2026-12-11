/**
 * Remembers values by key, e.g. to parse a Task's times once per zone instead of once per participant.
 * Empties itself when full, so long-lived runtimes like the Go services' do not grow without bound.
 */
export const memoize = <T>(limit: number): ((key: string, create: () => T) => T) => {
  const values = new Map<string, T>();
  return (key, create) => {
    const cached = values.get(key);
    if (cached !== undefined) {
      return cached;
    }
    if (values.size >= limit) {
      values.clear();
    }
    const value = create();
    values.set(key, value);
    return value;
  };
};
