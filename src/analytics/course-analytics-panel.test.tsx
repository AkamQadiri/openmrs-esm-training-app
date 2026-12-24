import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useCourseAnalytics, useCourseStudents } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { type Course, type CourseAnalytics } from '../types';
import CourseAnalyticsPanel from './course-analytics-panel.component';

vi.mock('../resources/analytics.resource', () => ({
  useCourseAnalytics: vi.fn(),
  useCourseStudents: vi.fn(),
}));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));

const courseAnalytics: CourseAnalytics = {
  totalEnrollments: 5,
  inProgressEnrollments: 3,
  notStartedEnrollments: 2,
  completedEnrollments: 0,
  notPassedEnrollments: 0,
  completionRate: 45.24,
  assignedEnrollments: 0,
  overdueEnrollments: 0,
  moduleStatistics: [
    {
      moduleUuid: 'lesson-module',
      moduleType: 'LESSON',
      required: true,
      name: 'Why registration matters',
      studentsStarted: 5,
      studentsCompleted: 4,
    },
    {
      moduleUuid: 'answered-module',
      moduleType: 'EXERCISE',
      required: true,
      name: 'Before registering',
      exerciseType: 'MULTIPLE_CHOICE',
      studentsStarted: 4,
      studentsCompleted: 4,
      studentsAnswered: 4,
      firstTryPassRate: 83.333,
      averageAttempts: 1.5,
      medianTimeSpentMinutes: 0.1,
      answerDistribution: [
        { answer: 'a', label: 'Search for the patient', correct: true, count: 3 },
        { answer: 'b', label: 'Register at once', correct: false, count: 1 },
      ],
    },
    {
      moduleUuid: 'unanswered-module',
      moduleType: 'EXERCISE',
      required: false,
      name: 'Registration steps',
      exerciseType: 'ORDERING',
      studentsStarted: 1,
      studentsCompleted: 1,
      studentsAnswered: 0,
    },
  ],
  feedbackSummary: {
    totalResponses: 1,
    averageClarityRating: 5,
    averageDifficultyRating: 2,
    averageUsefulnessRating: 4,
    averageOverallRating: 4,
    comments: [],
  },
};

function mockAnalytics(
  courses: Array<Course> = [{ uuid: 'course-uuid', name: 'Registering patients', published: true }],
) {
  vi.mocked(useAllCourses).mockReturnValue({ courses, isLoading: false } as ReturnType<typeof useAllCourses>);
  vi.mocked(useCourseAnalytics).mockReturnValue({ courseAnalytics, isLoading: false } as ReturnType<
    typeof useCourseAnalytics
  >);
  vi.mocked(useCourseStudents).mockReturnValue({
    students: [
      {
        uuid: 'enrollment-uuid',
        user: { uuid: 'user-uuid', display: 'nadia', person: { display: 'Nadia Rahman' } },
        progressPercentage: 85,
        dateEnrolled: '2025-02-01T10:00:00.000+0000',
      },
    ],
    totalCount: 1,
    currentPage: 1,
    goTo: vi.fn(),
    isLoading: false,
  } as unknown as ReturnType<typeof useCourseStudents>);
}

function showPanel(onSelectStudent = vi.fn()) {
  mockAnalytics();
  render(<CourseAnalyticsPanel onSelectStudent={onSelectStudent} />);
  return onSelectStudent;
}

describe('CourseAnalyticsPanel', () => {
  it('shows no answer statistics for a lesson or an exercise nobody answered', () => {
    showPanel();

    expect(within(screen.getByRole('row', { name: /Why registration matters/ })).getAllByText('-')).toHaveLength(4);
    const unanswered = screen.getByRole('row', { name: /Registration steps/ });
    expect(within(unanswered).queryByText('0%')).not.toBeInTheDocument();
    expect(within(unanswered).getAllByText('-')).toHaveLength(3);
    expect(within(unanswered).getByText('Optional')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Before registering/ })).getByText('83.3%')).toBeInTheDocument();
  });

  it('shows how many students gave each answer on their first try, and which answer is correct', () => {
    showPanel();

    const answers = screen.getByRole('table', { name: 'Before registering' });
    expect(
      within(answers).getByRole('row', { name: /Search for the patient Correct answer 3 75%/ }),
    ).toBeInTheDocument();
    expect(within(answers).getByRole('row', { name: /Register at once 1 25%/ })).toBeInTheDocument();
  });

  it('lists the students with their progress', () => {
    showPanel();

    const student = screen.getByRole('row', { name: /Nadia Rahman/ });
    expect(within(student).getByRole('progressbar')).toHaveValue(85);
  });

  it('shows percentages to one decimal and ratings out of five', () => {
    showPanel();

    expect(screen.getByText('83.3%')).toBeInTheDocument();
    expect(screen.getAllByText('{{rating}} / 5')).not.toHaveLength(0);
  });

  it('searches the students of the course on the server', async () => {
    const user = userEvent.setup();
    showPanel();

    await user.type(screen.getByRole('searchbox', { name: 'Search students' }), 'nadia r');

    expect(useCourseStudents).toHaveBeenLastCalledWith('course-uuid', 'nadia r', 10);
  });

  it('offers the published courses first and the retired ones last, each with its status, and finds a course by its name', async () => {
    const user = userEvent.setup();
    mockAnalytics([
      { uuid: 'old', name: 'Registering patients v1', published: true, retired: true },
      { uuid: 'draft', name: 'Registering patients', published: false },
      { uuid: 'live', name: 'Registering patients', published: true },
      { uuid: 'forms', name: 'Designing forms', published: true },
    ]);
    render(<CourseAnalyticsPanel onSelectStudent={vi.fn()} />);
    expect(useCourseAnalytics).toHaveBeenLastCalledWith('live');

    const field = screen.getByRole('combobox', { name: 'Select course' });
    await user.click(field);
    const courseOptions = () => within(screen.getByRole('listbox', { name: 'Select course' })).getAllByRole('option');
    expect(courseOptions().map((option) => option.textContent)).toEqual([
      'Registering patientsPublished',
      'Designing formsPublished',
      'Registering patientsUnpublished',
      'Registering patients v1Retired',
    ]);

    await user.clear(field);
    await user.type(field, 'design');
    expect(courseOptions()).toHaveLength(1);
    await user.click(screen.getByRole('option', { name: /Designing forms/ }));
    expect(useCourseAnalytics).toHaveBeenLastCalledWith('forms');
  });

  it('finds a course by its name in another language than the one shown', async () => {
    const user = userEvent.setup();
    mockAnalytics([
      { uuid: 'forms', name: 'تصميم النماذج', names: { en: 'Designing forms', ar: 'تصميم النماذج' }, published: true },
      { uuid: 'vitals', name: 'العلامات الحيوية', names: { en: 'Vital signs' }, published: true },
    ]);
    render(<CourseAnalyticsPanel onSelectStudent={vi.fn()} />);

    const field = screen.getByRole('combobox', { name: 'Select course' });
    await user.clear(field);
    await user.type(field, 'design');

    expect(within(screen.getByRole('listbox', { name: 'Select course' })).getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: /تصميم النماذج/ })).toBeInTheDocument();
  });

  it('shows no course once the field is cleared', async () => {
    const user = userEvent.setup();
    showPanel();
    expect(screen.getByText('Why registration matters')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(useCourseAnalytics).toHaveBeenLastCalledWith(undefined);
    expect(screen.queryByRole('searchbox', { name: 'Search students' })).not.toBeInTheDocument();
  });
});
