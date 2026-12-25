import React, { useEffect, useId, useRef, useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ConfigurableLink, ErrorState, showSnackbar } from '@openmrs/esm-framework';
import { InlineNotification } from '../../../components';
import { startExerciseAttempt, submitExerciseAttempt, useExerciseAttempts } from '../../../resources/attempt.resource';
import { useExercise } from '../../../resources/exercise.resource';
import { type CourseEnrollment, type ExerciseAttempt, type QuestionSetResponse } from '../../../types';
import { getErrorMessage, isolate } from '../../../utils/helpers';
import ExerciseInputs, { getSingleQuestion, isPractical } from './exercise-inputs.component';
import {
  CorrectAnswerNotification,
  EvaluationErrors,
  GradeNotification,
  HintNotification,
} from './grade-notification.component';
import { Instructions } from './question-inputs.component';
import { useDraftAutosave } from './use-draft-autosave';
import styles from './exercise-viewer.scss';

interface ExerciseViewerProps {
  exerciseUuid: string;
  enrollment: CourseEnrollment;
  mutateEnrollment: () => void;
  /** The lesson a student who answers wrong is offered to read again. */
  reviewLesson?: { name: string; url: string };
  /** Whether the first answer counts toward the course score, which the student is told before answering. */
  countsTowardScore?: boolean;
}

const ignoreResponse = () => {};

/** What a student who tries again starts from: the questions they answered right the last time. */
function getKeptAnswers(attempt: ExerciseAttempt | undefined): QuestionSetResponse | undefined {
  const right = attempt?.correct === false && attempt.questions?.filter((question) => question.correct);
  if (!right || right.length === 0) {
    return undefined;
  }
  const { answers } = attempt.response as QuestionSetResponse;
  return { answers: Object.fromEntries(right.map(({ id }) => [id, answers[id]])) };
}

