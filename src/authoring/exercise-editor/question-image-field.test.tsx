import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentLanguageProvider } from '../../utils/content-language';
import QuestionImageField, { isQuestionImageComplete } from './question-image-field.component';

describe('isQuestionImageComplete', () => {
  it('takes an uploaded image or one at a web address, with English text, as the server does', () => {
    const alt = { en: 'The registration form' };

    expect(isQuestionImageComplete(undefined)).toBe(true);
    expect(isQuestionImageComplete({ uuid: 'm1', alt })).toBe(true);
    expect(isQuestionImageComplete({ url: 'https://example.org/form.png', alt })).toBe(true);
    expect(isQuestionImageComplete({ url: 'ftp://example.org/form.png', alt })).toBe(false);
    expect(isQuestionImageComplete({ uuid: 'm1' })).toBe(false);
  });
});

it('keeps an image for another language while there is no English one yet', () => {
  const onChange = vi.fn();
  render(
    <ContentLanguageProvider value="fr">
      <QuestionImageField id="q" image={undefined} onChange={onChange} onUploadingChange={vi.fn()} showErrors={false} />
    </ContentLanguageProvider>,
  );

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'https://example.org/fr.png' } });

  expect(onChange).toHaveBeenCalledWith({ languages: { fr: { url: 'https://example.org/fr.png' } } });
});
