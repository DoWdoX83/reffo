/** Adds calendar months in UTC, clamping to the last day of the target month (31 Jan + 1 → 28/29 Feb). */
export function addMonthsUtc(date: Date, months: number): Date {
  const target = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + months,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
}

/** First monthly anniversary of `start` strictly after `now`. */
export function nextMonthlyAnniversary(start: Date, now: Date = new Date()): Date {
  const elapsed =
    (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + now.getUTCMonth() - start.getUTCMonth();
  let months = Math.max(1, elapsed);
  let next = addMonthsUtc(start, months);
  while (next <= now) next = addMonthsUtc(start, ++months);
  return next;
}
