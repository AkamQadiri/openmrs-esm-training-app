import React from 'react';
import { MemoryRouter, useParams } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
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
    reload: (reloaded: EditableCourse) => {
      vi.mocked(useEditableCourse).mockReturnValue({ course: reloaded, mutate: vi.fn() } as never);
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
    vi.mocked(saveCourse).mockResolvedValue({ data: { uuid: 'c1' } } as never);
    renderEditor({ uuid: 'c1', names: { en: 'Registration' }, published: true, modules: [lessonModule] });

    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(saveCourse).not.toHaveBeenCalled();
    const [, props] = vi.mocked(showModal).mock.calls[0];
    expect(props).toMatchObject({ title: 'Unpublish this course?', confirmLabel: 'Unpublish' });
    (props as { onConfirm: () => void }).onConfirm();
    expect(saveCourse).toHaveBeenCalledWith(expect.objectContaining({ published: false }));
  });
});
