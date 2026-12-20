import { describe, expect, it } from 'vitest';
import { decodeCSV, toCSV } from './csv';

describe('decodeCSV', () => {
  it('decodes files Excel saved in Windows-1252 as well as UTF-8', () => {
    const windows1252 = new Uint8Array([0x48, 0xe9, 0x6c, 0xe8, 0x6e, 0x65]).buffer;
    expect(decodeCSV(windows1252)).toBe('Hélène');
    expect(decodeCSV(new TextEncoder().encode('Hélène').buffer)).toBe('Hélène');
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
