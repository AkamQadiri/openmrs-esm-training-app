import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useUserAnalytics } from '../resources/analytics.resource';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule, type CourseStructure } from '../types';
import ContinueLearningWidget from './continue-learning-widget.component';

vi.mock('../resources/analytics.resource', () => ({ useUserAnalytics: vi.fn() }));
vi.mock('../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../resources/enrollment.resource', () => ({ useEnrollment: vi.fn() }));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
  { uuid: 'm1', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: true },
] as Array<CourseModule>;

const courseDetails = [
  // Opened most recently, but finished.
  {
    courseUuid: 'done',
    courseName: 'Done',
    dateEnrolled: Date.parse('2026-11-01T10:00:00.000+0000'),
    dateLastAccessed: Date.parse('2026-12-10T10:00:00.000+0000'),
    dateCompleted: Date.parse('2026-12-10T10:00:00.000+0000'),
    progressPercentage: 100,
  },
  {
    courseUuid: 'older',
    courseName: 'Older',
    dateEnrolled: Date.parse('2026-11-01T10:00:00.000+0000'),
    dateLastAccessed: Date.parse('2026-12-01T10:00:00.000+0000'),
    progressPercentage: 20,
  },
  // Never opened, so it counts from when the student enrolled.
  {
    courseUuid: 'latest',
    courseName: 'Latest',
    dateEnrolled: Date.parse('2026-12-05T10:00:00.000+0000'),
    progressPercentage: 0,
  },
];

function mockCourses(details = courseDetails) {
  vi.mocked(useUserAnalytics).mockReturnValue({
    userAnalytics: { totalCoursesEnrolled: 3, coursesCompleted: 1, coursesInProgress: 2, courseDetails: details },
    isLoading: false,
  } as ReturnType<typeof useUserAnalytics>);
  vi.mocked(useCourseStructure).mockImplementation(
    (courseUuid) =>
      ({
        courseStructure: { name: `Course ${courseUuid}`, modules } as CourseStructure,
        isLoading: false,
      }) as ReturnType<typeof useCourseStructure>,
  );
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'n', progressPercentage: 50, lastAccessedModule: { uuid: 'm1' } } as CourseEnrollment,
    completedModuleUuids: new Set(['m0']),
    startedModuleUuids: new Set(['m0', 'm1']),
    isLoading: false,
  } as ReturnType<typeof useEnrollment>);
}

describe('ContinueLearningWidget', () => {
  it('shows the course to continue on the home page', () => {
    mockCourses();
    render(<ContinueLearningWidget />);

    expect(screen.getByRole('heading', { name: 'Course latest' })).toBeInTheDocument();
  });

  it('offers to start a course the student has not opened, rather than to continue it', () => {
    mockCourses();
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: { uuid: 'n', progressPercentage: 0 } as CourseEnrollment,
      completedModuleUuids: new Set(),
      startedModuleUuids: new Set(),
      isLoading: false,
    } as ReturnType<typeof useEnrollment>);
    render(<ContinueLearningWidget />);

    expect(screen.getByRole('button', { name: /Start course/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue course/ })).not.toBeInTheDocument();
  });

  it('shows nothing to a user with no course in progress', () => {
    mockCourses(courseDetails.slice(0, 1));
    const { container } = render(<ContinueLearningWidget />);

    expect(container).toBeEmptyDOMElement();
  });
});
