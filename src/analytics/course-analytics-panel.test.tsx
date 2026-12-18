import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCourseAnalytics } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { type CourseAnalytics } from '../types';
import CourseAnalyticsPanel from './course-analytics-panel.component';

// The framework mock has no formatDuration.
vi.mock('@openmrs/esm-framework', async (importOriginal) => ({
  ...(await importOriginal()),
  formatDuration: vi.fn(),
}));
vi.mock('../resources/analytics.resource', () => ({ useCourseAnalytics: vi.fn() }));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));

const courseAnalytics: CourseAnalytics = {
  totalEnrollments: 5,
  activeEnrollments: 5,
  completedEnrollments: 0,
  averageProgress: 45.2,
  completionRate: 0,
  exerciseStatistics: [
    {
      exerciseName: 'Before registering',
      exerciseType: 'MULTIPLE_CHOICE',
      totalAttempts: 6,
      uniqueUsers: 4,
      successRate: 83.333,
      averageAttemptsPerUser: 1.5,
      averageTimeSpentMinutes: 0.1,
    },
    {
      exerciseName: 'Registration steps',
      exerciseType: 'ORDERING',
      totalAttempts: 0,
      uniqueUsers: 0,
      successRate: 0,
      averageAttemptsPerUser: 0,
      averageTimeSpentMinutes: 0,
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
  render(<CourseAnalyticsPanel />);
}

describe('CourseAnalyticsPanel', () => {
  it('shows no rates for an exercise nobody has attempted', () => {
    showPanel();

    const unattempted = screen.getByRole('row', { name: /Registration steps/ });
    expect(within(unattempted).queryByText('0%')).not.toBeInTheDocument();
    expect(within(unattempted).getAllByText('-')).toHaveLength(3);
    expect(within(screen.getByRole('row', { name: /Before registering/ })).getByText('83.3%')).toBeInTheDocument();
  });

  it('shows percentages to one decimal and ratings out of five', () => {
    showPanel();

    expect(screen.getByText('45.2%')).toBeInTheDocument();
    expect(screen.getByText('5.0 / 5')).toBeInTheDocument();
  });
});
