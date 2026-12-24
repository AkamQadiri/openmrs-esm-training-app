import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { submitCourseFeedback, useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment, useFirstTryResults } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseStructure } from '../../types';
import CourseCompletion from './course-completion.component';

vi.mock('react-router-dom', () => ({ useParams: () => ({ courseUuid: 'course-uuid' }) }));
vi.mock('../../resources/course.resource', () => ({
  submitCourseFeedback: vi.fn(),
  useCourseFeedback: vi.fn(),
  useCourseStructure: vi.fn(),
}));
vi.mock('../../resources/enrollment.resource', () => ({ useEnrollment: vi.fn(), useFirstTryResults: vi.fn() }));

function mockCourse(
  dateCompleted?: string,
  result: Pick<CourseEnrollment, 'score' | 'passed'> = {},
  modules: CourseStructure['modules'] = [],
  firstTryResults = new Map<string, boolean>(),
  unscoredModuleUuids = new Set<string>(),
) {
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Registering patients', modules, passMark: 80 } as CourseStructure,
    isLoading: false,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'enrollment-uuid', dateCompleted, ...result } as CourseEnrollment,
    unscoredModuleUuids,
    isLoading: false,
  } as unknown as ReturnType<typeof useEnrollment>);
  vi.mocked(useFirstTryResults).mockReturnValue({ firstTryResults, isLoading: false } as unknown as ReturnType<
    typeof useFirstTryResults
  >);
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

  it('marks the first answer to each exercise as right or wrong, and the ones the score left out', () => {
    mockCourse(
      '2026-12-01T10:00:00.000+0000',
      { score: 50 },
      [
        { uuid: 'm0', display: 'Reading', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
        { uuid: 'm1', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: true },
        { uuid: 'm2', display: 'Bonus', moduleType: 'EXERCISE', exercise: { uuid: 'e2' }, required: false },
      ] as CourseStructure['modules'],
      new Map([
        ['e1', false],
        ['e2', true],
      ]),
      new Set(['m2']),
    );
    render(<CourseCompletion />);

    const firstAnswers = within(screen.getByRole('region', { name: 'Your first answers' }));
    expect(
      firstAnswers.getByText('Your first answer to each required exercise counts toward your score.'),
    ).toBeVisible();
    const answers = firstAnswers.getAllByRole('listitem');
    expect(answers.map((answer) => answer.textContent)).toEqual(['QuizWrong', 'BonusRightNot in the score']);
  });

  it('does not call a course in progress completed', () => {
    mockCourse(undefined);
    render(<CourseCompletion />);

    expect(screen.getByRole('heading', { level: 1, name: 'Course not completed' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Course completed' })).not.toBeInTheDocument();
  });

  it('asks before the student leaves with feedback they have not sent', async () => {
    const user = userEvent.setup();
    mockCourse('2026-12-01T10:00:00.000+0000');
    render(<CourseCompletion />);
    const closeTab = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    expect(closeTab()).toBe(false);
    await user.type(screen.getByRole('textbox', { name: /Comments/ }), 'Clear');

    expect(closeTab()).toBe(true);
  });

  it('replaces the form when the student already gave feedback in another tab', async () => {
    const user = userEvent.setup();
    mockCourse('2026-12-01T10:00:00.000+0000');
    const { rerender } = render(<CourseCompletion />);
    const mutate = vi.fn(() => {
      vi.mocked(useCourseFeedback).mockReturnValue({ feedback: { clarityRating: 4 }, mutate } as never);
      rerender(<CourseCompletion />);
    });
    vi.mocked(useCourseFeedback).mockReturnValue({ feedback: null, mutate } as never);
    vi.mocked(submitCourseFeedback).mockRejectedValue(new Error('Already submitted'));

    for (const rating of ['Clarity rating', 'Difficulty rating', 'Usefulness rating', 'Overall rating']) {
      await user.click(within(screen.getByRole('group', { name: rating })).getByRole('radio', { name: '4' }));
    }
    await user.click(screen.getByRole('button', { name: 'Submit feedback' }));

    expect(await screen.findByText('You have already given feedback on this course')).toBeInTheDocument();
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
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
