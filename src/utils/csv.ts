import { getLocale } from '@openmrs/esm-framework';
import { toDate } from './helpers';

export interface CSVRow {
  /** The row's number in the spreadsheet, counting empty rows too. */
  number: number;
  values: string[];
}

export interface CSVParseResult {
  /** The header names in lower case. */
  headers: string[];
  rows: CSVRow[];
}

/**
 * Decodes a CSV file as UTF-8, with accented letters composed, so that names are stored and counted composed. Gives null for a file that is
 * not UTF-8: Excel's plain "CSV" is in the encoding of the computer that saved it, which the bytes do not tell, so a
 * guess could change names without anyone noticing.
 */
export function decodeCSV(bytes: ArrayBuffer): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).normalize('NFC');
  } catch {
    return null;
  }
}

/**
 * Parses delimited text with a header line. Values are separated by commas, or by semicolons when the header line has
 * semicolons and no commas, as Excel writes them in locales that use the comma as decimal separator. Values may be
 * quoted as RFC 4180 describes, so they can contain delimiters, line breaks and doubled quotes. Values are trimmed and
 * empty rows skipped, though they still count in the numbers of the rows after them.
 */
export function parseCSV(text: string): CSVParseResult {
  const records: CSVRow[] = [];
  let recordCount = 0;
  let record: string[] = [];
  let value = '';
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, '');
  const headerLine = input.split('\n', 1)[0];
  const delimiter = headerLine.includes(';') && !headerLine.includes(',') ? ';' : ',';

  const endRecord = () => {
    record.push(value.trim());
    recordCount++;
    if (record.some((field) => field !== '')) {
      records.push({ number: recordCount, values: record });
    }
    record = [];
    value = '';
  };

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"' && input[i + 1] === '"') {
        value += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      record.push(value.trim());
      value = '';
    } else if (char === '\n') {
      endRecord();
    } else if (char !== '\r') {
      value += char;
    }
  }
  endRecord();

  const [header, ...rows] = records;
  return { headers: (header?.values ?? []).map((name) => name.toLowerCase()), rows };
}

/**
 * Writes rows as CSV, quoting the values that need it. Text that a spreadsheet would run as a formula, which starts with
 * =, +, -, @, a tab or a carriage return, gets a leading apostrophe, since names and course titles come from users.
 */
export function toCSV(rows: Array<Array<string | number>>, delimiter: ',' | ';' = ','): string {
  const format = (value: string | number) => {
    const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[",;\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(format).join(delimiter)).join('\n') + '\n';
}

/**
 * The delimiter spreadsheets expect in the user's locale: a semicolon where the decimal separator is a comma, as in
 * French or Spanish, since Excel there splits columns on semicolons.
 */
export function getCSVDelimiter(locale: string): ',' | ';' {
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === 'decimal')?.value;
  return decimal === ',' ? ';' : ',';
}

/**
 * Saves rows as a CSV file to the user's downloads, with a byte order mark so that spreadsheets read names outside ASCII
 * right, and the delimiter of the user's locale.
 */
export function downloadCSV(fileName: string, rows: Array<Array<string | number>>) {
  const csv = toCSV(rows, getCSVDelimiter(getLocale()));
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** A date as YYYY-MM-DD in the user's time zone, which spreadsheets read in any language, or empty without one. */
export function toCSVDate(date: string | number | undefined): string {
  if (!date) {
    return '';
  }
  const value = toDate(date);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/**
 * A file name from a translated title, such as "Registering patients students", in lowercase words joined by hyphens,
 * in any script.
 */
export function toCSVFileName(title: string) {
  // Marks stay, since Khmer vowels, Arabic vowel signs and composed Vietnamese letters are written with them.
  const words = title
    .normalize('NFC')
    .toLocaleLowerCase(getLocale())
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${words || 'export'}.csv`;
}
