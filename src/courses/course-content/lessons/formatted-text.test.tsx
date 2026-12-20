import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FormattedText from './formatted-text.component';

function show(text: string) {
  return render(<FormattedText text={text} />).container;
}

describe('FormattedText', () => {
  it('shows bold, italic, code and links, also inside each other', () => {
    const container = show('Use **the *Save* button**, type `admin` and read [the guide](https://guide.openmrs.org).');

    expect(screen.getByRole('strong')).toHaveTextContent('the Save button');
    expect(within(screen.getByRole('strong')).getByRole('emphasis')).toHaveTextContent('Save');
    expect(screen.getByRole('code')).toHaveTextContent('admin');
    const link = screen.getByRole('link', { name: 'the guide' });
    expect(link).toHaveAttribute('href', 'https://guide.openmrs.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(container).toHaveTextContent('Use the Save button, type admin and read the guide.');
  });

  it('leaves text as written where it only looks like formatting', () => {
    const container = show('2 * 3 * 4 and \\*literal\\* stars');

    expect(screen.queryByRole('strong')).not.toBeInTheDocument();
    expect(screen.queryByRole('emphasis')).not.toBeInTheDocument();
    expect(container).toHaveTextContent('2 * 3 * 4 and *literal* stars');
  });

  it('shows a link to anything but a web page or an email as text', () => {
    const container = show('[Run](javascript:alert(1)) and [mail](mailto:help@example.org)');

    expect(screen.queryByRole('link', { name: 'Run' })).not.toBeInTheDocument();
    expect(container).toHaveTextContent('[Run](javascript:alert(1)) and mail');
    expect(screen.getByRole('link', { name: 'mail' })).toHaveAttribute('href', 'mailto:help@example.org');
  });
});
