import React, { useEffect, useId, useRef, useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ConfigurableLink, ErrorState, showSnackbar } from '@openmrs/esm-framework';
import { InlineNotification } from '../../../components';
import { startExerciseAttempt, submitExerciseAttempt, useExerciseAttempts } from '../../../resources/attempt.resource';
import { useExercise } from '../../../resources/exercise.resource';
import {
  type BaseExerciseContent,
  type ConceptCreationResponse,
  type CourseEnrollment,
  type Exercise,
  type ExerciseAttempt,
  type FillInBlankResponse,
  type FormCreationResponse,
  type MatchingResponse,
  type MultipleChoiceResponse,
  type OrderingResponse,
  type TrueFalseResponse,
} from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getErrorMessage, getLocalizedText, getMediaUrl, isolate } from '../../../utils/helpers';
import { MediaBlock } from '../lessons/lesson-content-block.component';
import ConceptCreation from './concept-creation.component';
import CorrectAnswer from './correct-answer.component';
import FillInBlank from './fill-in-blank.component';
import FormCreation from './form-creation.component';
import Matching from './matching.component';
import MultipleChoice from './multiple-choice.component';
import Ordering from './ordering.component';
import TrueFalse from './true-false.component';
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

const ExerciseViewer: React.FC<ExerciseViewerProps> = ({
  exerciseUuid,
  enrollment,
  mutateEnrollment,
  reviewLesson,
  countsTowardScore = false,
}) => {
  const { t } = useTranslation();
  const submitReasonId = useId();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  // The student's answer, or null until it is complete enough to submit.
  const [response, setResponse] = useState<unknown>(null);
  // The reply to the last submission, which alone lists why the answer is wrong.
  const [submission, setSubmission] = useState<ExerciseAttempt | null>(null);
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
    isLoading: isLoadingAttempts,
    error: attemptsError,
  } = useExerciseAttempts(enrollment.uuid, exerciseUuid);
  // An author can change the exercise while the student has it open. The answer then starts over, since its
  // items may no longer exist.
  const contentKey = exercise ? JSON.stringify(exercise.content) : '';
  const [answeredContentKey, setAnsweredContentKey] = useState(contentKey);
  if (contentKey !== answeredContentKey) {
    setAnsweredContentKey(contentKey);
    setResponse(null);
    setSubmitError(null);
  }
  const isLoading = isLoadingExercise || isLoadingAttempts;
  const error = exerciseError ?? attemptsError;

  const openAttemptUuid = attempts.find((attempt) => attempt.status === 'IN_PROGRESS')?.uuid;
  // Shown while the refused attempt is still open, or once another tab or a reset has closed it, but not on a later one.
  const shownSubmitError =
    submitError && (openAttemptUuid === undefined || openAttemptUuid === submitError.attemptUuid) ? submitError : null;
  const lastCompleted = attempts.find((attempt) => attempt.status === 'COMPLETED');
  const gradedAttempt = submission?.uuid === lastCompleted?.uuid ? submission : lastCompleted;
  const isFinished = gradedAttempt != null && (gradedAttempt.correct || !gradedAttempt.canRetry);
  const hasFailedAttempt = gradedAttempt != null && !gradedAttempt.correct;
  // A retry starts without the last answer's result, but keeps what helps with the next answer: the hint, the lesson
  // to read again and, for a practical task the student fixes outside this page, what it was missing.
  const showsLastResult = hasFailedAttempt && !openAttemptUuid;
  // A right answer after a wrong one does not change the score, which counts the first.
  const firstAnswerWasWrong =
    gradedAttempt?.correct && attempts.some((attempt) => attempt.status === 'COMPLETED' && attempt.correct === false);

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

  // A practical exercise is checked against what the student created in OpenMRS.
  const isPractical = exercise.exerciseType === 'CONCEPT_CREATION' || exercise.exerciseType === 'FORM_CREATION';
  const submitLabels = isPractical
    ? { idle: t('checkMyWork', 'Check my work'), busy: t('checking', 'Checking...') }
    : { idle: t('submit', 'Submit'), busy: t('submitting', 'Submitting...') };

  const handleStartExercise = async () => {
    setIsBusy(true);
    setResponse(null);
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
      const { data } = await submitExerciseAttempt(enrollment.uuid, openAttemptUuid, response);
      setSubmission(data);
      setResponse(null);
      await mutateAttempts();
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

  const instructions = getLocalizedText(language, exercise.content.instructions);
  const hint = getLocalizedText(language, exercise.content.hint);
  const shownAttemptUuid = openAttemptUuid ?? lastCompleted?.uuid;
  // What the student should know before answering for the first time.
  const attemptNotes = [
    exercise.allowRetry === false && t('oneAttemptOnly', 'This exercise allows one attempt.'),
    countsTowardScore &&
      (isPractical
        ? t('firstCheckCounts', 'The first check that finds your work counts toward your score.')
        : t('firstAnswerCounts', 'Your first answer counts toward your score.')),
  ].filter(Boolean);

  return (
    <article className={styles.exerciseContainer}>
      <h1 ref={headingRef} tabIndex={-1} dir="auto">
        {exercise.name}
      </h1>

      {instructions && (
        <p className={styles.instructions} {...languageOf(exercise.content.instructions)}>
          {instructions}
        </p>
      )}

      {!lastCompleted && attemptNotes.length > 0 && (
        <InlineNotification
          kind="info"
          title={attemptNotes[0]}
          subtitle={attemptNotes[1]}
          lowContrast
          hideCloseButton
        />
      )}

      {shownAttemptUuid && (
        <div className={styles.exerciseSection}>
          <QuestionImage exercise={exercise} />
          <ExerciseInputs
            // Each attempt, its grading, and changed content start the inputs over.
            key={`${shownAttemptUuid}:${Boolean(openAttemptUuid)}:${contentKey}`}
            exercise={exercise}
            // The inputs report the answer they show, which only an open attempt may submit.
            onResponseChange={openAttemptUuid ? setResponse : ignoreResponse}
            // A graded attempt shows its answer, and a retry starts from an empty one.
            initialResponse={openAttemptUuid ? undefined : lastCompleted?.response}
            readOnly={!openAttemptUuid || isBusy}
          />
        </div>
      )}

      {openAttemptUuid && (
        <div className={styles.submit}>
          {/* Focusable while the answer is incomplete, so that keyboard and screen reader users find it and why. */}
          <Button
            kind="primary"
            size="md"
            className={classNames({ 'cds--btn--disabled': !response })}
            aria-disabled={!response}
            aria-describedby={response ? undefined : submitReasonId}
            onClick={response ? handleSubmit : undefined}
            disabled={isBusy}
          >
            {isBusy ? submitLabels.busy : submitLabels.idle}
          </Button>
          {!response && (
            <p id={submitReasonId} className={styles.submitReason}>
              {/* A practical exercise lacks an answer only while its UUID is not one. */}
              {isPractical
                ? t('fixUuidToCheck', 'Correct the UUID, or clear it, to check your work.')
                : exercise.exerciseType === 'ORDERING'
                  ? t('moveToSubmit', 'Move the items into the right order to submit them.')
                  : t('answerToSubmit', 'Answer every part of the exercise to submit it.')}
            </p>
          )}
        </div>
      )}

      <div ref={resultRef} tabIndex={-1} className={styles.feedbackSection}>
        {shownSubmitError && (
          <InlineNotification
            kind="error"
            title={
              isPractical
                ? t('workNotChecked', 'Your work was not checked')
                : t('answerNotSubmitted', 'Your answer was not submitted')
            }
            lowContrast
            hideCloseButton
          >
            <p className={styles.notificationText} dir="auto">
              {shownSubmitError.message}
            </p>
          </InlineNotification>
        )}

        {showsLastResult && (
          <InlineNotification kind="error" title={t('wrongAnswer', 'Wrong answer')} lowContrast hideCloseButton>
            {/* As children rather than the subtitle, which takes only plain text, so that it gets its direction. */}
            {gradedAttempt.feedback && (
              <p className={styles.notificationText} dir="auto">
                {gradedAttempt.feedback}
              </p>
            )}
          </InlineNotification>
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

        {(showsLastResult || (hasFailedAttempt && isPractical)) && gradedAttempt.evaluationErrors?.length > 0 && (
          <InlineNotification
            kind="error"
            title={t('feedback', 'Feedback')}
            subtitle={gradedAttempt.evaluationErrors.join('\n')}
            lowContrast
            hideCloseButton
            className={styles.errorWithWhitespace}
          />
        )}

        {showsLastResult && gradedAttempt.correctAnswer != null && (
          <InlineNotification
            kind="info"
            title={t('theCorrectAnswer', 'The correct answer')}
            lowContrast
            hideCloseButton
          >
            <CorrectAnswer exercise={exercise} answer={gradedAttempt.correctAnswer} />
          </InlineNotification>
        )}

        {hint && hasFailedAttempt && (
          <InlineNotification kind="info" title={t('hint', 'Hint')} lowContrast hideCloseButton>
            <p className={styles.notificationText} {...languageOf(exercise.content.hint)}>
              {hint}
            </p>
          </InlineNotification>
        )}

        {isFinished && showsLastResult && (
          <InlineNotification
            kind="info"
            title={t('noAttemptsLeft', 'No attempts left')}
            subtitle={t('continueWithCourse', 'You can continue with the course.')}
            lowContrast
            hideCloseButton
          />
        )}

        {gradedAttempt?.correct && (
          <InlineNotification kind="success" title={t('correctAnswer', 'Correct answer!')} lowContrast hideCloseButton>
            {gradedAttempt.feedback && (
              <p className={styles.notificationText} dir="auto">
                {gradedAttempt.feedback}
              </p>
            )}
            {countsTowardScore && firstAnswerWasWrong && (
              <p className={styles.notificationText}>
                {t('firstWrongAnswerCounts', 'Your score counts your first answer, which was wrong.')}
              </p>
            )}
          </InlineNotification>
        )}
      </div>

      {/* After the feedback, which a student reads before trying again. */}
      {!openAttemptUuid && !isFinished && (
        <Button kind="primary" size="md" onClick={handleStartExercise} disabled={isBusy}>
          {hasFailedAttempt ? t('retryExercise', 'Retry exercise') : t('startExercise', 'Start exercise')}
        </Button>
      )}
    </article>
  );
};

/** The exercise as students see it once they start it, for an author's preview. Nothing is submitted or graded. */
export const ExercisePreview: React.FC<{ exercise: Exercise }> = ({ exercise }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const instructions = getLocalizedText(language, exercise.content.instructions);

  return (
    <article className={styles.exerciseContainer}>
      <h1 dir="auto">{exercise.name}</h1>
      {instructions && (
        <p className={styles.instructions} {...languageOf(exercise.content.instructions)}>
          {instructions}
        </p>
      )}
      <div className={styles.exerciseSection}>
        <QuestionImage exercise={exercise} />
        <ExerciseInputs exercise={exercise} onResponseChange={ignoreResponse} />
      </div>
      <p className={styles.previewNote}>{t('previewNotGraded', 'Answers are not checked in the preview.')}</p>
    </article>
  );
};

/** The image shown with the question, if the exercise has one. */
const QuestionImage: React.FC<{ exercise: Exercise }> = ({ exercise }) => {
  const { image } = exercise.content as BaseExerciseContent;
  const src = image && getMediaUrl(image);
  // Keyed by the address, so that a new file gets another chance to load.
  return src ? <MediaBlock key={src} kind="image" properties={image} src={src} /> : null;
};

interface ExerciseInputsProps {
  exercise: Exercise;
  onResponseChange: (response: unknown) => void;
  /** The answer the student submitted last, in the shape the exercise's type gives, which the inputs start from. */
  initialResponse?: unknown;
  /** Shows the answer without letting the student change it. */
  readOnly?: boolean;
}

/** Renders the inputs for the exercise's type. */
const ExerciseInputs: React.FC<ExerciseInputsProps> = ({
  exercise,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  // Kept as a string for exercise types this version does not know, which the API may still return.
  const exerciseType: string = exercise.exerciseType;
  const props = { onResponseChange, readOnly };

  switch (exercise.exerciseType) {
    case 'MULTIPLE_CHOICE':
      return (
        <MultipleChoice
          content={exercise.content}
          initialResponse={initialResponse as MultipleChoiceResponse}
          {...props}
        />
      );
    case 'TRUE_FALSE':
      return <TrueFalse content={exercise.content} initialResponse={initialResponse as TrueFalseResponse} {...props} />;
    case 'FILL_IN_BLANK':
      return (
        <FillInBlank content={exercise.content} initialResponse={initialResponse as FillInBlankResponse} {...props} />
      );
    case 'MATCHING':
      return <Matching content={exercise.content} initialResponse={initialResponse as MatchingResponse} {...props} />;
    case 'ORDERING':
      return <Ordering content={exercise.content} initialResponse={initialResponse as OrderingResponse} {...props} />;
    case 'CONCEPT_CREATION':
      return (
        <ConceptCreation
          content={exercise.content}
          initialResponse={initialResponse as ConceptCreationResponse}
          decimalSeparator={exercise.decimalSeparator}
          {...props}
        />
      );
    case 'FORM_CREATION':
      return (
        <FormCreation content={exercise.content} initialResponse={initialResponse as FormCreationResponse} {...props} />
      );
    default:
      return (
        <p className={styles.unknownType}>
          {t('unknownExerciseType', 'Unknown exercise type: {{type}}', { type: exerciseType })}
        </p>
      );
  }
};

export default ExerciseViewer;
