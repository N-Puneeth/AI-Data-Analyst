/** The server stores UTC. SQLite leaves out the time zone, so add it before parsing. */
export function parseDate(value: string): Date {
  return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
}

/** Put a list that is sorted newest first into groups such as "Today" and "Previous 7 days". */
export function groupByDate<T extends { created_at: string }>(items: T[], now = new Date()): { label: string; items: T[] }[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const groups: { label: string; items: T[] }[] = [];
  for (const item of items) {
    // Rounding absorbs the hour that daylight saving time adds or removes
    const date = parseDate(item.created_at);
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const age = Math.round((startOfToday.getTime() - day.getTime()) / 86_400_000);
    const label = age <= 0 ? 'Today' : age === 1 ? 'Yesterday' : age <= 7 ? 'Previous 7 days' : age <= 30 ? 'Previous 30 days' : 'Older';
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] });
    groups.at(-1)!.items.push(item);
  }
  return groups;
}
