import { describe, expect, it } from 'vitest';
import { countUntranslated } from './editing-language.component';

describe('countUntranslated', () => {
  it('counts the texts with English but not the language, leaving out empty cells and other objects', () => {
    const draft = {
      names: { en: 'Registration', fr: 'Enregistrement' },
      descriptions: { en: 'Register a patient' },
      content: [
        { type: 'paragraph', text: { en: 'Open the app', fr: ' ' } },
        { type: 'table', rows: [[{}, { en: '' }]] },
        { id: 'a', text: { en: 'Yes', fr: 'Oui' } },
      ],
    };

    expect(countUntranslated(draft, 'fr')).toBe(2);
    expect(countUntranslated(draft, 'es')).toBe(4);
  });
});
