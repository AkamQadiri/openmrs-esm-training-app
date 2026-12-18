import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type ContentBlock } from '../../../types';
import LessonContentBlock from './lesson-content-block.component';

describe('LessonContentBlock', () => {
  it('shows an uploaded image from the training media endpoint', () => {
    const block = { type: 'image', properties: { uuid: 'media-uuid', alt: { en: 'Diagram' } } } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute(
      'src',
      expect.stringMatching(/\/training\/media\/media-uuid$/),
    );
  });

  it('shows an external image from its URL', () => {
    const block = {
      type: 'image',
      properties: { url: 'HTTPS://example.org/diagram.png', alt: { en: 'Diagram' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute('src', 'HTTPS://example.org/diagram.png');
  });

  it('shows a table, including cells beyond the headers', () => {
    const block = {
      type: 'table',
      properties: {
        headers: [{ en: 'Field' }, { en: 'Required' }],
        rows: [
          [{ en: 'Given name' }, { en: 'Yes' }],
          [{ en: 'Phone' }, { en: 'No' }, { en: 'Optional for children' }],
        ],
        caption: { en: 'Registration fields' },
      },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    const table = screen.getByRole('table', { name: 'Registration fields' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Field', 'Required', '']);
    expect(within(table).getAllByRole('row')[2]).toHaveTextContent('PhoneNoOptional for children');
  });
});
