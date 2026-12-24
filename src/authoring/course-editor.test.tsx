import React from 'react';
import { MemoryRouter, useParams } from 'react-router-dom';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal, showSnackbar } from '@openmrs/esm-framework';
import { type EditableCourse, saveCourse, useEditableCourse } from './authoring.resource';
import CourseEditor from './course-editor.component';

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: vi.fn(),
}));

vi.mock('../resources/analytics.resource', () => ({ useCourseEnrollmentCount: () => ({ count: undefined }) }));

vi.mock('./authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./authoring.resource')>()),
  useEditableCourse: vi.fn(),
  saveCourse: vi.fn(),
}));

function renderEditor(course: EditableCourse | undefined) {
  vi.mocked(useParams).mockReturnValue(course ? { courseUuid: course.uuid } : {});
  vi.mocked(useEditableCourse).mockReturnValue({ course, mutate: vi.fn() } as never);
  const editor = () => (
    <MemoryRouter>
      <CourseEditor />
    </MemoryRouter>
  );
  const { rerender } = render(editor());
  return {
    /** Shows the course as the server gives it again, after a module was added or removed. */
    reload: (reloaded: EditableCourse, error?: Error) => {
      vi.mocked(useEditableCourse).mockReturnValue({ course: reloaded, error, mutate: vi.fn() } as never);
      rerender(editor());
    },
  };
}

const lessonModule = {
  uuid: 'm1',
  display: 'Why it matters',
  moduleType: 'LESSON' as const,
  sortWeight: 0,
  required: true,
  lesson: { uuid: 'l1' },
};

