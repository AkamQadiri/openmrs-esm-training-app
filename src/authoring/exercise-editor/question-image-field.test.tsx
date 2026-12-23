import { describe, expect, it } from 'vitest';
import { isQuestionImageComplete } from './question-image-field.component';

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
