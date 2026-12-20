import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { useUserAnalytics } from '../resources/analytics.resource';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { type CourseDetail, type CourseEnrollment, type CourseModule, type CourseStructure } from '../types';
import { getCoursesInProgress } from './continue-learning.component';
import Dashboard from './dashboard.component';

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

function mockCourses(emptyCourseUuids: Array<string>) {
  vi.mocked(useUserAnalytics).mockReturnValue({
    userAnalytics: { totalCoursesEnrolled: 3, coursesCompleted: 1, coursesInProgress: 2, courseDetails },
    isLoading: false,
  } as ReturnType<typeof useUserAnalytics>);
  vi.mocked(useCourseStructure).mockImplementation(
    (courseUuid) =>
      ({
        courseStructure: {
          name: `Course ${courseUuid}`,
          modules: emptyCourseUuids.includes(courseUuid) ? [] : modules,
        } as CourseStructure,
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

function showDashboard(emptyCourseUuids: Array<string> = []) {
  mockCourses(emptyCourseUuids);
  render(<Dashboard />);
}

describe('Dashboard', () => {
  it('continues the course in progress the student opened last, at the module they opened last', async () => {
    const user = userEvent.setup();
    showDashboard();

    expect(screen.getByRole('heading', { name: 'Course latest' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Continue course/ }));
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/training/courses/latest/exercise/e1') });
  });

  it('continues the next course in progress when the latest has no modules', () => {
    showDashboard(['latest']);

    expect(screen.getByRole('heading', { name: 'Course older' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Course latest' })).not.toBeInTheDocument();
  });

  it('sends a student who is enrolled in no course to the catalog', async () => {
    const user = userEvent.setup();
    vi.mocked(useUserAnalytics).mockReturnValue({
      userAnalytics: { totalCoursesEnrolled: 0, coursesCompleted: 0, coursesInProgress: 0, courseDetails: [] },
      isLoading: false,
    } as ReturnType<typeof useUserAnalytics>);
    vi.mocked(useCourseStructure).mockReturnValue({ isLoading: false } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({ isLoading: false } as ReturnType<typeof useEnrollment>);
    render(<Dashboard />);

    await user.click(screen.getByRole('button', { name: /^Browse courses/ }));

    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/training/courses') });
  });

  it('points a student who completed all their courses to the catalog', () => {
    vi.mocked(useUserAnalytics).mockReturnValue({
      userAnalytics: {
        totalCoursesEnrolled: 1,
        coursesCompleted: 1,
        coursesInProgress: 0,
        courseDetails: [courseDetails[0]],
      },
      isLoading: false,
    } as ReturnType<typeof useUserAnalytics>);
    vi.mocked(useCourseStructure).mockReturnValue({ isLoading: false } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({ isLoading: false } as ReturnType<typeof useEnrollment>);
    render(<Dashboard />);

    expect(screen.getByRole('heading', { name: 'You have completed all your courses' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Browse courses/ })).toBeInTheDocument();
  });
});

describe('getCoursesInProgress', () => {
  it('puts the course due soonest first, then the one opened last', () => {
    const due = (courseUuid: string, dateDue: string) => ({
      ...courseDetails[1],
      courseUuid,
      dateDue: Date.parse(dateDue),
    });
    const details = [
      ...courseDetails,
      due('dueLater', '2027-01-10T23:59:59.000+0000'),
      due('overdue', '2026-12-01T23:59:59.000+0000'),
    ] as Array<CourseDetail>;

    expect(getCoursesInProgress(details)).toEqual(['overdue', 'dueLater', 'latest', 'older']);
  });
});
