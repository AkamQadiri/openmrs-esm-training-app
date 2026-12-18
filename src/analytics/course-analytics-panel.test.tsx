import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCourseAnalytics, useCourseStudents } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { type CourseAnalytics } from '../types';
import CourseAnalyticsPanel from './course-analytics-panel.component';

// The framework mock has no formatDuration.
vi.mock('@openmrs/esm-framework', async (importOriginal) => ({
  ...(await importOriginal()),
  formatDuration: vi.fn(),
}));
vi.mock('../resources/analytics.resource', () => ({ useCourseAnalytics: vi.fn(), useCourseStudents: vi.fn() }));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));

const courseAnalytics: CourseAnalytics = {
  totalEnrollments: 5,
  inProgressEnrollments: 5,
  completedEnrollments: 0,
  completionRate: 45.24,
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

function showPanel() {
  vi.mocked(useAllCourses).mockReturnValue({
    courses: [{ uuid: 'course-uuid', name: 'Registering patients' }],
    isLoading: false,
  } as ReturnType<typeof useAllCourses>);
  vi.mocked(useCourseAnalytics).mockReturnValue({ courseAnalytics, isLoading: false } as ReturnType<
    typeof useCourseAnalytics
  >);
  vi.mocked(useCourseStudents).mockReturnValue({
    students: [
      {
        uuid: 'enrollment-uuid',
        user: { uuid: 'user-uuid', display: 'nadia', person: { display: 'Nadia Rahman' } },
        progressPercentage: 85,
        enrolledAt: '2025-02-01T10:00:00.000+0000',
      },
    ],
    isLoading: false,
  } as ReturnType<typeof useCourseStudents>);
  render(<CourseAnalyticsPanel />);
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

  it('lists the students with their progress', () => {
    showPanel();

    const student = screen.getByRole('row', { name: /Nadia Rahman/ });
    expect(within(student).getByRole('progressbar')).toHaveValue(85);
  });

  it('shows percentages to one decimal and ratings out of five', () => {
    showPanel();

    expect(screen.getByText('45.2%')).toBeInTheDocument();
    expect(screen.getByText('5.0 / 5')).toBeInTheDocument();
  });
});
