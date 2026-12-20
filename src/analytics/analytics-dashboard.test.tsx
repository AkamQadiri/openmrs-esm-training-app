import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useCourseAnalytics, useCourseStudents, useUserAnalytics } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import AnalyticsDashboard from './analytics-dashboard.component';

vi.mock('../resources/analytics.resource', () => ({
  useCourseAnalytics: vi.fn(),
  useCourseStudents: vi.fn(),
  useUserAnalytics: vi.fn(),
  useStudentSearch: vi.fn(() => ({ students: [], isLoading: false })),
}));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));

describe('AnalyticsDashboard', () => {
  it('shows a student chosen in the students of a course in the user analytics', async () => {
    const user = userEvent.setup();
    vi.mocked(useAllCourses).mockReturnValue({
      courses: [{ uuid: 'course-uuid', name: 'Registering patients', published: true }],
      isLoading: false,
    } as ReturnType<typeof useAllCourses>);
    vi.mocked(useCourseAnalytics).mockReturnValue({ isLoading: true } as ReturnType<typeof useCourseAnalytics>);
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
    vi.mocked(useUserAnalytics).mockReturnValue({ isLoading: true } as ReturnType<typeof useUserAnalytics>);
    render(<AnalyticsDashboard />);

    await user.click(screen.getByRole('button', { name: 'Nadia Rahman' }));

    expect(screen.getByRole('tab', { name: 'User analytics' })).toHaveAttribute('aria-selected', 'true');
    expect(useUserAnalytics).toHaveBeenLastCalledWith('user-uuid');
    // The link the focus was on is hidden with its tab.
    expect(screen.getByRole('heading', { name: 'Analytics for {{name}}' })).toHaveFocus();
  });
});
