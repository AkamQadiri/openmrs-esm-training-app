import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { submitCourseFeedback, useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseStructure } from '../../types';
import CourseCompletion from './course-completion.component';

vi.mock('react-router-dom', () => ({ useParams: () => ({ courseUuid: 'course-uuid' }) }));
vi.mock('../../resources/course.resource', () => ({
  submitCourseFeedback: vi.fn(),
  useCourseFeedback: vi.fn(),
  useCourseStructure: vi.fn(),
}));
vi.mock('../../resources/enrollment.resource', () => ({ useEnrollment: vi.fn() }));

function mockCourse(dateCompleted?: string, result: Pick<CourseEnrollment, 'score' | 'passed'> = {}) {
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Registering patients', modules: [], passMark: 80 } as CourseStructure,
    isLoading: false,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'enrollment-uuid', dateCompleted, ...result } as CourseEnrollment,
    isLoading: false,
  } as ReturnType<typeof useEnrollment>);
  vi.mocked(useCourseFeedback).mockReturnValue({
    feedback: null,
    isLoading: false,
    mutate: vi.fn(),
  } as unknown as ReturnType<typeof useCourseFeedback>);
}

describe('CourseCompletion', () => {
  it('leads a student who completed the course to the certificate and the feedback form', () => {
    mockCourse('2026-12-01T10:00:00.000+0000');
    render(<CourseCompletion />);

    expect(screen.getByRole('button', { name: 'View certificate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit feedback' })).toBeDisabled();
  });

  it('tells a student below the pass mark that a reset lets them try again, without the certificate', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { score: 50, passed: false });
    render(<CourseCompletion />);

    expect(screen.getByRole('heading', { name: 'Course not passed' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Course completed' })).not.toBeInTheDocument();
    expect(screen.getByText(/below the pass mark/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View certificate' })).not.toBeInTheDocument();
  });

  it('sends the student to their dashboard after they give feedback', async () => {
    const user = userEvent.setup();
    vi.mocked(submitCourseFeedback).mockResolvedValue(undefined);
    mockCourse('2026-12-01T10:00:00.000+0000');
    render(<CourseCompletion />);

    for (const rating of ['Clarity rating', 'Difficulty rating', 'Usefulness rating', 'Overall rating']) {
      await user.click(within(screen.getByRole('group', { name: rating })).getByRole('radio', { name: '4' }));
    }
    await user.click(screen.getByRole('button', { name: 'Submit feedback' }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/spa/training/dashboard' }));
  });
});
