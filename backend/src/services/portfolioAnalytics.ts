export interface PortfolioAnalyticsEvent {
  amount: number;
  createdAt: Date;
}

export interface PortfolioAnalyticsData {
  portfolioGrowth: { date: string; value: number }[];
  weeklyPnl: { date: string; pnl: number }[];
  hasPortfolioData: boolean;
  hasWeeklyPnl: boolean;
}

const dateKey = (date: Date): string =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;

const monthKey = (date: Date): string => dateKey(date).slice(0, 7);

const roundCurrency = (amount: number): number => Math.round((amount + Number.EPSILON) * 100) / 100;

export function buildPortfolioAnalytics({
  now,
  startingValue,
  investments,
  profits,
}: {
  now: Date;
  startingValue: number;
  investments: PortfolioAnalyticsEvent[];
  profits: PortfolioAnalyticsEvent[];
}): PortfolioAnalyticsData {
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const currentMonth = monthKey(now);
  const monthlyEvents = new Map<string, number>();

  for (const event of [...investments, ...profits]) {
    const key = monthKey(event.createdAt);
    if (key < monthKey(firstMonth) || key > currentMonth) continue;
    monthlyEvents.set(key, (monthlyEvents.get(key) ?? 0) + event.amount);
  }

  const portfolioGrowth: PortfolioAnalyticsData['portfolioGrowth'] = [];
  let runningValue = startingValue;
  for (let month = new Date(firstMonth); month <= now; month.setUTCMonth(month.getUTCMonth() + 1)) {
    const key = monthKey(month);
    runningValue += monthlyEvents.get(key) ?? 0;
    portfolioGrowth.push({ date: key, value: roundCurrency(runningValue) });
  }

  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const firstWeekDay = new Date(today);
  firstWeekDay.setUTCDate(today.getUTCDate() - 6);
  const dailyProfits = new Map<string, number>();

  for (const profit of profits) {
    if (profit.createdAt < firstWeekDay || profit.createdAt > now) continue;
    const key = dateKey(profit.createdAt);
    dailyProfits.set(key, (dailyProfits.get(key) ?? 0) + profit.amount);
  }

  const weeklyPnl: PortfolioAnalyticsData['weeklyPnl'] = [];
  for (let day = new Date(firstWeekDay); day <= today; day.setUTCDate(day.getUTCDate() + 1)) {
    const key = dateKey(day);
    weeklyPnl.push({ date: key, pnl: roundCurrency(dailyProfits.get(key) ?? 0) });
  }

  return {
    portfolioGrowth: startingValue !== 0 || investments.length > 0 || profits.length > 0 ? portfolioGrowth : [],
    weeklyPnl,
    hasPortfolioData: startingValue !== 0 || investments.length > 0 || profits.length > 0,
    hasWeeklyPnl: profits.some((profit) => profit.createdAt >= firstWeekDay && profit.createdAt <= now),
  };
}
