import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { addModule, saveLesson, useEditableCourse, useEditableLesson } from '../authoring.resource';
import LessonEditor from './lesson-editor.component';

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: () => ({ courseUuid: 'c1', lessonUuid: 'new' }),
}));

vi.mock('../authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../authoring.resource')>()),
  addModule: vi.fn(),
  saveLesson: vi.fn(),
  useEditableCourse: vi.fn(),
  useEditableLesson: vi.fn(),
}));

describe('LessonEditor', () => {
  it('adds the module of a new lesson only once when saving is retried', async () => {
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

    await userEvent.type(screen.getByLabelText('Name'), 'Why it matters');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveLesson).toHaveBeenCalledTimes(2);
    expect(addModule).toHaveBeenCalledTimes(1);
  });

  it('previews the lesson as it is in the editor, before it is saved', async () => {
    vi.mocked(useEditableLesson).mockReturnValue({ lesson: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <LessonEditor />
      </MemoryRouter>,
    );

    await userEvent.type(screen.getByLabelText('Name'), 'Why it matters');
    // The framework mock's icons add their names to the button's.
    await userEvent.click(screen.getByRole('button', { name: /^Preview/ }));

    expect(screen.getByRole('heading', { level: 1, name: 'Why it matters' })).toBeInTheDocument();
    expect(saveLesson).not.toHaveBeenCalled();
  });
});
