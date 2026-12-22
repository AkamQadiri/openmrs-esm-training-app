import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { countUntranslated, LanguageSwitcher } from './editing-language.component';

describe('LanguageSwitcher', () => {
  it('lists English first, then the other languages by their names in the user language', () => {
    vi.mocked(useSession).mockReturnValue({ allowedLocales: ['es', 'de_DE', 'fr', 'en'] } as ReturnType<
      typeof useSession
    >);
    render(<LanguageSwitcher language="en" onChange={vi.fn()} draft={{}} />);

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'English',
      'French',
      'German',
      'Spanish',
    ]);
  });
});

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
