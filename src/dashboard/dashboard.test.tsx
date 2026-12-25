import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { useUserAnalytics } from '../resources/analytics.resource';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { type CourseDetail, type CourseEnrollment, type CourseModule, type CourseStructure } from '../types';
import { getCoursesToContinue } from './continue-learning.component';
import Dashboard from './dashboard.component';

vi.mock('../resources/analytics.resource', () => ({ useUserAnalytics: vi.fn() }));
vi.mock('../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../resources/enrollment.resource', () => ({
  useEnrollment: vi.fn(),
  useEnrollments: () => ({ enrollments: [] }),
}));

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

  it('shows a course the student did not pass, with how to take it again, instead of saying all are completed', async () => {
    const user = userEvent.setup();
    const notPassed = { ...courseDetails[0], courseUuid: 'failed', passed: false };
    vi.mocked(useUserAnalytics).mockReturnValue({
      userAnalytics: {
        totalCoursesEnrolled: 1,
        coursesCompleted: 0,
        coursesNotPassed: 1,
        coursesInProgress: 0,
        courseDetails: [notPassed],
      },
      isLoading: false,
    } as ReturnType<typeof useUserAnalytics>);
    vi.mocked(useCourseStructure).mockReturnValue({
      courseStructure: { name: 'Course failed', modules } as CourseStructure,
      isLoading: false,
    } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: {
        uuid: 'n',
        progressPercentage: 100,
        dateCompleted: '2026-12-10T10:00:00.000+0000',
        score: 50,
        passMark: 80,
        passed: false,
      } as CourseEnrollment,
      completedModuleUuids: new Set(['m0', 'm1']),
      startedModuleUuids: new Set(['m0', 'm1']),
      isLoading: false,
    } as ReturnType<typeof useEnrollment>);
    render(<Dashboard />);

    expect(screen.queryByText('You have completed all your courses')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Course failed' })).toBeInTheDocument();
    expect(screen.getByText(/Ask your supervisor to reset the course/)).toBeInTheDocument();
    // Said once in the table of courses, by the tag beside the progress.
    expect(screen.getAllByText('Not passed')).toHaveLength(1);
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    const tiles = screen.getAllByRole('term').map((term, index) => `${term.textContent}=${values[index]}`);
    expect(tiles).toEqual([
      'Total courses enrolled=1',
      'Courses completed=0',
      'Courses passed=0',
      'Courses not passed=1',
      'Courses in progress=0',
    ]);

    await user.click(screen.getByRole('button', { name: /^View course/ }));
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringMatching(/\/training\/courses\/failed$/) });
  });
});

describe('getCoursesToContinue', () => {
  it('puts the course due soonest first, then the one opened last', () => {
    const due = (courseUuid: string, dateDue: string) => ({
      ...courseDetails[1],
      courseUuid,
      dateDue,
    });
    const details = [
      ...courseDetails,
      due('dueLater', '2027-01-10'),
      due('overdue', '2026-12-01'),
    ] as Array<CourseDetail>;

    expect(getCoursesToContinue(details)).toEqual(['overdue', 'dueLater', 'latest', 'older']);
  });

  it('leaves out the test enrollments of an author trying a draft', () => {
    const details = [
      ...courseDetails,
      { ...courseDetails[0], courseUuid: 'draft', passed: false, test: true },
      { ...courseDetails[1], courseUuid: 'draftInProgress', test: true },
    ] as Array<CourseDetail>;

    expect(getCoursesToContinue(details)).toEqual(['latest', 'older']);
  });

  it('puts the courses not passed after those in progress, and leaves out those passed', () => {
    const notPassed = (courseUuid: string, dateCompleted: string) => ({
      ...courseDetails[0],
      courseUuid,
      dateCompleted: Date.parse(dateCompleted),
      passed: false,
    });
    const details = [
      notPassed('failedEarlier', '2026-12-01T10:00:00.000+0000'),
      { ...courseDetails[0], passed: true },
      notPassed('failedLater', '2026-12-08T10:00:00.000+0000'),
      ...courseDetails.slice(1),
    ] as Array<CourseDetail>;

    expect(getCoursesToContinue(details)).toEqual(['latest', 'older', 'failedLater', 'failedEarlier']);
  });

  it('offers a course to take again only while the student can, not once they renewed it in a later revision', () => {
    const expired = { ...courseDetails[0], dateExpires: '2026-12-10' };
    const details = [
      { ...expired, courseUuid: 'renewed', canRetake: false },
      { ...expired, courseUuid: 'expired', canRetake: true },
    ] as Array<CourseDetail>;

    expect(getCoursesToContinue(details)).toEqual(['expired']);
  });

  it('does not tell a manager whose only course is a test enrollment that they completed all their courses', () => {
    vi.mocked(useUserAnalytics).mockReturnValue({
      userAnalytics: {
        totalCoursesEnrolled: 1,
        coursesCompleted: 0,
        coursesInProgress: 1,
        courseDetails: [{ ...courseDetails[1], test: true }],
      },
      isLoading: false,
    } as ReturnType<typeof useUserAnalytics>);
    render(<Dashboard />);

    expect(screen.getByRole('heading', { name: 'You are not enrolled in a course yet' })).toBeInTheDocument();
  });

  it('counts the courses passed by the rule of the table, and those in progress as the server does', () => {
    vi.mocked(useUserAnalytics).mockReturnValue({
      userAnalytics: {
        totalCoursesEnrolled: 4,
        coursesCompleted: 2,
        coursesInProgress: 1,
        // A completed course without a pass mark, which the table shows neither as passed nor not.
        courseDetails: [
          ...courseDetails.map((detail) => ({ ...detail, passed: null })),
          { ...courseDetails[0], courseUuid: 'passed', passed: true },
        ],
      },
      isLoading: false,
    } as ReturnType<typeof useUserAnalytics>);
    vi.mocked(useCourseStructure).mockReturnValue({ isLoading: false } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({ isLoading: false } as ReturnType<typeof useEnrollment>);
    render(<Dashboard />);

    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    const tiles = screen.getAllByRole('term').map((term, index) => `${term.textContent}=${values[index]}`);
    expect(tiles).toEqual([
      'Total courses enrolled=4',
      'Courses completed=2',
      'Courses passed=1',
      'Courses in progress=1',
    ]);
  });
});
