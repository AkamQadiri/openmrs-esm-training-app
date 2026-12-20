import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate, showModal } from '@openmrs/esm-framework';
import { useMediaFile } from '../../resources/media.resource';
import { addModule, saveLesson, uploadMedia, useEditableCourse, useEditableLesson } from '../authoring.resource';
import LessonEditor from './lesson-editor.component';

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: () => ({ courseUuid: 'c1', lessonUuid: 'new' }),
}));

vi.mock('../authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../authoring.resource')>()),
  addModule: vi.fn(),
  saveLesson: vi.fn(),
  uploadMedia: vi.fn(),
  useEditableCourse: vi.fn(),
  useEditableLesson: vi.fn(),
}));

vi.mock('../../resources/media.resource', () => ({ useMediaFile: vi.fn() }));

describe('LessonEditor', () => {
  it('adds the module of a new lesson only once when saving is retried', async () => {
    const user = userEvent.setup();
    vi.mocked(saveLesson).mockResolvedValue({ data: { uuid: 'l1' } } as never);
    vi.mocked(addModule).mockResolvedValue(undefined as never);
    const reload = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    vi.mocked(useEditableLesson).mockReturnValue({ lesson: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: reload } as never);
    render(
      <MemoryRouter>
        <LessonEditor />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Name'), 'Why it matters');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveLesson).toHaveBeenCalledTimes(2);
    expect(addModule).toHaveBeenCalledTimes(1);
  });

  it('previews the lesson as it is in the editor, before it is saved', async () => {
    const user = userEvent.setup();
    vi.mocked(useEditableLesson).mockReturnValue({ lesson: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <LessonEditor />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Name'), 'Why it matters');
    // The framework mock's icons add their names to the button's.
    await user.click(screen.getByRole('button', { name: /^Preview/ }));

    expect(screen.getByRole('heading', { level: 1, name: 'Why it matters' })).toBeInTheDocument();
    expect(saveLesson).not.toHaveBeenCalled();
  });

  it('asks before leaving with unsaved changes, and not after saving them', async () => {
    const user = userEvent.setup();
    vi.mocked(saveLesson).mockResolvedValue({ data: { uuid: 'l1' } } as never);
    vi.mocked(addModule).mockResolvedValue(undefined as never);
    vi.mocked(useEditableLesson).mockReturnValue({ lesson: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    const leave = () =>
      window.dispatchEvent(
        new CustomEvent('single-spa:before-routing-event', {
          detail: { oldUrl: 'http://localhost/a', newUrl: 'http://localhost/b', cancelNavigation: vi.fn() },
        }),
      );
    render(
      <MemoryRouter>
        <LessonEditor />
      </MemoryRouter>,
    );

    leave();
    expect(showModal).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Name'), 'Why it matters');
    leave();
    expect(showModal).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(navigate).toHaveBeenCalled();
    leave();
    expect(showModal).toHaveBeenCalledTimes(1);
  });

  it('adds a PDF file with the uploaded file and its title', async () => {
    const user = userEvent.setup();
    vi.mocked(saveLesson).mockResolvedValue({ data: { uuid: 'l1' } } as never);
    vi.mocked(uploadMedia).mockResolvedValue('file-uuid');
    vi.mocked(useMediaFile).mockReturnValue({ filename: 'guide.pdf' } as ReturnType<typeof useMediaFile>);
    vi.mocked(useEditableLesson).mockReturnValue({
      lesson: { uuid: 'l1', names: { en: 'Forms' }, content: [] },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <LessonEditor />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /^Add block/ }));
    await user.click(screen.getByRole('menuitem', { name: 'PDF file' }));
    const fileInput = screen.getByLabelText('Upload file');
    expect(fileInput).toHaveAttribute('accept', 'application/pdf');
    await user.upload(fileInput, new File(['%PDF'], 'guide.pdf', { type: 'application/pdf' }));
    expect(await screen.findByText('guide.pdf')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Title (optional)'), 'Registration guide');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveLesson).toHaveBeenCalledWith(
      expect.objectContaining({
        content: [{ type: 'file', properties: { uuid: 'file-uuid', title: { en: 'Registration guide' } } }],
      }),
    );
  });
});
