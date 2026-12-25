const dayMs = 86_400_000;

export function kolkataDate(now = Date.now()) {
  return new Date(now + 330 * 60_000).toISOString().slice(0, 10);
}

export function calendarWeeks(today: string) {
  // Use UTC arithmetic on calendar labels to avoid shifting days with the phone's time zone.
  const first = Date.parse(today) - 364 * dayMs;
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  return Array.from({ length: 53 }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const index = week * 7 + weekday - offset;
      return index < 0 || index > 364 ? null : new Date(first + index * dayMs).toISOString().slice(0, 10);
    }),
  );
}
