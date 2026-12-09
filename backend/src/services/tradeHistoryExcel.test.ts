import { describe, expect, it } from '@jest/globals';
import ExcelJS from 'exceljs';
import { parseTradeHistoryWorkbook } from './tradeHistoryExcel';

const makeWorkbook = async (rows: unknown[][]): Promise<Buffer> => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Trade Report');
  worksheet.addRows(rows);
  return Buffer.from(await workbook.xlsx.writeBuffer());
};

describe('parseTradeHistoryWorkbook', () => {
  it('maps workbook trades and ignores summary rows', async () => {
    const workbook = await makeWorkbook([
      ['Entry Time', 'Status', 'Account', 'Symbol', 'Direction', 'Tier', 'Entry Price', 'Exit Price', 'Lot Size', 'P&L Pips', 'P&L', 'Exit Time', 'Exit Reason'],
      ['2026.11.13 01:15:03', 'CLOSED', 'Client', 'AUDNZD', 'SELL', 'FlatLineRetest', 1.2268, 1.2250, 0.18, -10.5, '-$10.44', '2026.11.13 01:30:05', 'Closed'],
      ['2026.11.13 02:15:03', '', 'Client', 'EURUSD', 'BUY', 'LegacyTier', 1.0810, 1.0830, 0.2, '', '12.50', '2026.11.13 02:30:05', 'Closed'],
      ['TOTAL', '', '', '', '', '', '', '', 0.18, -10.5, '-$10.44', '', ''],
    ]);

    const records = await parseTradeHistoryWorkbook(workbook);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      clientDateTime: new Date('2026-11-13T01:15:03.000Z'),
      pair: 'AUDNZD',
      move: 'SELL',
      entryPoint: '1.2268',
      condition: 'CLOSED',
      exitPoint: '1.225',
      pnl: '-10.5',
      exitTime: new Date('2026-11-13T01:30:05.000Z'),
    });
    expect(records[1]).toMatchObject({
      condition: 'LegacyTier',
      exitPoint: '1.083',
      pnl: '12.5',
    });
  });

  it('rejects trade rows with invalid timestamps', async () => {
    const workbook = await makeWorkbook([
      ['Entry Time', 'Symbol', 'Direction', 'Tier', 'Entry Price', 'P&L', 'Exit Time'],
      ['not-a-date', 'AUDNZD', 'SELL', 'FlatLineRetest', 1.2268, '-$10.44', '2026.11.13 01:30:05'],
    ]);

    await expect(parseTradeHistoryWorkbook(workbook))
      .rejects.toThrow('Row 2: invalid or missing Entry Time');
  });
});
