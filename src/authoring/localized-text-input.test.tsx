import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentLanguageProvider } from '../utils/content-language';
import LocalizedTextInput from './localized-text-input.component';

function showInput(language: string, value: Record<string, string> | undefined) {
  render(
    <ContentLanguageProvider value={language}>
      <LocalizedTextInput id="name" labelText="Name" value={value} onChange={vi.fn()} multiline />
    </ContentLanguageProvider>,
  );
}

describe('LocalizedTextInput', () => {
  it('shows the English text under the field while another language is edited', () => {
    showInput('fr', { en: 'Register a patient', fr: 'Enregistrer' });

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Enregistrer');
    expect(screen.getByText('Register a patient')).toHaveAttribute('lang', 'en');
    expect(screen.getByText(/English:/)).toHaveTextContent('English: Register a patient');
  });

  it('shows no English text while English is edited', () => {
    showInput('en', { en: 'Register a patient' });
    expect(screen.queryByText(/English:/)).not.toBeInTheDocument();
  });

  it('shows no English text when the English text is empty', () => {
    showInput('fr', { en: '  ', fr: 'Enregistrer' });
    expect(screen.queryByText(/English:/)).not.toBeInTheDocument();
  });
});
