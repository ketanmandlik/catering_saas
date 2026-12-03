const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export function professionalTrialEnd(start: Date): Date {
  const localStart = new Date(start.getTime() + IST_OFFSET_MS);
  const year = localStart.getUTCFullYear();
  const nextMonth = localStart.getUTCMonth() + 1;
  const daysInNextMonth = new Date(Date.UTC(year, nextMonth + 1, 0)).getUTCDate();
  const lastDay = Math.min(localStart.getUTCDate(), daysInNextMonth);

  return new Date(Date.UTC(year, nextMonth, lastDay + 1) - IST_OFFSET_MS - 1);
}
