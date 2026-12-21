import { describe, expect, it } from 'vitest';
import { decodeCSV, getCSVDelimiter, toCSV, toCSVFileName } from './csv';

describe('decodeCSV', () => {
  it('decodes UTF-8, composing accented letters that some tools save as a letter and a separate mark', () => {
    expect(decodeCSV(new TextEncoder().encode('Hélène,أمينة').buffer)).toBe('Hélène,أمينة');
    expect(decodeCSV(new TextEncoder().encode('Nguye\u0302\u0303n').buffer)).toBe('Nguy\u1ec5n');
  });

  it('gives null for a file that is not UTF-8, whose encoding cannot be told from its bytes', () => {
    // "Hélène" as Excel on a Western Windows PC saves it, in Windows-1252.
    expect(decodeCSV(new Uint8Array([0x48, 0xe9, 0x6c, 0xe8, 0x6e, 0x65]).buffer)).toBeNull();
  });
});

describe('toCSV', () => {
  it('quotes values with commas, quotes or line breaks', () => {
    expect(
      toCSV([
        ['Name', 'Note'],
        ['Rahman, Nadia', 'Said "hi"\nthen left'],
      ]),
    ).toBe('Name,Note\n"Rahman, Nadia","Said ""hi""\nthen left"\n');
  });

  it('keeps a spreadsheet from running text as a formula, but not a negative number', () => {
    expect(toCSV([['=HYPERLINK("http://example.org")', '-1', -1]])).toBe(
      `"'=HYPERLINK(""http://example.org"")",'-1,-1\n`,
    );
  });
});

describe('getCSVDelimiter', () => {
  it('uses a semicolon where the decimal separator is a comma, as Excel there expects', () => {
    expect(getCSVDelimiter('en')).toBe(',');
    expect(getCSVDelimiter('zh')).toBe(',');
    expect(getCSVDelimiter('fr')).toBe(';');
    expect(getCSVDelimiter('pt')).toBe(';');
  });

  it('quotes values with the delimiter in them', () => {
    expect(toCSV([['Rahman; Nadia', 'x']], ';')).toBe('"Rahman; Nadia";x\n');
  });
});

describe('toCSVFileName', () => {
  it('keeps the vowel signs of scripts that write them as marks', () => {
    expect(toCSVFileName('ការចុះឈ្មោះអ្នកជំងឺ', 'students')).toBe('ការចុះឈ្មោះអ្នកជំងឺ-students.csv');
    expect(toCSVFileName('Ghi nhận dấu hiệu sinh tồn', 'students')).toBe('ghi-nhận-dấu-hiệu-sinh-tồn-students.csv');
  });
});
