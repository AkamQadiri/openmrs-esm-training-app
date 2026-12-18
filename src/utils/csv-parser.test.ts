import { describe, expect, it } from 'vitest';
import { decodeCSV } from './csv-parser';

describe('decodeCSV', () => {
  it('decodes files Excel saved in Windows-1252 as well as UTF-8', () => {
    const windows1252 = new Uint8Array([0x48, 0xe9, 0x6c, 0xe8, 0x6e, 0x65]).buffer;
    expect(decodeCSV(windows1252)).toBe('Hélène');
    expect(decodeCSV(new TextEncoder().encode('Hélène').buffer)).toBe('Hélène');
  });
});
