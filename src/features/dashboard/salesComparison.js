export function salesPeriods(mode, range, now = new Date()) {
  const monthly = mode === 'monthly';
  const interval = monthly ? 'month' : 'day';
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const dates = Array.from({ length: range * 2 }, (_, index) => {
    const offset = index - range * 2 + 1;
    return new Date(monthly ? Date.UTC(year, month + offset, 1) : Date.UTC(year, month, day + offset));
  });
  return {
    dates,
    params: { interval, startDate: dates[0].toISOString(), endDate: now.toISOString() },
  };
}

export function salesComparison(rows, dates, mode) {
  if (!rows.length) return [];
  const range = dates.length / 2;
  const totals = new Map(rows.map(({ period, totalSales }) => [new Date(period).toISOString(), Number(totalSales)]));
  const options = { month: 'short', timeZone: 'UTC', ...(mode === 'daily' ? { day: 'numeric' } : {}) };
  const label = new Intl.DateTimeFormat(undefined, options);
  return dates.slice(range).map((date, index) => ({
    label: label.format(date),
    revenue: totals.get(date.toISOString()) ?? 0,
    previous: totals.get(dates[index].toISOString()) ?? 0,
  }));
}
