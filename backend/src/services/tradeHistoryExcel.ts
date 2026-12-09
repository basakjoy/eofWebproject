import { createHash } from 'crypto';
import ExcelJS from 'exceljs';

export interface ParsedTradeHistoryRecord {
  sourceKey: string;
  clientDateTime: Date;
  pair: string;
  move: string;
  entryPoint: string;
  condition: string;
  exitPoint: string | null;
  pnl: string;
  exitTime: Date | null;
}

const normalizeHeader = (value: unknown) =>
  readCellText(value).toLowerCase().replace(/[^a-z0-9]/g, '');

const readCellText = (value: unknown): string => {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (!value || typeof value !== 'object') return '';
  if ('text' in value && typeof value.text === 'string') return value.text.trim();
  if ('result' in value) return readCellText(value.result);
  if ('richText' in value && Array.isArray(value.richText)) {
    return value.richText.map((item) =>
      item && typeof item === 'object' && 'text' in item && typeof item.text === 'string'
        ? item.text
        : ''
    ).join('').trim();
  }
  return '';
};

const parseTimestamp = (value: unknown): Date | null => {
  if (value instanceof Date && Number.isFinite(value.getTime())) return new Date(value.getTime());
  if (typeof value === 'number' && Number.isFinite(value)) {
    const timestamp = new Date(Date.UTC(1899, 11, 30) + Math.round(value * 86_400_000));
    return Number.isFinite(timestamp.getTime()) ? timestamp : null;
  }

  const text = readCellText(value);
  const match = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (match) {
    const [, yearText, monthText, dayText, hourText = '0', minuteText = '0', secondText = '0'] = match;
    const components = [yearText, monthText, dayText, hourText, minuteText, secondText].map(Number);
    const [year, month, day, hour, minute, second] = components;
    const timestamp = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      timestamp.getUTCFullYear() === year &&
      timestamp.getUTCMonth() === month - 1 &&
      timestamp.getUTCDate() === day &&
      hour <= 23 &&
      minute <= 59 &&
      second <= 59
    ) return timestamp;
    return null;
  }

  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed) : null;
};

const parseDecimal = (value: unknown): string | null => {
  let text = readCellText(value).replace(/[$,\s]/g, '');
  if (!text) return null;
  const isParenthesized = text.startsWith('(') && text.endsWith(')');
  if (isParenthesized) {
    const inner = text.slice(1, -1);
    text = inner.startsWith('-') ? inner : `-${inner}`;
  }
  const numeric = Number(text);
  return Number.isFinite(numeric) ? String(numeric) : null;
};

const makeSourceKey = (record: Omit<ParsedTradeHistoryRecord, 'sourceKey' | 'exitPoint'>) =>
  createHash('sha256')
    .update([
      record.clientDateTime.toISOString(),
      record.pair.toUpperCase(),
      record.move.toUpperCase(),
      record.entryPoint,
      record.exitTime?.toISOString() ?? '',
      record.pnl,
    ].join('\0'))
    .digest('hex');

export async function parseTradeHistoryWorkbook(buffer: Buffer): Promise<ParsedTradeHistoryRecord[]> {
  const workbook = new ExcelJS.Workbook();
  const workbookData = Uint8Array.from(buffer).buffer;
  await workbook.xlsx.load(workbookData);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error('The workbook does not contain a worksheet.');
  if (worksheet.rowCount > 5_100) throw new Error('The workbook may contain at most 5,000 trade rows.');

  const requiredHeaders = ['entrytime', 'symbol', 'direction', 'entryprice', 'exittime'];
  let headerRowNumber = 0;
  let columns = new Map<string, number>();

  for (let rowNumber = 1; rowNumber <= Math.min(worksheet.rowCount, 25); rowNumber += 1) {
    const candidateColumns = new Map<string, number>();
    worksheet.getRow(rowNumber).eachCell((cell, columnNumber) => {
      candidateColumns.set(normalizeHeader(cell.value), columnNumber);
    });
    const hasPnl = candidateColumns.has('plpips') || candidateColumns.has('pl');
    const hasStatus = candidateColumns.has('status') || candidateColumns.has('tier');
    if (requiredHeaders.every((header) => candidateColumns.has(header)) && hasPnl && hasStatus) {
      headerRowNumber = rowNumber;
      columns = candidateColumns;
      break;
    }
  }

  if (!headerRowNumber) {
    throw new Error('Could not find the required trade columns: Entry Time, Status (or Tier), Symbol, Direction, Entry Price, P&L Pips (or P&L), and Exit Time.');
  }

  const records: ParsedTradeHistoryRecord[] = [];
  const invalidRows: string[] = [];

  for (let rowNumber = headerRowNumber + 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const getValue = (header: string) => row.getCell(columns.get(header)!).value as unknown;
    const getOptionalValue = (header: string) => {
      const column = columns.get(header);
      return column ? row.getCell(column).value as unknown : null;
    };
    const entryTimeValue = getValue('entrytime');
    const symbolValue = readCellText(getValue('symbol'));
    const moveValue = readCellText(getValue('direction'));
    const entryPointValue = getValue('entryprice');
    const clientDateTime = parseTimestamp(entryTimeValue);

    if (!clientDateTime && !symbolValue && !moveValue && !readCellText(entryPointValue)) continue;

    const missing: string[] = [];
    const pair = symbolValue.trim();
    const move = moveValue.trim();
    const entryPoint = parseDecimal(entryPointValue);
    const pnl = parseDecimal(getOptionalValue('plpips')) ?? parseDecimal(getOptionalValue('pl'));
    const exitTimeValue = getValue('exittime');
    const exitTime = readCellText(exitTimeValue) ? parseTimestamp(exitTimeValue) : null;
    const exitPointValue = getOptionalValue('exitprice');
    const exitPoint = readCellText(exitPointValue) ? parseDecimal(exitPointValue) : null;

    if (!clientDateTime) missing.push('Entry Time');
    if (!pair) missing.push('Symbol');
    if (!move) missing.push('Direction');
    if (!entryPoint) missing.push('Entry Price');
    if (pnl === null) missing.push('P&L Pips');
    if (readCellText(exitPointValue) && exitPoint === null) missing.push('Exit Price');
    if (readCellText(exitTimeValue) && !exitTime) missing.push('Exit Time');
    if (missing.length) {
      invalidRows.push(`Row ${rowNumber}: invalid or missing ${missing.join(', ')}`);
      continue;
    }

    const record = {
      clientDateTime: clientDateTime!,
      pair,
      move,
      entryPoint: entryPoint!,
      condition: readCellText(getOptionalValue('status')) || readCellText(getOptionalValue('tier')) || '—',
      exitPoint,
      pnl: pnl!,
      exitTime,
    } satisfies Omit<ParsedTradeHistoryRecord, 'sourceKey'>;
    records.push({ ...record, sourceKey: makeSourceKey(record) });
  }

  if (invalidRows.length) {
    throw new Error(`The workbook contains invalid trade rows: ${invalidRows.slice(0, 10).join('; ')}`);
  }
  if (!records.length) throw new Error('No trade rows were found in the workbook.');

  return records;
}
