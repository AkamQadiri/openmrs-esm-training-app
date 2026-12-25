import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import {
  saveDraftResponse,
  startExerciseAttempt,
  submitExerciseAttempt,
  useExerciseAttempts,
} from '../../../resources/attempt.resource';
import { useExercise } from '../../../resources/exercise.resource';
import { type CourseEnrollment, type Exercise, type ExerciseAttempt } from '../../../types';
import ExerciseViewer from './exercise-viewer.component';

vi.mock('../../../resources/exercise.resource', () => ({ useExercise: vi.fn() }));
vi.mock('../../../resources/attempt.resource', () => ({
  saveDraftResponse: vi.fn(),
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

const fillInBlank: Exercise = {
  uuid: 'exercise-uuid',
  name: 'Written in',
  exerciseType: 'FILL_IN_BLANK',
  content: { text: { en: '{1} is written in {2}.' }, options: [{ en: 'OpenMRS' }, { en: 'Java' }] },
};

const enrollment = { uuid: 'enrollment-uuid' } as CourseEnrollment;

/** The attempts the server has saved, latest first. */
let savedAttempts: Array<ExerciseAttempt>;

/** Puts a saved draft in the loaded attempts, as the hook does. */
function updateResponse(attemptUuid: string, response: unknown) {
  savedAttempts = savedAttempts.map((saved) => (saved.uuid === attemptUuid ? { ...saved, response } : saved));
}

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

/** The text of what has the focus, which the result takes after a submission. */
function focusedText() {
  return document.activeElement.textContent;
}

function showExerciseViewer(
  mutateEnrollment = vi.fn(),
  reviewLesson?: { name: string; url: string },
  countsTowardScore = false,
) {
  render(
    <ExerciseViewer
      exerciseUuid={exercise.uuid}
      enrollment={enrollment}
      mutateEnrollment={mutateEnrollment}
      reviewLesson={reviewLesson}
      countsTowardScore={countsTowardScore}
    />,
  );
  return mutateEnrollment;
}

describe('ExerciseViewer', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({ user: { username: 'student' } } as ReturnType<typeof useSession>);
    mockUseExercise.mockReturnValue({ exercise, isLoading: false } as ReturnType<typeof useExercise>);
    savedAttempts = [];
    vi.mocked(saveDraftResponse).mockReset().mockResolvedValue(undefined);
    mockUseExerciseAttempts.mockImplementation(
      () =>
        ({ attempts: savedAttempts, mutate: vi.fn(), updateResponse, isLoading: false }) as unknown as ReturnType<
          typeof useExerciseAttempts
        >,
    );
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({}), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
  });

  it('shows the instructions before the student starts an attempt', () => {
    mockUseExercise.mockReturnValue({
      exercise: { ...exercise, content: { ...exercise.content, instructions: { en: 'Decide whether it is true.' } } },
      isLoading: false,
    } as unknown as ReturnType<typeof useExercise>);
    showExerciseViewer();

    expect(screen.getByText('Decide whether it is true.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start exercise' })).toBeInTheDocument();
  });

  it('starts an attempt, submits the answer and refreshes the enrollment when it is correct', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: true, canRetry: false, feedback: 'Well done' });
    const mutateEnrollment = showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    expect(mockStartExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'exercise-uuid');

    const submit = screen.getByRole('button', { name: 'Submit' });
    // Not disabled, which would take it out of the tab order, but marked so and saying why.
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    expect(submit).toHaveAccessibleDescription('Answer every part of the exercise to submit it.');
    await user.click(submit);
    expect(mockSubmitExerciseAttempt).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(submit);

    expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', { answer: true });
    expect(mutateEnrollment).toHaveBeenCalled();
    expect(screen.getByText('Well done')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    // The focus goes from the submit button, which is gone, to the result, so that a screen reader reads it.
    expect(focusedText()).toContain('Well done');
    expect(screen.queryByText('No attempts left')).not.toBeInTheDocument();
  });

  it('starts the answer over when the exercise changes while it is open', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );
    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'True' }));
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'false');

    // An author edits the exercise, and the student's page loads the new version.
    const edited = { ...exercise, content: { ...exercise.content, statement: { en: 'OpenMRS is free.' } } } as Exercise;
    mockUseExercise.mockReturnValue({ exercise: edited, isLoading: false } as ReturnType<typeof useExercise>);
    rerender(<ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />);

    expect(screen.getByRole('radio', { name: 'True' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');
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
    gradeNextSubmission({ correct: false, canRetry: true, feedback: 'Not quite' });
    const mutateEnrollment = showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    // Answering completes an optional exercise even when the answer is wrong, so the progress is reloaded.
    expect(mutateEnrollment).toHaveBeenCalled();
    expect(screen.getByText('Not quite')).toBeInTheDocument();
    expect(focusedText()).toContain('Not quite');
    expect(screen.getByText('Check the license.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry exercise' })).toBeInTheDocument();
    expect(screen.queryByText('No attempts left')).not.toBeInTheDocument();
  });

  it('offers to read the lesson before the exercise again after a wrong answer', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, canRetry: true });
    showExerciseViewer(vi.fn(), { name: 'Licenses', url: '/openmrs/spa/training/courses/c/lesson/l' });

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByRole('link', { name: 'Read {{lesson}} again' })).toHaveAttribute(
      'href',
      '/openmrs/spa/training/courses/c/lesson/l',
    );
  });

  it('says that the answer is wrong when the exercise has no feedback for it', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, canRetry: true });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(focusedText()).toContain('Wrong answer');
  });

  it('ends the exercise after a wrong answer when no retry is allowed', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, canRetry: false, feedback: 'Not quite' });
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

  it('moves the focus to the exercise when it starts, since the start button is gone', async () => {
    const user = userEvent.setup();
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Open source' })).toHaveFocus();
  });

  it('says that an exercise without retries allows one attempt until the answer is graded', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({ exercise: { ...exercise, allowRetry: false }, isLoading: false } as ReturnType<
      typeof useExercise
    >);
    gradeNextSubmission({ correct: true, canRetry: false, response: { answer: true } });
    showExerciseViewer();

    expect(screen.getByText('This exercise allows one attempt.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    expect(screen.getByText('This exercise allows one attempt.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.queryByText('This exercise allows one attempt.')).not.toBeInTheDocument();
  });

  it('says that the first answer counts toward the score of an exercise that does', () => {
    showExerciseViewer(vi.fn(), undefined, true);

    expect(screen.getByText('Your first answer counts toward your score.')).toBeInTheDocument();
  });

  it('says after a right retry that the score keeps the wrong first answer', () => {
    savedAttempts = [
      attempt({ uuid: 'retry', status: 'COMPLETED', correct: true, response: { answer: true } }),
      attempt({ uuid: 'first', status: 'COMPLETED', correct: false, canRetry: true, response: { answer: false } }),
    ];
    showExerciseViewer(vi.fn(), undefined, true);

    expect(screen.getByText('Your score counts your first answer, which was wrong.')).toBeInTheDocument();
  });

  it('shows the image of the question, named by what it shows', () => {
    const image = { url: 'https://example.org/chart.png', alt: { en: 'A temperature chart' } };
    mockUseExercise.mockReturnValue({
      exercise: { ...exercise, content: { ...exercise.content, image } },
      isLoading: false,
    } as unknown as ReturnType<typeof useExercise>);
    savedAttempts = [attempt({})];
    showExerciseViewer();

    expect(screen.getByRole('img', { name: 'A temperature chart' })).toHaveAttribute('src', image.url);
  });

  it('does not mention attempts for an exercise that allows retries', () => {
    mockUseExercise.mockReturnValue({ exercise: { ...exercise, allowRetry: true }, isLoading: false } as ReturnType<
      typeof useExercise
    >);
    showExerciseViewer();

    expect(screen.queryByText('This exercise allows one attempt.')).not.toBeInTheDocument();
  });

  it('keeps the wrong answer in view, unchangeable, and retries without it', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, canRetry: true, correctAnswer: null, response: { answer: false } });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByRole('heading', { name: 'OpenMRS is open source.' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'True' }));
    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    expect(screen.getByText('Wrong answer')).toBeInTheDocument();
    expect(screen.queryByText('The correct answer')).not.toBeInTheDocument();

    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({ uuid: 'second-attempt-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Open source' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'False' })).not.toBeChecked();
    expect(screen.queryByText('Wrong answer')).not.toBeInTheDocument();
    // The hint stays, as it helps with the next answer.
    expect(screen.getByText('Check the license.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(mockSubmitExerciseAttempt).toHaveBeenLastCalledWith('enrollment-uuid', 'second-attempt-uuid', {
      answer: true,
    });
  });

  it('does not submit the wrong answer shown before a retry, whatever exercise type shows it', async () => {
    const user = userEvent.setup();
    savedAttempts = [attempt({ status: 'COMPLETED', correct: false, canRetry: true, response: { answer: false } })];
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({ uuid: 'second-attempt-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    showExerciseViewer();

    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));

    expect(screen.getByRole('radio', { name: 'False' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(mockSubmitExerciseAttempt).not.toHaveBeenCalled();
  });

  it("starts a retry from the exercise's order rather than the last answer", async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'ORDERING',
        content: {
          items: [
            { id: '1', text: { en: 'Start a visit' } },
            { id: '2', text: { en: 'Fill in a form' } },
            { id: '3', text: { en: 'End the visit' } },
          ],
        },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    savedAttempts = [
      attempt({ status: 'COMPLETED', correct: false, canRetry: true, response: { order: ['1', '3', '2'] } }),
    ];
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({ uuid: 'second-attempt-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    gradeNextSubmission({ uuid: 'second-attempt-uuid', correct: true });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAccessibleDescription(
      'Move the items into the right order to submit them.',
    );
    // The i18n mock leaves the item out of the name, so the third button moves the third item.
    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]);
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(mockSubmitExerciseAttempt).toHaveBeenLastCalledWith('enrollment-uuid', 'second-attempt-uuid', {
      order: ['1', '3', '2'],
    });
  });

  it('starts the retry of a practical task without the uuid of the concept graded last time', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } } } },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    const gradedUuid = '5089aaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    savedAttempts = [
      attempt({ status: 'COMPLETED', correct: false, canRetry: true, response: { conceptUuid: gradedUuid } }),
    ];
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({ uuid: 'second-attempt-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    gradeNextSubmission({ uuid: 'second-attempt-uuid', correct: true });
    showExerciseViewer();

    expect(screen.getByRole('textbox', { name: 'Or enter the UUID of your concept' })).toHaveValue(gradedUuid);
    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));
    expect(screen.getByRole('textbox', { name: 'Or enter the UUID of your concept' })).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Check my work' }));

    expect(mockSubmitExerciseAttempt).toHaveBeenLastCalledWith('enrollment-uuid', 'second-attempt-uuid', {});
  });

  it('keeps what a practical task was missing, the hint and the lesson link while the student retries it', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Blood pressure' } } }, hint: { en: 'Use a set.' } },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    savedAttempts = [
      attempt({
        status: 'COMPLETED',
        correct: false,
        canRetry: true,
        feedback: 'Not yet',
        evaluationErrors: ['The concept is not a set.'],
      }),
    ];
    mockStartExerciseAttempt.mockImplementation(async () => {
      savedAttempts = [attempt({ uuid: 'second-attempt-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    showExerciseViewer(vi.fn(), { name: 'Concept sets', url: '/openmrs/spa/training/courses/c/lesson/l' });

    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));

    expect(screen.getByRole('button', { name: 'Check my work' })).toBeInTheDocument();
    expect(screen.queryByText('Not yet')).not.toBeInTheDocument();
    expect(screen.getByText('The concept is not a set.')).toBeInTheDocument();
    expect(screen.getByText('Use a set.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read {{lesson}} again' })).toBeInTheDocument();
  });

  it('shows the uuid of the concept that was found by its name once the attempt is graded', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } } } },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    const foundUuid = '5089aaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    gradeNextSubmission({ correct: true, response: { conceptUuid: foundUuid } });
    const { rerender } = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    rerender(<ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Check my work' }));
    rerender(<ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />);

    expect(screen.getByRole('textbox', { name: 'Or enter the UUID of your concept' })).toHaveValue(foundUuid);
  });

  it('shows the correct answer once no attempts are left', async () => {
    const user = userEvent.setup();
    gradeNextSubmission({ correct: false, canRetry: false, correctAnswer: { answer: true } });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    const correctAnswer = screen
      .getAllByRole('status')
      .find((notification) => within(notification).queryByText('The correct answer'));
    expect(correctAnswer).toHaveTextContent('True');
  });

  it('shows nothing about the correct answer while the server withholds it', () => {
    savedAttempts = [
      attempt({
        status: 'COMPLETED',
        correct: false,
        canRetry: false,
        correctAnswer: null,
        response: { answer: false },
      }),
    ];
    showExerciseViewer();

    expect(screen.getByText('No attempts left')).toBeInTheDocument();
    expect(screen.queryByText('The correct answer')).not.toBeInTheDocument();
  });

  it('checks a practical exercise without a uuid, but not with an invalid one', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        uuid: exercise.uuid,
        name: 'Create a concept',
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } } } },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    gradeNextSubmission({ correct: true, canRetry: false });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    const uuidInput = screen.getByRole('textbox', { name: 'Or enter the UUID of your concept' });
    await user.type(uuidInput, 'not a uuid');
    expect(screen.getByRole('button', { name: 'Check my work' })).toHaveAccessibleDescription(
      'Correct the UUID, or clear it, to check your work.',
    );

    await user.clear(uuidInput);
    await user.click(screen.getByRole('button', { name: 'Check my work' }));
    expect(mockSubmitExerciseAttempt).toHaveBeenLastCalledWith('enrollment-uuid', 'attempt-uuid', {});
  });

  it('says beside the button why a check did not count, and that it did not, while the attempt stays open', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        uuid: exercise.uuid,
        name: 'Create a concept',
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } } } },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    mockSubmitExerciseAttempt.mockRejectedValueOnce({
      responseBody: { error: { message: '[No concept of yours is named Weight.]' } },
    });
    gradeNextSubmission({ correct: true, canRetry: false });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('button', { name: 'Check my work' }));

    expect(screen.getByText('Your work was not checked')).toBeInTheDocument();
    expect(focusedText()).toContain('No concept of yours is named Weight.');

    await user.click(screen.getByRole('button', { name: 'Check my work' }));
    expect(screen.queryByText('Your work was not checked')).not.toBeInTheDocument();
  });

  it('says an answer was not submitted when another tab closed the attempt, but not on the next attempt', async () => {
    const user = userEvent.setup();
    mockSubmitExerciseAttempt.mockImplementationOnce(async () => {
      // Another tab submitted the attempt meanwhile, which the refreshed list shows.
      savedAttempts = [attempt({ status: 'COMPLETED', correct: false, canRetry: true })];
      throw { responseBody: { error: { message: '[The attempt is closed]' } } };
    });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.click(screen.getByRole('radio', { name: 'True' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByText('The attempt is closed')).toBeInTheDocument();

    mockStartExerciseAttempt.mockImplementationOnce(async () => {
      savedAttempts = [attempt({ uuid: 'retry-uuid' }), ...savedAttempts];
      return { data: savedAttempts[0] } as Awaited<ReturnType<typeof startExerciseAttempt>>;
    });
    await user.click(screen.getByRole('button', { name: 'Retry exercise' }));
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument();
    expect(screen.queryByText('Your answer was not submitted')).not.toBeInTheDocument();
  });

  it('sends the uuid of a practical exercise when the student enters one', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({
      exercise: {
        uuid: exercise.uuid,
        name: 'Create a form',
        exerciseType: 'FORM_CREATION',
        content: {
          requirements: { name: { en: 'Vitals' }, description: {}, version: '1.0', encounterType: 'Vitals', pages: [] },
        },
      } as Exercise,
      isLoading: false,
    } as ReturnType<typeof useExercise>);
    gradeNextSubmission({ correct: true, canRetry: false });
    showExerciseViewer();

    await user.click(screen.getByRole('button', { name: 'Start exercise' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Or enter the UUID of your form' }),
      '3F1A2B4C-0000-4000-8000-000000000001',
    );
    await user.click(screen.getByRole('button', { name: 'Check my work' }));

    expect(mockSubmitExerciseAttempt).toHaveBeenLastCalledWith('enrollment-uuid', 'attempt-uuid', {
      formUuid: '3f1a2b4c-0000-4000-8000-000000000001',
    });
  });

  it('shows the result of an exercise the student finished earlier instead of offering to start it', () => {
    savedAttempts = [
      attempt({
        status: 'COMPLETED',
        correct: false,
        canRetry: false,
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

  it('saves an unfinished answer a moment after a change, and goes on from it the next time', async () => {
    const user = userEvent.setup();
    mockUseExercise.mockReturnValue({ exercise: fillInBlank, isLoading: false } as ReturnType<typeof useExercise>);
    savedAttempts = [attempt({})];
    const { unmount } = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );

    await user.selectOptions(screen.getAllByRole('combobox')[0], 'OpenMRS');
    expect(saveDraftResponse).not.toHaveBeenCalled();
    expect(
      await screen.findByText('What you have entered is saved. You can go on later.', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(vi.mocked(saveDraftResponse).mock.calls).toEqual([['enrollment-uuid', 'attempt-uuid', { 1: 'OpenMRS' }]]);
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');

    unmount();
    showExerciseViewer();
    expect(screen.getAllByRole('combobox')[0]).toHaveDisplayValue('OpenMRS');
  });

  it('saves a change at once when the student leaves, but none of an answer that was submitted', async () => {
    const user = userEvent.setup();
    savedAttempts = [attempt({})];
    const view = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );
    await user.click(screen.getByRole('radio', { name: 'True' }));
    view.unmount();
    expect(vi.mocked(saveDraftResponse).mock.calls).toEqual([['enrollment-uuid', 'attempt-uuid', { answer: true }]]);

    vi.mocked(saveDraftResponse).mockClear();
    gradeNextSubmission({ correct: true, canRetry: false });
    const { unmount } = render(
      <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />,
    );
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('Correct answer!')).toBeInTheDocument();
    unmount();
    expect(saveDraftResponse).not.toHaveBeenCalled();
  });

  it('says when what the student entered could not be saved', async () => {
    const user = userEvent.setup();
    vi.mocked(saveDraftResponse).mockRejectedValue(new Error('No connection'));
    savedAttempts = [attempt({})];
    showExerciseViewer();

    await user.click(screen.getByRole('radio', { name: 'True' }));

    expect(await screen.findByText(/could not be saved/, {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it('lets a student practice after a right answer, whose score stays that of the first one', async () => {
    const user = userEvent.setup();
    savedAttempts = [attempt({ uuid: 'first', status: 'COMPLETED', correct: true, canRetry: false })];
    showExerciseViewer(vi.fn(), undefined, true);

    await user.click(screen.getByRole('button', { name: 'Practice again' }));
    expect(screen.getByText('This is practice. It changes neither your score nor your progress.')).toBeInTheDocument();

    // A wrong answer while practicing does not make the first one wrong.
    savedAttempts = [
      attempt({ uuid: 'third', status: 'COMPLETED', correct: true, canRetry: false }),
      attempt({ uuid: 'second', status: 'COMPLETED', correct: false, canRetry: true }),
      attempt({ uuid: 'first', status: 'COMPLETED', correct: true, canRetry: false }),
    ];
    showExerciseViewer(vi.fn(), undefined, true);
    expect(screen.queryByText('Your score counts your first answer, which was wrong.')).not.toBeInTheDocument();
  });

  it('shows the message of the option that the student chose', () => {
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'MULTIPLE_CHOICE',
        content: {
          question: { en: 'Who?' },
          options: [
            { id: 'a', text: { en: 'A clerk' } },
            { id: 'b', text: { en: 'A nurse' } },
          ],
        },
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useExercise>);
    savedAttempts = [
      attempt({
        status: 'COMPLETED',
        correct: false,
        canRetry: true,
        response: { selectedOptions: ['a'] },
        optionFeedback: { a: 'Clerks only register.' },
      }),
    ];
    showExerciseViewer();

    expect(screen.getByText('Clerks only register.')).toBeInTheDocument();
  });

  describe('with several questions', () => {
    const questionSet = {
      ...exercise,
      exerciseType: 'QUESTION_SET',
      content: {
        questions: [
          { id: 'q1', type: 'TRUE_FALSE', content: { statement: { en: 'First' } } },
          { id: 'q2', type: 'TRUE_FALSE', content: { statement: { en: 'Second' }, hint: { en: 'Think again.' } } },
        ],
      },
    } as Exercise;
    const graded = {
      uuid: 'first',
      status: 'COMPLETED',
      correct: false,
      response: { answers: { q1: { answer: true }, q2: { answer: true } } },
      questions: [
        { id: 'q1', correct: true },
        { id: 'q2', correct: false, feedback: 'Not this one.' },
      ],
    } as Partial<ExerciseAttempt>;
    const question = (name: string) => within(screen.getByRole('radiogroup', { name }));

    beforeEach(() => {
      mockUseExercise.mockReturnValue({ exercise: questionSet, isLoading: false } as ReturnType<typeof useExercise>);
    });

    it('takes an answer to every question', async () => {
      const user = userEvent.setup();
      savedAttempts = [attempt({})];
      gradeNextSubmission({ correct: true, canRetry: false });
      showExerciseViewer();

      await user.click(question('Second').getByRole('radio', { name: 'False' }));
      expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');
      await user.click(question('First').getByRole('radio', { name: 'True' }));
      await user.click(screen.getByRole('button', { name: 'Submit' }));

      expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', {
        answers: { q1: { answer: true }, q2: { answer: false } },
      });
    });

    it('says which questions are wrong, and shows their right answers once there are no more attempts', () => {
      savedAttempts = [
        attempt({
          ...graded,
          canRetry: false,
          correctAnswer: { answers: { q1: { answer: true }, q2: { answer: false } } },
        }),
      ];
      showExerciseViewer();

      expect(screen.getByText('Not this one.')).toBeInTheDocument();
      expect(screen.getAllByText('Wrong')).toHaveLength(1);
      expect(screen.getAllByText('Correct')).toHaveLength(1);
      // Only the wrong question's.
      expect(screen.getAllByText('The correct answer')).toHaveLength(1);
      expect(screen.getByText('Think again.')).toBeInTheDocument();
    });

    it('asks only the wrong questions again', async () => {
      const user = userEvent.setup();
      savedAttempts = [attempt({ ...graded, canRetry: true })];
      gradeNextSubmission({ correct: true, canRetry: false });
      showExerciseViewer();

      await user.click(screen.getByRole('button', { name: 'Retry exercise' }));

      expect(screen.getByRole('radiogroup', { name: 'First' })).toHaveAttribute('aria-readonly', 'true');
      expect(question('First').getByRole('radio', { name: 'True' })).toBeChecked();
      expect(question('Second').getByRole('radio', { name: 'True' })).not.toBeChecked();
      await user.click(question('Second').getByRole('radio', { name: 'False' }));
      await user.click(screen.getByRole('button', { name: 'Submit' }));

      expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', {
        answers: { q1: { answer: true }, q2: { answer: false } },
      });
    });

    it('does not show the last results with the new answers while they are being submitted', async () => {
      const user = userEvent.setup();
      savedAttempts = [attempt({}), attempt({ ...graded, canRetry: true })];
      mockSubmitExerciseAttempt.mockReturnValue(new Promise(() => {}));
      showExerciseViewer();

      await user.click(question('Second').getByRole('radio', { name: 'False' }));
      await user.click(screen.getByRole('button', { name: 'Submit' }));

      expect(screen.queryByText('Wrong')).not.toBeInTheDocument();
      expect(question('Second').getByRole('radio', { name: 'True' })).toBeDisabled();
    });

    it('asks a question again whose right option the author removed since', async () => {
      const user = userEvent.setup();
      const option = (id: string) => ({ id, text: { en: `Option ${id}` } });
      mockUseExercise.mockReturnValue({
        exercise: {
          ...questionSet,
          content: {
            questions: [
              {
                id: 'q1',
                type: 'MULTIPLE_CHOICE',
                content: { question: { en: 'First' }, options: [option('b'), option('c')] },
              },
              { id: 'q2', type: 'TRUE_FALSE', content: { statement: { en: 'Second' } } },
            ],
          },
        },
        isLoading: false,
      } as unknown as ReturnType<typeof useExercise>);
      savedAttempts = [
        attempt({}),
        attempt({
          ...graded,
          canRetry: true,
          response: { answers: { q1: { selectedOptions: ['a'] }, q2: { answer: true } } },
        }),
      ];
      showExerciseViewer();

      await user.click(screen.getByRole('radio', { name: 'Option b' }));
      // Not locked by the first choice.
      await user.click(screen.getByRole('radio', { name: 'Option c' }));
      await user.click(question('Second').getByRole('radio', { name: 'False' }));
      await user.click(screen.getByRole('button', { name: 'Submit' }));

      expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', {
        answers: { q1: { selectedOptions: ['c'] }, q2: { answer: false } },
      });
    });

    it.each([
      [
        'ORDERING',
        {
          items: [
            { id: '1', text: { en: 'One' } },
            { id: '2', text: { en: 'Two' } },
          ],
        },
      ],
      ['MATCHING', { leftItems: [{ id: '1', text: { en: 'One' } }], rightItems: [{ id: 'a', text: { en: 'Two' } }] }],
      ['FILL_IN_BLANK', { text: { en: '{1} One' }, options: [{ en: 'Two' }] }],
    ])('shows a question that the author made %s without the draft from before', (type, content) => {
      savedAttempts = [attempt({ response: { answers: { q1: { selectedOptions: ['a'] } } } })];
      mockUseExercise.mockReturnValue({
        exercise: { ...questionSet, content: { questions: [{ id: 'q1', type, content }] } },
        isLoading: false,
      } as unknown as ReturnType<typeof useExercise>);
      showExerciseViewer();

      expect(screen.getByText(/One/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Submit' })).toHaveAttribute('aria-disabled', 'true');
    });

    it('goes on from a newer draft that was saved in another tab', async () => {
      savedAttempts = [attempt({ response: { answers: { q1: { answer: true } } } })];
      const viewer = () => (
        <ExerciseViewer exerciseUuid={exercise.uuid} enrollment={enrollment} mutateEnrollment={vi.fn()} />
      );
      const { rerender } = render(viewer());

      savedAttempts = [attempt({ response: { answers: { q1: { answer: false }, q2: { answer: true } } } })];
      rerender(viewer());

      expect(question('First').getByRole('radio', { name: 'False' })).toBeChecked();
      expect(question('Second').getByRole('radio', { name: 'True' })).toBeChecked();
    });
  });

  it('lists what a clinic task asks for, and checks it with nothing to enter', async () => {
    const user = userEvent.setup();
    const concept = (name: string) => ({ id: `${name}-uuid`, name: { en: name } });
    mockUseExercise.mockReturnValue({
      exercise: {
        ...exercise,
        exerciseType: 'CLINIC_TASK',
        content: {
          requirements: {
            patient: { givenName: 'Amina', familyName: 'Diallo', gender: 'F', birthdate: '1990-05-17' },
            visitType: 'Facility Visit',
            observations: [
              { concept: concept('Pulse'), value: '72' },
              { concept: concept('Malaria test'), answer: concept('Negative') },
            ],
            allergies: [
              {
                concept: concept('Penicillin'),
                severity: concept('Severe'),
                reactions: [{ concept: concept('Rash') }],
              },
            ],
            conditions: [{ concept: concept('Asthma'), status: 'ACTIVE' }],
          },
        },
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useExercise>);
    savedAttempts = [attempt({})];
    gradeNextSubmission({
      correct: false,
      canRetry: true,
      response: { patientUuid: 'patient-uuid' },
      evaluationErrors: ['You have not recorded "Pulse" for the patient.'],
    });
    showExerciseViewer();

    for (const text of [
      'Amina',
      'Female',
      'Facility Visit',
      '72',
      'Negative',
      'Penicillin',
      'Severe',
      'Rash',
      'Active',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: 'Check my work' }));

    expect(mockSubmitExerciseAttempt).toHaveBeenCalledWith('enrollment-uuid', 'attempt-uuid', {});
    expect(screen.getByText('You have not recorded "Pulse" for the patient.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the chart of the patient that was checked' })).toHaveAttribute(
      'href',
      '/spa/patient/patient-uuid/chart',
    );
  });
});
