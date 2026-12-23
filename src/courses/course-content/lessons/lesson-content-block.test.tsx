import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch, showSnackbar } from '@openmrs/esm-framework';
import { useMediaFile } from '../../../resources/media.resource';
import { type ContentBlock } from '../../../types';
import LessonContentBlock from './lesson-content-block.component';

vi.mock('../../../resources/media.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../resources/media.resource')>()),
  useMediaFile: vi.fn(),
}));

describe('LessonContentBlock', () => {
  it('shows an uploaded image from the training media endpoint', () => {
    const block = { type: 'image', properties: { uuid: 'media-uuid', alt: { en: 'Diagram' } } } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute(
      'src',
      expect.stringMatching(/\/training\/media\/media-uuid$/),
    );
  });

  it('opens an image at full size in a new tab, by a link named after the image', () => {
    const block = {
      type: 'image',
      properties: { url: 'https://example.org/form.png', alt: { en: 'Form' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    const link = screen.getByRole('link', { name: 'Form (opens full size in a new tab)' });
    expect(link).toHaveAttribute('href', 'https://example.org/form.png');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('keeps a decorative image out of the way of keyboard and screen reader users', () => {
    const block = {
      type: 'image',
      properties: { url: 'https://example.org/border.png', alt: { en: '' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('presentation', { hidden: true })).toHaveAttribute('src', 'https://example.org/border.png');
  });

  it('shows an external image from its URL', () => {
    const block = {
      type: 'image',
      properties: { url: 'HTTPS://example.org/diagram.png', alt: { en: 'Diagram' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute('src', 'HTTPS://example.org/diagram.png');
  });

  it('says when an image does not load, with what it shows', () => {
    const block = {
      type: 'image',
      properties: { url: 'https://example.org/diagram.png', alt: { en: 'Diagram' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    fireEvent.error(screen.getByRole('img', { name: 'Diagram' }));

    expect(screen.queryByRole('img', { name: 'Diagram' })).not.toBeInTheDocument();
    expect(screen.getByText('The image could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Diagram')).toBeInTheDocument();
  });

  it('says when a video does not load, in place of a player that cannot play', () => {
    vi.mocked(useMediaFile).mockReturnValue({ size: 2048 } as ReturnType<typeof useMediaFile>);
    const block = {
      type: 'video',
      properties: { uuid: 'media-uuid', caption: { en: 'Registering a patient' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    fireEvent.error(screen.getByLabelText('Registering a patient'));

    expect(screen.queryByLabelText('Registering a patient')).not.toBeInTheDocument();
    expect(screen.getByText('The video could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Registering a patient')).toBeInTheDocument();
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

  it('plays audio in the lesson, with its caption and size, loading only its length until played', () => {
    vi.mocked(useMediaFile).mockReturnValue({ size: 3100000 } as ReturnType<typeof useMediaFile>);
    const block = { type: 'audio', properties: { uuid: 'audio-uuid', caption: { en: 'Interview' } } } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    // The text shows only in browsers without audio, inside the player.
    const audio = screen.getByText('Your browser does not support the audio tag');
    expect(audio).toHaveAttribute('controls');
    expect(audio).toHaveAttribute('preload', 'metadata');
    expect(audio).toHaveAttribute('src', expect.stringMatching(/\/training\/media\/audio-uuid$/));
    expect(screen.getByText('Interview')).toBeInTheDocument();
    expect(screen.getByText('3.1 MB')).toBeInTheDocument();
  });

  it('offers the caption files of a video, and plays audio with captions in a player that shows them', () => {
    vi.mocked(useMediaFile).mockReturnValue({} as ReturnType<typeof useMediaFile>);
    const captionFiles = [{ language: 'fr', uuid: 'vtt-uuid' }];
    const { container, rerender } = render(
      <LessonContentBlock block={{ type: 'video', properties: { uuid: 'video-uuid', captionFiles } }} />,
    );
    // Tracks have no role or text to find them by.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const track = container.querySelector('track');
    expect(track).toHaveAttribute('kind', 'captions');
    expect(track).toHaveAttribute('srclang', 'fr');
    expect(track).toHaveAttribute('label', 'French');
    expect(track).toHaveAttribute('src', expect.stringMatching(/\/training\/media\/vtt-uuid$/));

    rerender(<LessonContentBlock block={{ type: 'audio', properties: { uuid: 'audio-uuid', captionFiles } }} />);
    expect(screen.getByText('Your browser does not support the audio tag').tagName).toBe('VIDEO');
  });

  it("turns on the captions in the student's language, and no others", () => {
    vi.mocked(useMediaFile).mockReturnValue({} as ReturnType<typeof useMediaFile>);
    const captionFiles = [
      { language: 'fr', uuid: 'french-uuid' },
      { language: 'en', uuid: 'english-uuid' },
    ];
    const { container, rerender } = render(
      <LessonContentBlock block={{ type: 'video', properties: { uuid: 'video-uuid', captionFiles } }} />,
    );
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const tracks = () => Array.from(container.querySelectorAll('track')).map((track) => [track.srclang, track.default]);
    expect(tracks()).toEqual([
      ['fr', false],
      ['en', true],
    ]);

    rerender(
      <LessonContentBlock
        block={{ type: 'video', properties: { uuid: 'video-uuid', captionFiles: [captionFiles[0]] } }}
      />,
    );
    expect(tracks()).toEqual([['fr', false]]);
  });

  it("names a player by its caption, in the caption's language, while its own text stays in the page's", () => {
    vi.mocked(useMediaFile).mockReturnValue({} as ReturnType<typeof useMediaFile>);
    render(
      <LessonContentBlock
        block={{ type: 'video', properties: { uuid: 'video-uuid', caption: { fr: 'Lavage des mains' } } }}
      />,
    );

    const player = screen.getByText('Your browser does not support the video tag');
    expect(player).toHaveAccessibleName('Lavage des mains');
    expect(player).not.toHaveAttribute('lang');
    expect(screen.getByText('Lavage des mains')).toHaveAttribute('lang', 'fr');
  });

  it('offers to open a file in a new tab or download it, under its title', () => {
    vi.mocked(useMediaFile).mockReturnValue({ filename: 'guide.pdf', size: 2400000 } as ReturnType<
      typeof useMediaFile
    >);
    const block = {
      type: 'file',
      properties: { uuid: 'file-uuid', title: { en: 'Registration guide' } },
    } as ContentBlock;
    render(<LessonContentBlock block={block} />);

    expect(screen.getByText('Registration guide')).toBeInTheDocument();
    expect(screen.queryByText('guide.pdf')).not.toBeInTheDocument();
    expect(screen.getByText('2.4 MB')).toBeInTheDocument();
    const open = screen.getByRole('link', { name: 'Open {{name}} in a new tab' });
    expect(open).toHaveAttribute('href', expect.stringMatching(/\/training\/media\/file-uuid$/));
    expect(open).toHaveAttribute('target', '_blank');
    expect(open).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(screen.getByRole('button', { name: /^Download/ })).toBeInTheDocument();
  });

  it('says when a file cannot be downloaded instead of opening the error in place of the lesson', async () => {
    const user = userEvent.setup();
    vi.mocked(useMediaFile).mockReturnValue({ filename: 'guide.pdf' } as ReturnType<typeof useMediaFile>);
    vi.mocked(openmrsFetch).mockRejectedValue(new Error('Unauthorized'));
    render(<LessonContentBlock block={{ type: 'file', properties: { uuid: 'file-uuid' } }} />);

    await user.click(screen.getByRole('button', { name: /^Download/ }));

    expect(openmrsFetch).toHaveBeenCalledWith('/ws/rest/v1/training/media/file-uuid?download=true', expect.anything());
    expect(showSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'error', title: '{{name}} could not be downloaded' }),
    );
  });

  it('names a file without a title by its file name', () => {
    vi.mocked(useMediaFile).mockReturnValue({ filename: 'guide.pdf' } as ReturnType<typeof useMediaFile>);
    render(<LessonContentBlock block={{ type: 'file', properties: { uuid: 'file-uuid' } }} />);

    expect(screen.getByText('guide.pdf')).toBeInTheDocument();
  });
});
