export type Interval = { startsAt: Date; endsAt: Date };

export function assertValidInterval(startsAt: Date, endsAt: Date): void {
  if (startsAt >= endsAt) throw new Error("INVALID_INTERVAL");
}

export function deriveAvailableSlots(from: Date, to: Date, booked: Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const interval of [...booked].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())) {
    const start = new Date(Math.max(from.getTime(), interval.startsAt.getTime()));
    const end = new Date(Math.min(to.getTime(), interval.endsAt.getTime()));
    if (start >= end) continue;
    const previous = merged.at(-1);
    if (previous && start <= previous.endsAt) {
      if (end > previous.endsAt) previous.endsAt = end;
    } else {
      merged.push({ startsAt: start, endsAt: end });
    }
  }

  const available: Interval[] = [];
  let cursor = from;
  for (const interval of merged) {
    if (cursor < interval.startsAt) available.push({ startsAt: cursor, endsAt: interval.startsAt });
    if (interval.endsAt > cursor) cursor = interval.endsAt;
  }
  if (cursor < to) available.push({ startsAt: cursor, endsAt: to });
  return available;
}
