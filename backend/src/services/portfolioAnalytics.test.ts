import { describe, expect, it } from '@jest/globals';
import { buildPortfolioAnalytics } from './portfolioAnalytics';

describe('buildPortfolioAnalytics', () => {
  it('builds a cumulative monthly portfolio from investment and realized-profit events', () => {
    const analytics = buildPortfolioAnalytics({
      now: new Date('2026-11-21T12:00:00.000Z'),
      startingValue: 1000,
      investments: [{ amount: 500, createdAt: new Date('2026-03-10T00:00:00.000Z') }],
      profits: [{ amount: 25, createdAt: new Date('2026-06-15T00:00:00.000Z') }],
    });

    expect(analytics.portfolioGrowth).toHaveLength(12);
    expect(analytics.portfolioGrowth[0]).toEqual({ date: '2025-12', value: 1000 });
    expect(analytics.portfolioGrowth[3]).toEqual({ date: '2026-03', value: 1500 });
    expect(analytics.portfolioGrowth[6]).toEqual({ date: '2026-06', value: 1525 });
    expect(analytics.portfolioGrowth[11]).toEqual({ date: '2026-11', value: 1525 });
    expect(analytics.hasPortfolioData).toBe(true);
  });

  it('returns seven UTC P&L buckets and includes recent realized profit in growth', () => {
    const analytics = buildPortfolioAnalytics({
      now: new Date('2026-11-21T12:00:00.000Z'),
      startingValue: 0,
      investments: [],
      profits: [{ amount: 12.5, createdAt: new Date('2026-11-20T09:00:00.000Z') }],
    });

    expect(analytics.portfolioGrowth).toHaveLength(12);
    expect(analytics.portfolioGrowth[11]).toEqual({ date: '2026-11', value: 12.5 });
    expect(analytics.weeklyPnl).toHaveLength(7);
    expect(analytics.weeklyPnl[5]).toEqual({ date: '2026-11-20', pnl: 12.5 });
    expect(analytics.weeklyPnl[6]).toEqual({ date: '2026-11-21', pnl: 0 });
    expect(analytics.hasPortfolioData).toBe(true);
    expect(analytics.hasWeeklyPnl).toBe(true);
  });

  it('returns empty growth and zero daily P&L when the user has no activity', () => {
    const analytics = buildPortfolioAnalytics({
      now: new Date('2026-11-21T12:00:00.000Z'),
      startingValue: 0,
      investments: [],
      profits: [],
    });

    expect(analytics.portfolioGrowth).toEqual([]);
    expect(analytics.weeklyPnl).toHaveLength(7);
    expect(analytics.weeklyPnl.every(({ pnl }) => pnl === 0)).toBe(true);
    expect(analytics.hasPortfolioData).toBe(false);
    expect(analytics.hasWeeklyPnl).toBe(false);
  });
});
