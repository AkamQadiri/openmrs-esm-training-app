import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { useExerciseAttempts } from '../../resources/attempt.resource';
import { useCourseStructure } from '../../resources/course.resource';
import { startModule, useEnrollment } from '../../resources/enrollment.resource';
import { useExercise } from '../../resources/exercise.resource';
import { type CourseModule, type CourseStructure } from '../../types';
import CourseContent from './course-content.component';

vi.mock('../../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../../resources/enrollment.resource', () => ({
  completeModule: vi.fn(),
  startModule: vi.fn(),
  useEnrollment: vi.fn(),
  useFirstTryResults: () => ({ firstTryResults: new Map(), mutate: vi.fn(), isLoading: false }),
}));
vi.mock('../../resources/exercise.resource', () => ({ useExercise: vi.fn() }));
vi.mock('../../resources/attempt.resource', () => ({
  startExerciseAttempt: vi.fn(),
  submitExerciseAttempt: vi.fn(),
  useExerciseAttempts: vi.fn(),
}));

const modules = [
  { uuid: 'm0', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e0' }, required: true },
  { uuid: 'm1', display: 'Final quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: true },
] as Array<CourseModule>;

function mockEnrollment(completedModuleUuids: Array<string>) {
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'enrollment-uuid', progressPercentage: 0 },
    completedModuleUuids: new Set(completedModuleUuids),
    startedModuleUuids: new Set(completedModuleUuids),
    mutate: vi.fn(),
    isLoading: false,
    error: undefined,
  } as unknown as ReturnType<typeof useEnrollment>);
}

const page = (exerciseUuid: string) => (
  <MemoryRouter initialEntries={[`/courses/course-uuid/exercise/${exerciseUuid}`]}>
    <Routes>
      <Route path="/courses/:courseUuid/:contentType/:contentUuid" element={<CourseContent />} />
    </Routes>
  </MemoryRouter>
);

function showContent(exerciseUuid: string, courseModules = modules) {
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Course', modules: courseModules } as CourseStructure,
    isLoading: false,
    error: undefined,
  } as ReturnType<typeof useCourseStructure>);
  mockEnrollment([]);
  vi.mocked(startModule).mockResolvedValue(undefined);
  vi.mocked(useExercise).mockReturnValue({
    exercise: {
      uuid: 'e0',
      name: 'Quiz',
      exerciseType: 'TRUE_FALSE',
      content: { statement: { en: 'Visits hold encounters' } },
    },
    isLoading: false,
  } as unknown as ReturnType<typeof useExercise>);
  vi.mocked(useExerciseAttempts).mockReturnValue({ attempts: [], isLoading: false } as ReturnType<
    typeof useExerciseAttempts
  >);
  return render(page(exerciseUuid));
}

describe('CourseContent', () => {
  it('shows an exercise of the course', () => {
    showContent('e0');

    expect(screen.getByRole('button', { name: 'Start exercise' })).toBeInTheDocument();
  });

  it('says that an optional exercise is optional, as the course overview does', () => {
    showContent('e0', [{ ...modules[0], required: false }, modules[1]]);

    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('does not call an exercise optional in a course without required modules, where every module counts', () => {
    showContent(
      'e0',
      modules.map((module) => ({ ...module, required: false })),
    );

    expect(screen.queryByText('Optional')).not.toBeInTheDocument();
  });

  it('reports an exercise that is not part of the course instead of showing it', () => {
    showContent('not-in-the-course');

    expect(screen.getByText('Exercise not found')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start exercise' })).not.toBeInTheDocument();
    expect(startModule).not.toHaveBeenCalled();
  });

  it('sends a student who opens a locked module to the module that holds it back', async () => {
    const user = userEvent.setup();
    showContent('e1');

    expect(screen.getByRole('heading', { name: 'Final quiz' })).toBeInTheDocument();
    expect(screen.getByText('This module opens once you finish {{module}}.')).toBeInTheDocument();
    expect(startModule).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Complete course' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /^Open/ }));
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/training/courses/course-uuid/exercise/e0') });
  });

  it('opens a locked module once the student completes the module that held it back', () => {
    const { rerender } = showContent('e1');
    expect(startModule).not.toHaveBeenCalled();

    mockEnrollment(['m0']);
    rerender(page('e1'));

    expect(startModule).toHaveBeenCalledWith('enrollment-uuid', 'm1');
    expect(screen.queryByText('This module opens once you finish {{module}}.')).not.toBeInTheDocument();
  });

  it('offers to try again when a module could not be opened, but not when it was refused', async () => {
    const user = userEvent.setup();
    vi.mocked(startModule).mockRejectedValueOnce(new Error('Failed to fetch'));
    showContent('e0');
    vi.mocked(startModule).mockRejectedValueOnce(new Error('Failed to fetch'));

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(startModule).toHaveBeenCalledTimes(2);

    vi.mocked(startModule).mockRejectedValueOnce({
      response: { status: 400 },
      responseBody: { error: { message: 'Finish the module before it first' } },
    });
    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Finish the module before it first')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This module could not be opened');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('tells the student that the first answer to a required exercise counts toward the score', () => {
    showContent('e0');

    expect(screen.getByText('Your first answer counts toward your score.')).toBeInTheDocument();
  });
});
