import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule, type CourseStructure } from '../../types';
import CourseOverview from './course-overview.component';

vi.mock('../../resources/enrollment.resource', () => ({
  enrollInCourse: vi.fn(),
  useEnrollment: vi.fn(),
}));
vi.mock('../../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0', name: 'Basics' }, required: true },
  { uuid: 'm1', display: 'Extra', moduleType: 'EXERCISE', exercise: { uuid: 'e1', name: 'Extra' }, required: false },
  {
    uuid: 'm2',
    display: 'Quiz',
    moduleType: 'EXERCISE',
    exercise: { uuid: 'e2', name: 'Quiz', exerciseType: 'MULTIPLE_CHOICE' },
    required: true,
  },
  { uuid: 'm3', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l3', name: 'Wrap-up' }, required: true },
] as Array<CourseModule>;
const courseStructure = { name: 'Course', modules } as CourseStructure;
const enrollment = { uuid: 'enrollment-uuid', progressPercentage: 66 } as CourseEnrollment;

function showCourseOverview(
  completedModuleUuids: Array<string>,
  shownEnrollment = enrollment,
  startedModuleUuids = completedModuleUuids,
) {
  vi.mocked(useCourseStructure).mockReturnValue({ courseStructure, isLoading: false } as ReturnType<
    typeof useCourseStructure
  >);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: shownEnrollment,
    completedModuleUuids: new Set(completedModuleUuids),
    startedModuleUuids: new Set(startedModuleUuids),
    isLoading: false,
  } as ReturnType<typeof useEnrollment>);

  render(
    <MemoryRouter initialEntries={['/courses/course-uuid']}>
      <Routes>
        <Route path="/courses/:courseUuid" element={<CourseOverview />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CourseOverview', () => {
  it('shows each module as completed or locked by its own progress, not by the first incomplete module', () => {
    // The student finished the lesson and the required quiz, and skipped the optional exercise between them.
    showCourseOverview(['m0', 'm2']);

    expect(screen.getAllByLabelText('Completed')).toHaveLength(2);
    expect(screen.queryByLabelText('Locked')).not.toBeInTheDocument();
  });

  it('links each open module and tells why the others are locked', () => {
    showCourseOverview([]);

    expect(screen.getByRole('link', { name: 'Basics' })).toHaveAttribute(
      'href',
      expect.stringContaining('/training/courses/course-uuid/lesson/l0'),
    );
    expect(screen.queryByRole('link', { name: 'Quiz' })).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Locked')).toHaveLength(3);
    expect(screen.getByText('Modules open once you finish the required modules before them.')).toBeInTheDocument();
  });

  it('shows a completed module that a new required module locked again as locked only', () => {
    // The student finished the wrap-up before the modules before it were made required.
    showCourseOverview(['m3']);

    expect(screen.queryByLabelText('Completed')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Locked')).toHaveLength(3);
  });

  it('opens the module after a started lesson, as leaving the lesson completes it', () => {
    showCourseOverview([], enrollment, ['m0']);

    expect(screen.getByRole('link', { name: 'Extra' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Quiz' })).not.toBeInTheDocument();
  });

  it('marks optional modules', () => {
    showCourseOverview([]);

    expect(screen.getAllByText('Optional')).toHaveLength(1);
  });

  it('offers to review a completed course', () => {
    showCourseOverview(['m0', 'm1', 'm2', 'm3'], { ...enrollment, dateCompleted: '2026-12-18T10:00:00.000+0000' });

    expect(screen.getByRole('button', { name: 'Review course' })).toBeInTheDocument();
  });

  it('marks the module that Continue course opens and the modules started but not finished', () => {
    showCourseOverview(['m0'], { ...enrollment, lastAccessedModule: { uuid: 'm2' } } as CourseEnrollment, [
      'm0',
      'm1',
      'm2',
    ]);

    const quiz = screen.getAllByRole('listitem').find((item) => within(item).queryByRole('link', { name: 'Quiz' }));
    expect(within(quiz).getByText('Up next')).toBeInTheDocument();
    expect(within(quiz).getByText('Multiple choice')).toBeInTheDocument();
    expect(screen.getAllByText('Up next')).toHaveLength(1);
    expect(screen.getAllByLabelText('In progress')).toHaveLength(2);
  });
});
