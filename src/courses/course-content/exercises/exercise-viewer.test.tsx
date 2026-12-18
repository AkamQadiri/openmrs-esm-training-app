import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startExerciseAttempt, submitExerciseAttempt, useExerciseAttempts } from '../../../resources/attempt.resource';
import { useExercise } from '../../../resources/exercise.resource';
import { type CourseEnrollment, type Exercise, type ExerciseAttempt } from '../../../types';
import ExerciseViewer from './exercise-viewer.component';

vi.mock('../../../resources/exercise.resource', () => ({ useExercise: vi.fn() }));
vi.mock('../../../resources/attempt.resource', () => ({
  startExerciseAttempt: vi.fn(),
  submitExerciseAttempt: vi.fn(),
  useExerciseAttempts: vi.fn(),
}));

const mockUseExercise = vi.mocked(useExercise);
const mockStartExerciseAttempt = vi.mocked(startExerciseAttempt);
const mockSubmitExerciseAttempt = vi.mocked(submitExerciseAttempt);
const mockUseExerciseAttempts = vi.mocked(useExerciseAttempts);

const exercise: Exercise = {
  uuid: 'exercise-uuid',
  name: 'Open source',
  exerciseType: 'TRUE_FALSE',
  content: {
    statement: { en: 'OpenMRS is open source.' },
    hint: { en: 'Check the license.' },
  },
};

const enrollment = { uuid: 'enrollment-uuid' } as CourseEnrollment;

/** The attempts the server has saved, latest first. */
let savedAttempts: Array<ExerciseAttempt>;

function attempt(fields: Partial<ExerciseAttempt>) {
  return {
    uuid: 'attempt-uuid',
    exercise: { uuid: exercise.uuid },
    status: 'IN_PROGRESS',
    ...fields,
  } as ExerciseAttempt;
}

/** Makes the next submission grade the open attempt with these fields. */
function gradeNextSubmission(fields: Partial<ExerciseAttempt>) {
  mockSubmitExerciseAttempt.mockImplementation(async () => {
    const graded = attempt({ status: 'COMPLETED', ...fields });
    savedAttempts = [graded, ...savedAttempts.filter((saved) => saved.uuid !== graded.uuid)];
    return { data: graded } as Awaited<ReturnType<typeof submitExerciseAttempt>>;
  });
}

function showExerciseViewer(mutateEnrollment = vi.fn()) {
  render(<ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={mutateEnrollment} />);
  return mutateEnrollment;
}

describe('ExerciseViewer', () => {
  beforeEach(() => {
    mockUseExercise.mockReturnValue({ exercise, isLoading: false } as ReturnType<typeof useExercise>);
    savedAttempts = [];
    mockUseExerciseAttempts.mockImplementation(
      () =>
        ({ attempts: savedAttempts, mutate: vi.fn(), isLoading: false }) as unknown as ReturnType<
          typeof useExerciseAttempts
        >,
    );
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({}), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
  });

  it('starts an attempt, submits the answer and refreshes the enrollment when it is correct', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: true, allowRetry: false, feedback: 'Well done' });
    const mutateEnrollment = showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    expect(mockStartExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'exercise-uuid');

    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(submit);

    expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', { answer: true });
    expect(mutateEnrollment).toHaveBeenCalled();
    expect(screen.getByText('Well done')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByText('No attempts left')).not.toBeInTheDocument();
  });

  it('starts the answer over when the exercise changes while it is open', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );
    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'True' }));
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();

    // An author edits the exercise, and the student's page loads the new version.
    const edited = { ...exercise, content: { ...exercise.content, statement: { en: 'OpenMRS is free.' } } } as Exercise;
    mockUseExercise.mockReturnValue({ exercise: edited, isLoading: false } as ReturnType<typeof useExercise>);
    rerender(<ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />);

    expect(screen.getByRole('radio', { name: 'True' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('keeps the answer from changing while it is submitted', async () => {
    const user = userEvent.setup();
    mockSubmitExerciseAttempt.mockReturnValue(new Promise(() => {}));
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));

    expect(screen.getByRole('radio', { name: 'True' })).toBeChecked();
  });

  it('shows the feedback and hint after a wrong answer and lets the learner retry', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, allowRetry: true, feedback: 'Not quite' });
    const mutateEnrollment = showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(mutateEnrollment).not.toHaveBeenCalled();
    expect(screen.getByText('Not quite')).toBeInTheDocument();
    expect(screen.getByText('Check the license.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry exercise' })).toBeInTheDocument();
    expect(screen.queryByText('No attempts left')).not.toBeInTheDocument();
  });

  it('ends the exercise after a wrong answer when no retry is allowed', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, allowRetry: false, feedback: 'Not quite' });
    const mutateEnrollment = showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(mutateEnrollment).toHaveBeenCalled();
    expect(screen.getByText('Not quite')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry exercise' })).not.toBeInTheDocument();
    expect(screen.getByText('No attempts left')).toBeInTheDocument();
  });

  it('shows the result of an exercise the student finished earlier instead of offering to start it', () => {
    savedAttempts = [
      attempt({
        status: 'COMPLETED',
        correct: false,
        allowRetry: false,
        feedback: 'Not quite',
        response: { answer: false },
      }),
    ];
    showExerciseViewer();

    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    expect(screen.getByText('Not quite')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start exercise' })).not.toBeInTheDocument();
    expect(screen.getByText('No attempts left')).toBeInTheDocument();
  });
});
