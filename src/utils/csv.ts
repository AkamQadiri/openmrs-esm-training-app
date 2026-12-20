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
 * Decodes a CSV file as UTF-8, or as Windows-1252 when it is not valid UTF-8, the encoding Excel on Windows saves
 * "CSV (Comma delimited)" files in.
 */
export function decodeCSV(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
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
export function toCSV(rows: Array<Array<string | number>>): string {
  const format = (value: string | number) => {
    const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return rows.map((row) => row.map(format).join(',')).join('\n') + '\n';
}

/**
 * Saves rows as a CSV file to the user's downloads, with a byte order mark so that spreadsheets read names outside ASCII
 * right.
 */
export function downloadCSV(fileName: string, rows: Array<Array<string | number>>) {
  const url = URL.createObjectURL(new Blob(['\ufeff', toCSV(rows)], { type: 'text/csv;charset=utf-8' }));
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

/** A file name from a course or user name, in lowercase words joined by hyphens. */
export function toCSVFileName(name: string, suffix: string) {
  const words = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${words || 'export'}-${suffix}.csv`;
}
