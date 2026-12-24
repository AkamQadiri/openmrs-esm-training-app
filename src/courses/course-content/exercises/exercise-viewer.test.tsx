import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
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
});