const ExerciseViewer: React.FC<ExerciseViewerProps> = ({
  exerciseUuid,
  enrollment,
  mutateEnrollment,
  reviewLesson,
  countsTowardScore = false,
}) => {
  const { t } = useTranslation();
  const submitReasonId = useId();
  // What the student entered so far, or null before they enter anything.
  const [answer, setAnswer] = useState<{ response: unknown; isComplete: boolean } | null>(null);
  const handleResponseChange = (response: unknown, isComplete: boolean) => setAnswer({ response, isComplete });
  const [isBusy, setIsBusy] = useState(false);
  // Why the last submission was refused, such as a check that found nothing yet, and the attempt it was for. The
  // refusal does not count, which the student is told beside the button rather than in a toast that soon goes away.
  const [submitError, setSubmitError] = useState<{ attemptUuid: string; message: string } | null>(null);
  // Start, Retry and Submit go away when pressed, so the focus moves to what replaces them: the exercise after a
  // start, and the result after a submission, which a screen reader then reads.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [focusTarget, setFocusTarget] = useState<'heading' | 'result' | null>(null);
  useEffect(() => {
    if (focusTarget) {
      (focusTarget === 'heading' ? headingRef : resultRef).current?.focus();
      setFocusTarget(null);
    }
  }, [focusTarget]);
  const { exercise, isLoading: isLoadingExercise, error: exerciseError } = useExercise(exerciseUuid);
  const {
    attempts,
    mutate: mutateAttempts,
    updateResponse,
    isLoading: isLoadingAttempts,
    error: attemptsError,
  } = useExerciseAttempts(enrollment.uuid, exerciseUuid);
  // An author can change the exercise while the student has it open. The inputs then start over, from what was saved of
  // the answer, since its items may no longer exist.
  const contentKey = exercise ? JSON.stringify(exercise.content) : '';
  const [answeredContentKey, setAnsweredContentKey] = useState(contentKey);
  if (contentKey !== answeredContentKey) {
    setAnsweredContentKey(contentKey);
    setAnswer(null);
    setSubmitError(null);
  }
  const isLoading = isLoadingExercise || isLoadingAttempts;
  const error = exerciseError ?? attemptsError;

  const openAttempt = attempts.find((attempt) => attempt.status === 'IN_PROGRESS');
  const openAttemptUuid = openAttempt?.uuid;
  // Counts the newer drafts loaded from the server, each of which starts the inputs over.
  const [draftNumber, setDraftNumber] = useState(0);
  const isDraftSaved = useDraftAutosave({
    enrollmentUuid: enrollment.uuid,
    attemptUuid: isBusy ? undefined : openAttemptUuid,
    response: answer?.response,
    savedResponse: openAttempt?.response,
    onSaved: updateResponse,
    onNewerDraft: () => {
      setAnswer(null);
      setDraftNumber((current) => current + 1);
    },
  });
  // Shown while the refused attempt is still open, or once another tab or a reset has closed it, but not on a later one.
  const shownSubmitError =
    submitError && (openAttemptUuid === undefined || openAttemptUuid === submitError.attemptUuid) ? submitError : null;
  // The attempts come latest first.
  const completedAttempts = attempts.filter((attempt) => attempt.status === 'COMPLETED');
  const gradedAttempt: ExerciseAttempt | undefined = completedAttempts[0];
  const isFinished = gradedAttempt != null && (gradedAttempt.correct || !gradedAttempt.canRetry);
  const hasFailedAttempt = gradedAttempt != null && !gradedAttempt.correct;
  // A retry starts without the last answer's result, but keeps what helps with the next answer: the hint, the lesson
  // to read again and, for a practical task the student fixes outside this page, what it was missing.
  const showsLastResult = hasFailedAttempt && !openAttemptUuid;
  // A right answer after a wrong one does not change the score, which counts the first.
  const firstAnswerWasWrong = gradedAttempt?.correct && completedAttempts.at(-1).correct === false;
  // Once right, the exercise can be done again for practice, which changes neither the score nor the progress.
  const wasOnceRight = completedAttempts.some((attempt) => attempt.correct);

  if (isLoading) {
    return (
      <article className={styles.exerciseContainer} aria-busy="true">
        <SkeletonText heading />
        <SkeletonText paragraph lineCount={3} />
      </article>
    );
  }

  if (error) {
    return <ErrorState headerTitle={t('exercise', 'Exercise')} error={error} />;
  }

  if (!exercise) {
    return (
      <InlineNotification
        kind="error"
        title={t('exerciseNotFound', 'Exercise not found')}
        lowContrast
        hideCloseButton
      />
    );
  }

  const isTask = isPractical(exercise);
  const hasSeveralQuestions = exercise.exerciseType === 'QUESTION_SET';
  const singleQuestion = getSingleQuestion(exercise);
  const canSubmit = answer?.isComplete ?? false;
  const submitLabels = isTask
    ? { idle: t('checkMyWork', 'Check my work'), busy: t('checking', 'Checking...') }
    : { idle: t('submit', 'Submit'), busy: t('submitting', 'Submitting...') };

  const handleStartExercise = async () => {
    setIsBusy(true);
    setAnswer(null);
    try {
      await startExerciseAttempt(enrollment.uuid, exercise.uuid);
      await mutateAttempts();
      setFocusTarget('heading');
    } catch (error) {
      showSnackbar({
        title: t('failedToStartExercise', 'Failed to start exercise'),
        subtitle: getErrorMessage(t, error),
        kind: 'error',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = async () => {
    setIsBusy(true);
    setSubmitError(null);
    try {
      await submitExerciseAttempt(enrollment.uuid, openAttemptUuid, answer.response);
      await mutateAttempts();
      setAnswer(null);
      setFocusTarget('result');
      // A graded answer can complete the module, which the server decides.
      mutateEnrollment();
    } catch (error) {
      // The attempt may have been graded or closed meanwhile, such as by a submission from another tab.
      mutateAttempts();
      setSubmitError({ attemptUuid: openAttemptUuid, message: getErrorMessage(t, error) });
      setFocusTarget('result');
    } finally {
      setIsBusy(false);
    }
  };

  const shownAttemptUuid = openAttemptUuid ?? gradedAttempt?.uuid;
  // What the student should know before answering for the first time.
  const attemptNotes = [
    exercise.allowRetry === false && t('oneAttemptOnly', 'This exercise allows one attempt.'),
    countsTowardScore &&
      (isTask
        ? t('firstCheckCounts', 'The first check that finds your work counts toward your score.')
        : hasSeveralQuestions
          ? t('firstAnswersCount', 'Each question counts toward your score, by your first answer to it.')
          : t('firstAnswerCounts', 'Your first answer counts toward your score.')),
  ].filter(Boolean);

  return (
    <article className={styles.exerciseContainer}>
      <h1 ref={headingRef} tabIndex={-1} dir="auto">
        {exercise.name}
      </h1>

      <Instructions content={exercise.content} />

      {!gradedAttempt && attemptNotes.length > 0 && (
        <InlineNotification
          kind="info"
          title={attemptNotes[0]}
          subtitle={attemptNotes[1]}
          lowContrast
          hideCloseButton
        />
      )}

      {openAttemptUuid && wasOnceRight && (
        <p>{t('practiceNote', 'This is practice. It changes neither your score nor your progress.')}</p>
      )}

      {shownAttemptUuid && (
        <ExerciseInputs
          // Each attempt, its grading, a newer draft and changed content start the inputs over.
          key={`${shownAttemptUuid}:${Boolean(openAttemptUuid)}:${draftNumber}:${contentKey}`}
          exercise={exercise}
          shuffleSeed={shownAttemptUuid}
          // The inputs report the answer they show, which only an open attempt may submit.
          onResponseChange={openAttemptUuid ? handleResponseChange : ignoreResponse}
          initialResponse={
            openAttempt ? (openAttempt.response ?? getKeptAnswers(gradedAttempt)) : gradedAttempt.response
          }
          // Practice after a right answer starts without the results before it.
          gradedAttempt={openAttempt && gradedAttempt?.correct ? undefined : gradedAttempt}
          readOnly={!openAttemptUuid}
          disabled={isBusy}
        />
      )}

      {openAttemptUuid && (
        <div className={styles.submit}>
          {/* Focusable while the answer is incomplete, so that keyboard and screen reader users find it and why. */}
          <Button
            kind="primary"
            size="md"
            className={classNames({ 'cds--btn--disabled': !canSubmit })}
            aria-disabled={!canSubmit}
            aria-describedby={canSubmit ? undefined : submitReasonId}
            onClick={canSubmit ? handleSubmit : undefined}
            disabled={isBusy}
          >
            {isBusy ? submitLabels.busy : submitLabels.idle}
          </Button>
          {!canSubmit && (
            <p id={submitReasonId} className={styles.submitReason}>
              {/* A practical exercise lacks an answer only while its UUID is not one. */}
              {isTask
                ? t('fixUuidToCheck', 'Correct the UUID, or clear it, to check your work.')
                : exercise.exerciseType === 'ORDERING'
                  ? t('moveToSubmit', 'Move the items into the right order to submit them.')
                  : t('answerToSubmit', 'Answer every part of the exercise to submit it.')}
            </p>
          )}
          <p role="status" className={styles.submitReason}>
            {isDraftSaved === true && t('draftSaved', 'What you have entered is saved. You can go on later.')}
            {isDraftSaved === false &&
              t('draftNotSaved', 'What you have entered could not be saved. It stays here until you leave this page.')}
          </p>
        </div>
      )}

      <div ref={resultRef} tabIndex={-1} className={styles.feedbackSection}>
        {shownSubmitError && (
          <InlineNotification
            kind="error"
            title={
              isTask
                ? t('workNotChecked', 'Your work was not checked')
                : t('answerNotSubmitted', 'Your answer was not submitted')
            }
            lowContrast
            hideCloseButton
          >
            <p className={styles.answerText} dir="auto">
              {shownSubmitError.message}
            </p>
          </InlineNotification>
        )}

        {showsLastResult && (
          <GradeNotification
            title={
              hasSeveralQuestions
                ? t('someAnswersWrong', '{{count}} wrong answers', {
                    count: gradedAttempt.questions?.filter((question) => !question.correct).length,
                    defaultValue_one: '{{count}} wrong answer',
                  })
                : t('wrongAnswer', 'Wrong answer')
            }
            grade={gradedAttempt}
            content={exercise.content}
          />
        )}

        {/* Beside the notification, which takes no links. */}
        {hasFailedAttempt && reviewLesson && (
          <ConfigurableLink to={reviewLesson.url} className={styles.reviewLink}>
            {t('reviewLesson', 'Read {{lesson}} again', {
              lesson: isolate(reviewLesson.name),
              interpolation: { escapeValue: false },
            })}
          </ConfigurableLink>
        )}

        {(showsLastResult || (hasFailedAttempt && isTask)) && <EvaluationErrors grade={gradedAttempt} />}

        {showsLastResult && singleQuestion && gradedAttempt.correctAnswer != null && (
          <CorrectAnswerNotification question={singleQuestion} answer={gradedAttempt.correctAnswer} />
        )}

        {hasFailedAttempt && <HintNotification hint={exercise.content.hint} />}

        {isFinished && showsLastResult && (
          <InlineNotification
            kind="info"
            title={t('noAttemptsLeft', 'No attempts left')}
            subtitle={t('continueWithCourse', 'You can continue with the course.')}
            lowContrast
            hideCloseButton
          />
        )}

        {gradedAttempt?.correct && !openAttemptUuid && (
          <GradeNotification
            title={
              hasSeveralQuestions
                ? t('allAnswersCorrect', 'Every answer is correct!')
                : t('correctAnswer', 'Correct answer!')
            }
            grade={gradedAttempt}
            content={exercise.content}
          >
            {countsTowardScore && firstAnswerWasWrong && (
              <p className={styles.answerText}>
                {hasSeveralQuestions
                  ? t('firstAnswersCounted', 'Your score counts your first answer to each question.')
                  : t('firstWrongAnswerCounts', 'Your score counts your first answer, which was wrong.')}
              </p>
            )}
          </GradeNotification>
        )}
      </div>

      {/* After the feedback, which a student reads before trying again. */}
      {!openAttemptUuid && !isFinished && (
        <Button kind="primary" size="md" onClick={handleStartExercise} disabled={isBusy}>
          {hasFailedAttempt ? t('retryExercise', 'Retry exercise') : t('startExercise', 'Start exercise')}
        </Button>
      )}
      {!openAttemptUuid && gradedAttempt?.correct && !isTask && exercise.allowRetry !== false && (
        <Button kind="tertiary" size="md" onClick={handleStartExercise} disabled={isBusy}>
          {t('practiceAgain', 'Practice again')}
        </Button>
      )}
    </article>
  );
};

export default ExerciseViewer;
