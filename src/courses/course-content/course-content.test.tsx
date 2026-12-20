import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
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
}));
vi.mock('../../resources/exercise.resource', () => ({ useExercise: vi.fn() }));
vi.mock('../../resources/attempt.resource', () => ({
  startExerciseAttempt: vi.fn(),
  submitExerciseAttempt: vi.fn(),
  useExerciseAttempts: vi.fn(),
}));

const modules = [
  { uuid: 'm0', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e0', name: 'Quiz' }, required: true },
] as Array<CourseModule>;

function showContent(exerciseUuid: string) {
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Course', modules } as CourseStructure,
    isLoading: false,
    error: undefined,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'enrollment-uuid', progressPercentage: 0 },
    completedModuleUuids: new Set(),
    startedModuleUuids: new Set(),
    mutate: vi.fn(),
    isLoading: false,
    error: undefined,
  } as unknown as ReturnType<typeof useEnrollment>);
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
  render(
    <MemoryRouter initialEntries={[`/courses/course-uuid/exercise/${exerciseUuid}`]}>
      <Routes>
        <Route path="/courses/:courseUuid/:contentType/:contentUuid" element={<CourseContent />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CourseContent', () => {
  it('shows an exercise of the course', () => {
    showContent('e0');

    expect(screen.getByRole('button', { name: 'Start exercise' })).toBeInTheDocument();
  });

  it('reports an exercise that is not part of the course instead of showing it', () => {
    showContent('not-in-the-course');

    expect(screen.getByText('Exercise not found')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start exercise' })).not.toBeInTheDocument();
    expect(startModule).not.toHaveBeenCalled();
  });
});
