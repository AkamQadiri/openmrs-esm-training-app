import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { uploadMedia } from '../authoring.resource';
import CaptionFilesField from './caption-files-field.component';

vi.mock('../authoring.resource', () => ({ uploadMedia: vi.fn() }));

describe('CaptionFilesField', () => {
  it('uploads a caption file as WebVTT for the chosen language, and offers only languages without one', async () => {
    const user = userEvent.setup();
    vi.mocked(useSession).mockReturnValue({ allowedLocales: ['en', 'fr', 'es'] } as ReturnType<typeof useSession>);
    vi.mocked(uploadMedia).mockResolvedValue('vtt-uuid');
    const onChange = vi.fn();
    render(
      <CaptionFilesField
        id="block-1"
        captionFiles={[{ language: 'en', uuid: 'en-uuid' }]}
        onChange={onChange}
        onUploadingChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('link', { name: 'English' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'English' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'es');
    // Some systems give .vtt files no type.
    await user.upload(screen.getByLabelText('Upload captions'), new File(['WEBVTT'], 'es.vtt'));

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith([
        { language: 'en', uuid: 'en-uuid' },
        { language: 'es', uuid: 'vtt-uuid' },
      ]),
    );
    expect(vi.mocked(uploadMedia).mock.calls[0][0].type).toBe('text/vtt');
  });
});
