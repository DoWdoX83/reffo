/**
 * Calendar rules of the agent. Everything is computed in the configured IANA time zone
 * through Intl, so daylight-saving changes (Europe/Paris) are handled by the platform.
 * Weekdays follow ISO 8601: 1 = Monday … 7 = Sunday.
 */

export type LocalTime = { date: string; weekday: number; hour: number; minute: number };

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function localTime(at: Date, timeZone: string): LocalTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS[parts.weekday ?? ""] ?? 0,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function isWorkingDay(at: Date, timeZone: string, workingDays: number[]) {
  return workingDays.includes(localTime(at, timeZone).weekday);
}

/** Sending window: working day and `start <= local hour < end`. */
export function inSendWindow(
  at: Date,
  timeZone: string,
  workingDays: number[],
  startHour: number,
  endHour: number,
) {
  const t = localTime(at, timeZone);
  return workingDays.includes(t.weekday) && t.hour >= startHour && t.hour < endHour;
}

/** ISO weekday of a calendar date (YYYY-MM-DD), independent of any time zone. */
export function weekdayOf(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Last day of a campaign lasting `count` working days from `startsOn` (included). */
export function campaignEndDate(startsOn: string, count: number, workingDays: number[]) {
  let date = startsOn;
  let seen = workingDays.includes(weekdayOf(date)) ? 1 : 0;
  while (seen < count) {
    date = addDays(date, 1);
    if (workingDays.includes(weekdayOf(date))) seen += 1;
  }
  return date;
}

/** 0-based index of `today` among the campaign's working days; -1 before or on a day off. */
export function workingDayIndex(startsOn: string, today: string, workingDays: number[]) {
  if (today < startsOn || !workingDays.includes(weekdayOf(today))) return -1;
  let index = -1;
  for (let date = startsOn; date <= today; date = addDays(date, 1)) {
    if (workingDays.includes(weekdayOf(date))) index += 1;
  }
  return index;
}

/** Number of 10-minute ticks left in today's window, the current one included. */
export function remainingTicks(at: Date, timeZone: string, endHour: number, tickMinutes = 10) {
  const t = localTime(at, timeZone);
  const minutesLeft = endHour * 60 - (t.hour * 60 + t.minute);
  return Math.max(0, Math.ceil(minutesLeft / tickMinutes));
}

/** How many e-mails this tick may send to spread the day's remaining quota evenly. */
export function sendsForTick(remainingToday: number, ticksLeft: number, maxPerTick = 4) {
  if (remainingToday <= 0 || ticksLeft <= 0) return 0;
  return Math.min(maxPerTick, Math.ceil(remainingToday / ticksLeft));
}

/** Daily cap of the campaign: ramp-up of the day, never above any configured ceiling. */
export function dailyCap(rampUp: number[], dayIndex: number, ...ceilings: number[]) {
  if (dayIndex < 0 || rampUp.length === 0) return 0;
  const ramp = rampUp[Math.min(dayIndex, rampUp.length - 1)] ?? 0;
  return Math.max(0, Math.min(ramp, ...ceilings));
}

/** Next pg_cron tick (every 10 minutes, UTC-aligned). */
export function nextTick(at: Date, tickMinutes = 10) {
  const ms = tickMinutes * 60_000;
  return new Date(Math.floor(at.getTime() / ms) * ms + ms);
}
