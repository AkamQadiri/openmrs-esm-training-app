import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button, Form, TextArea, RadioButtonGroup, RadioButton, SkeletonText, Tag } from '@carbon/react';
import { ConfigurableLink, ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import { InlineNotification } from '../../components';
import { submitCourseFeedback, useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment, useFirstTryResults } from '../../resources/enrollment.resource';
import { type CourseModule } from '../../types';
import {
  countsTowardScore,
  formatOptionalDate,
  formatPercentage,
  getErrorMessage,
  hasCertificate,
  translateCharacterCounter,
} from '../../utils/helpers';
import { useUnsavedChangesPrompt } from '../../utils/unsaved-changes';
import styles from './course-completion.scss';

type RatingName = 'clarityRating' | 'difficultyRating' | 'usefulnessRating' | 'overallRating';

interface RatingInputProps {
  label: string;
  name: RatingName;
  value: number;
  onChange: (value: number) => void;
  scaleDescription: string;
}

const ratings = ['1', '2', '3', '4', '5'];

/** The longest comment the server saves. */
const maxCommentLength = 5000;

const RatingInput: React.FC<RatingInputProps> = ({ label, name, value, onChange, scaleDescription }) => (
  <RadioButtonGroup
    legendText={label}
    name={name}
    valueSelected={value.toString()}
    onChange={(selectedValue: string) => onChange(parseInt(selectedValue, 10))}
    orientation="horizontal"
    helperText={scaleDescription}
  >
    {ratings.map((rating) => (
      <RadioButton key={rating} id={`${name}-${rating}`} labelText={rating} value={rating} />
    ))}
  </RadioButtonGroup>
);

interface FirstTriesProps {
  /** The course's exercises that the student answered. */
  modules: Array<CourseModule>;
  firstTryResults: Map<string, boolean>;
  /** Every module of the course, which tell the exercises that count toward the score. */
  courseModules: Array<CourseModule>;
}

/**
 * Whether the student's first answer to each exercise was right, which is what the score counts, so that a wrong first
 * answer put right later is not mistaken for one that counts.
 */
const FirstTries: React.FC<FirstTriesProps> = ({ modules, firstTryResults, courseModules }) => {
  const { t } = useTranslation();
  if (modules.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="first-tries-title">
      <h2 id="first-tries-title" className={styles.sectionTitle}>
        {t('yourFirstAnswers', 'Your first answers')}
      </h2>
      <p className={styles.firstTriesNote}>
        {courseModules.some((module) => module.required)
          ? t('firstAnswerToRequiredCounts', 'Your first answer to each required exercise counts toward your score.')
          : t('firstAnswerToEachCounts', 'Your first answer to each exercise counts toward your score.')}
      </p>
      <ul className={styles.firstTries}>
        {modules.map((module) => {
          const isRight = firstTryResults.get(module.exercise.uuid);
          return (
            <li key={module.uuid} className={styles.firstTry}>
              <span dir="auto">{module.display}</span>
              <Tag type={isRight ? 'green' : 'red'} size="sm">
                {isRight ? t('right', 'Right') : t('wrong', 'Wrong')}
              </Tag>
              {!countsTowardScore(courseModules, module) && (
                <span className={styles.unscored}>{t('notInScore', 'Not in the score')}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/** Where a student lands after finishing a course: the date they finished it, their certificate and the feedback form. */
const CourseCompletion: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const { courseStructure: course, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const { enrollment, isLoading: isLoadingEnrollment, error: enrollmentError } = useEnrollment(courseUuid);
  const {
    firstTryResults,
    isLoading: isLoadingFirstTries,
    error: firstTriesError,
  } = useFirstTryResults(enrollment?.uuid);
  const {
    feedback: existingFeedback,
    mutate: mutateFeedback,
    isLoading: isLoadingFeedback,
    error: feedbackError,
  } = useCourseFeedback(enrollment?.uuid);

  const [ratingValues, setRatingValues] = useState<Record<RatingName, number>>({
    clarityRating: 0,
    difficultyRating: 0,
    usefulnessRating: 0,
    overallRating: 0,
  });
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const setHasUnsavedChanges = useUnsavedChangesPrompt();
  useEffect(() => {
    if (existingFeedback) {
      setHasUnsavedChanges(false);
    }
  }, [existingFeedback, setHasUnsavedChanges]);

  const isFormValid = Object.values(ratingValues).every((value) => value > 0);
  const ratingInputs: Array<Omit<RatingInputProps, 'value' | 'onChange'>> = [
    {
      name: 'clarityRating',
      label: t('clarityRating', 'Clarity rating'),
      scaleDescription: t('clarityRatingScale', '1 = very unclear, 5 = very clear'),
    },
    {
      name: 'difficultyRating',
      label: t('difficultyRating', 'Difficulty rating'),
      scaleDescription: t('difficultyRatingScale', '1 = very easy, 5 = very difficult'),
    },
    {
      name: 'usefulnessRating',
      label: t('usefulnessRating', 'Usefulness rating'),
      scaleDescription: t('usefulnessRatingScale', '1 = not useful, 5 = very useful'),
    },
    {
      name: 'overallRating',
      label: t('overallRating', 'Overall rating'),
      scaleDescription: t('overallRatingScale', '1 = very poor, 5 = excellent'),
    },
  ];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await submitCourseFeedback(enrollment.uuid, {
        ...ratingValues,
        comment: comment.trim() || undefined,
      });
      mutateFeedback();
      setHasUnsavedChanges(false);

      showSnackbar({
        title: t('feedbackSubmitted', 'Feedback submitted successfully'),
        kind: 'success',
        isLowContrast: true,
      });

      navigate({ to: `${window.spaBase}/training/dashboard` });
    } catch (err) {
      setSubmitError(getErrorMessage(t, err));
      // The student may have given feedback in another tab.
      mutateFeedback();
    } finally {
      setIsSubmitting(false);
    }
  };

  let title = t('courseCompleted', 'Course completed');
  if (!enrollment?.dateCompleted) {
    title = t('courseNotCompleted', 'Course not completed');
  } else if (enrollment.passed === false) {
    title = t('courseNotPassed', 'Course not passed');
  }

  if (isLoadingCourse || isLoadingEnrollment || isLoadingFirstTries || isLoadingFeedback) {
    return (
      <div className={styles.completionCard} aria-busy="true">
        <SkeletonText heading />
      </div>
    );
  }

  if (courseError || enrollmentError || firstTriesError || feedbackError) {
    return (
      <ErrorState headerTitle={title} error={courseError ?? enrollmentError ?? firstTriesError ?? feedbackError} />
    );
  }

  return (
    // Laid out like a lesson or an exercise: the course name above the title, on a card.
    <div className={styles.completionCard}>
      <header className={styles.completionHeader}>
        <ConfigurableLink
          to={`${window.spaBase}/training/courses/${courseUuid}`}
          className={styles.courseLink}
          dir="auto"
        >
          {course?.name}
        </ConfigurableLink>
        <h1>{title}</h1>
      </header>

      {!enrollment?.dateCompleted ? (
        <InlineNotification
          kind="info"
          title={t('completeCourseFirst', 'Complete the course to see your certificate and give feedback')}
          lowContrast
          hideCloseButton
        />
      ) : (
        <>
          <div className={styles.completed}>
            <p>
              {enrollment.score != null
                ? t('completedOnWithScore', 'You completed this course on {{date}}. Your score is {{score}}.', {
                    date: formatOptionalDate(enrollment.dateCompleted),
                    score: formatPercentage(enrollment.score),
                    interpolation: { escapeValue: false },
                  })
                : t('completedOn', 'You completed this course on {{date}}.', {
                    date: formatOptionalDate(enrollment.dateCompleted),
                    interpolation: { escapeValue: false },
                  })}
            </p>
            <div className={styles.completedActions}>
              {hasCertificate(enrollment) && (
                <Button
                  kind="tertiary"
                  onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/certificate` })}
                >
                  {t('viewCertificate', 'View certificate')}
                </Button>
              )}
              {/* The dashboard offers the next course to continue, or the catalog when there is none. */}
              <Button kind="ghost" onClick={() => navigate({ to: `${window.spaBase}/training/dashboard` })}>
                {t('goToDashboard', 'Go to the dashboard')}
              </Button>
            </div>
          </div>
          <FirstTries
            modules={(course?.modules ?? []).filter((module) => firstTryResults.has(module.exercise?.uuid))}
            firstTryResults={firstTryResults}
            courseModules={course?.modules ?? []}
          />
          {enrollment.revoked && (
            <InlineNotification
              kind="warning"
              lowContrast
              hideCloseButton
              title={t('certificateWasRevoked', 'This certificate was revoked')}
            />
          )}
          {enrollment.passed === false && (
            <InlineNotification
              kind="warning"
              lowContrast
              hideCloseButton
              title={t('belowPassMark', 'Your score is below the pass mark of {{passMark}}', {
                passMark: formatPercentage(enrollment.passMark),
              })}
              subtitle={t(
                'belowPassMarkHelp',
                'You get a certificate once you pass. Ask your supervisor to reset the course so that you can take it again. The exercises ask the same questions.',
              )}
            />
          )}

          <h2 className={styles.sectionTitle}>{t('courseFeedback', 'Course feedback')}</h2>
          {existingFeedback ? (
            <InlineNotification
              kind="info"
              title={t('feedbackAlreadyGiven', 'You have already given feedback on this course')}
              lowContrast
              hideCloseButton
            />
          ) : (
            <Form onSubmit={handleSubmit} className={styles.feedbackForm}>
              {submitError && (
                <InlineNotification
                  kind="error"
                  title={t('failedToSubmitFeedback', 'Failed to submit feedback')}
                  subtitle={submitError}
                  lowContrast
                />
              )}

              <p className={styles.ratingsHelp}>
                {t(
                  'ratingsRequired',
                  'Rate each of the four questions to submit your feedback. The comment is optional.',
                )}
              </p>
              <div className={styles.ratings}>
                {ratingInputs.map((input) => (
                  <RatingInput
                    key={input.name}
                    {...input}
                    value={ratingValues[input.name]}
                    onChange={(value) => {
                      setHasUnsavedChanges(true);
                      setRatingValues((current) => ({ ...current, [input.name]: value }));
                    }}
                  />
                ))}
              </div>

              <TextArea
                id="comment"
                labelText={t('comments', 'Comments')}
                placeholder={t('optionalComments', 'Optional comments')}
                value={comment}
                onChange={(e) => {
                  setHasUnsavedChanges(true);
                  setComment(e.target.value);
                }}
                rows={4}
                maxCount={maxCommentLength}
                enableCounter
                translateWithId={translateCharacterCounter(t)}
              />

              <Button type="submit" kind="primary" disabled={!isFormValid || isSubmitting}>
                {isSubmitting ? t('submitting', 'Submitting...') : t('submitFeedback', 'Submit feedback')}
              </Button>
            </Form>
          )}
        </>
      )}
    </div>
  );
};

export default CourseCompletion;