describe('CourseEditor', () => {
  it('does not offer to publish a new course', () => {
    renderEditor(undefined);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('does not offer to publish a saved course without modules', () => {
    renderEditor({ uuid: 'c1', names: { en: 'Registration' }, modules: [] });
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('lets a published course without modules be unpublished', () => {
    renderEditor({ uuid: 'c1', names: { en: 'Registration' }, published: true, modules: [] });
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('keeps the toggle that was switched on when the last module is removed, so that it can be switched off', async () => {
    const user = userEvent.setup();
    const course = { uuid: 'c1', names: { en: 'Registration' }, modules: [lessonModule] };
    const { reload } = renderEditor(course);
    await user.click(screen.getByRole('switch'));

    reload({ ...course, modules: [] });

    expect(screen.getByRole('switch')).toBeChecked();
  });

  it('offers to publish a saved course with modules', () => {
    renderEditor({
      uuid: 'c1',
      names: { en: 'Registration' },
      modules: [
        {
          uuid: 'm1',
          display: 'Why it matters',
          moduleType: 'LESSON',
          sortWeight: 0,
          required: true,
          lesson: { uuid: 'l1' },
        },
      ],
    });
    expect(screen.getByRole('switch')).toBeInTheDocument();
  });

  it('asks before saving a course as unpublished, and saves once that is confirmed', async () => {
    const user = userEvent.setup();
    vi.mocked(saveCourse).mockResolvedValue({ data: { uuid: 'c1', version: 1 } } as never);
    renderEditor({ uuid: 'c1', names: { en: 'Registration' }, published: true, modules: [lessonModule] });

    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(saveCourse).not.toHaveBeenCalled();
    const [, props, onClose] = vi.mocked(showModal).mock.calls[0];
    onClose();
    expect(props).toMatchObject({ title: 'Unpublish this course?', confirmLabel: 'Unpublish' });
    (props as { onConfirm: () => void }).onConfirm();
    expect(saveCourse).toHaveBeenCalledWith(expect.objectContaining({ published: false }), expect.anything());
  });

  it('saves again from the version that the last save made', async () => {
    const user = userEvent.setup();
    vi.mocked(saveCourse).mockResolvedValue({ data: { uuid: 'c1', version: 4 } } as never);
    renderEditor({ uuid: 'c1', version: 3, names: { en: 'Registration' }, modules: [] });

    await user.type(screen.getByLabelText('Name'), ' 1');
    await user.click(screen.getByRole('button', { name: /save/i }));
    await user.type(screen.getByLabelText('Name'), '2');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(vi.mocked(saveCourse).mock.calls.map(([course]) => course.version)).toEqual([3, 4]);
  });

  it('keeps what was saved when the course cannot be loaded again', async () => {
    const user = userEvent.setup();
    const course = { uuid: 'c1', version: 3, names: { en: 'Registration' }, modules: [] };
    vi.mocked(saveCourse).mockResolvedValue({ data: { uuid: 'c1', version: 4 } } as never);
    renderEditor(course);
    // SWR gives the copy it has when a request fails.
    vi.mocked(useEditableCourse).mockReturnValue({
      course,
      mutate: vi.fn().mockResolvedValue({ data: course }),
    } as never);

    await user.type(screen.getByLabelText('Name'), ' 1');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(screen.getByLabelText('Name')).toHaveValue('Registration 1');
    await user.type(screen.getByLabelText('Name'), '2');
    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(saveCourse).toHaveBeenLastCalledWith(
      expect.objectContaining({ version: 4, names: { en: 'Registration 12' } }),
      expect.objectContaining({ version: 4, names: { en: 'Registration 1' } }),
    );
  });

  it('takes no changes while saving, which the save would not have', async () => {
    const user = userEvent.setup();
    let finishSave: (response: unknown) => void;
    vi.mocked(saveCourse).mockImplementationOnce(() => new Promise((resolve) => (finishSave = resolve as never)));
    renderEditor(undefined);

    await user.type(screen.getByLabelText('Name'), 'Registration');
    await user.click(screen.getByRole('button', { name: /save/i }));
    expect(screen.getByLabelText('Name')).toBeDisabled();

    await act(async () => finishSave({ data: { uuid: 'c1', version: 0 } }));
    expect(screen.getByLabelText('Name')).toBeEnabled();
  });

  it('says that nothing was saved when another dialog is open as the save is refused', async () => {
    const user = userEvent.setup();
    let refuseSave: (error: unknown) => void;
    vi.mocked(saveCourse).mockImplementationOnce(() => new Promise((_, reject) => (refuseSave = reject)));
    renderEditor({ uuid: 'c1', version: 3, names: { en: 'Registration' }, modules: [lessonModule] });

    await user.type(screen.getByLabelText('Name'), ' 1');
    await user.click(screen.getByRole('button', { name: /save/i }));
    await user.click(screen.getByRole('button', { name: /remove/i }));
    await act(async () => refuseSave({ response: { status: 409 } }));

    expect(showSnackbar).toHaveBeenCalledWith(expect.objectContaining({ title: 'The course could not be saved' }));
    vi.mocked(showModal).mock.lastCall[2]();
  });

  it('keeps the form when loading the course again fails', async () => {
    const user = userEvent.setup();
    const course = { uuid: 'c1', version: 3, names: { en: 'Registration' }, modules: [] };
    const { reload } = renderEditor(course);
    await user.type(screen.getByLabelText('Name'), ' 1');

    reload(course, new Error('offline'));

    expect(screen.getByLabelText('Name')).toHaveValue('Registration 1');
  });

  it('does not ask to publish a course that someone else unpublished meanwhile', async () => {
    const user = userEvent.setup();
    vi.mocked(saveCourse).mockResolvedValue({ data: { uuid: 'c1', version: 1 } } as never);
    const course = { uuid: 'c1', names: { en: 'Registration' }, published: true, modules: [lessonModule] };
    const { reload } = renderEditor(course);

    reload({ ...course, published: false });
    await user.type(screen.getByLabelText('Name'), ' 1');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(showModal).not.toHaveBeenCalled();
    expect(saveCourse).toHaveBeenCalledWith({ ...course, names: { en: 'Registration 1' } }, course);
  });
});
