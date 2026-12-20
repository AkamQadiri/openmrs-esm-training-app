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

/** Saves rows as a CSV file to the user's downloads, quoting the values that need it. */
export function downloadCSV(fileName: string, rows: string[][]) {
  const quote = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const text = rows.map((row) => row.map(quote).join(',')).join('\n') + '\n';
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
