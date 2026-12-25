import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { type MediaProperties } from '../../types';
import { ContentLanguageProvider } from '../../utils/content-language';
import { uploadMedia } from '../authoring.resource';
import MediaField from './media-field.component';

vi.mock('../authoring.resource', () => ({ uploadMedia: vi.fn() }));

function renderField(properties: { uuid?: string; url?: string }) {
  return render(
    <MediaField id="block-1" kind="image" properties={properties} onChange={vi.fn()} onUploadingChange={vi.fn()} />,
  );
}

const externalWarning = /This file is on another site/;

describe('MediaField', () => {
  it('warns that a file on another site may be blocked', () => {
    renderField({ url: 'https://example.org/diagram.png' });

    expect(screen.getByText(externalWarning)).toBeInTheDocument();
  });

  it('does not warn about a file on this server', () => {
    renderField({ url: `${window.location.origin}/openmrs/images/diagram.png` });

    expect(screen.queryByText(externalWarning)).not.toBeInTheDocument();
  });

  it('says while the link is typed that it must be a web address, rather than warning about another site', () => {
    renderField({ url: 'javascript:alert(1)' });

    expect(screen.getByText('A link starts with http:// or https://.')).toBeInTheDocument();
    expect(screen.queryByText(externalWarning)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Or link to a file' })).toHaveAttribute('dir', 'ltr');
  });

  it('says when the preview does not load', () => {
    renderField({ url: 'https://example.org/diagram.png' });

    fireEvent.error(screen.getByRole('presentation'));

    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
    expect(screen.getByText('The image could not be loaded')).toBeInTheDocument();
  });

  it('gives a language a file of its own, and takes it away again', async () => {
    const user = userEvent.setup();
    vi.mocked(uploadMedia).mockResolvedValue('french-uuid');
    let latest: MediaProperties = { uuid: 'english-uuid', alt: { en: 'The form' } };
    const Host = () => {
      const [properties, setProperties] = useState(latest);
      latest = properties;
      return (
        <ContentLanguageProvider value="fr">
          <MediaField
            id="block-1"
            kind="image"
            properties={properties}
            onChange={setProperties}
            onUploadingChange={vi.fn()}
          />
        </ContentLanguageProvider>
      );
    };
    const { container } = render(<Host />);
    expect(screen.getByText(/Students see this file in {{language}} too/)).toBeInTheDocument();

    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    await user.upload(container.querySelector('input[type="file"]'), new File(['x'], 'fr.png', { type: 'image/png' }));
    expect(latest).toEqual({
      uuid: 'english-uuid',
      alt: { en: 'The form' },
      languages: { fr: { uuid: 'french-uuid' } },
    });

    await user.click(screen.getByRole('button', { name: 'Use the English file' }));
    expect(latest).toEqual({ uuid: 'english-uuid', alt: { en: 'The form' }, languages: undefined });
  });
});
