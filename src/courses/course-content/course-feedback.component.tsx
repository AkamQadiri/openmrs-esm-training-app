import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button, Form, TextArea, InlineNotification, RadioButtonGroup, RadioButton, SkeletonText } from '@carbon/react';
import { ConfigurableLink, ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import { submitCourseFeedback, useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { getErrorMessage } from '../../utils/helpers';
import styles from './course-feedback.scss';

interface RatingInputProps {
  label: string;
  name: string;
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

const CourseFeedback: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const { courseStructure: course, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const { enrollment, isLoading: isLoadingEnrollment, error: enrollmentError } = useEnrollment(courseUuid);
  const {
    feedback: existingFeedback,
    mutate: mutateFeedback,
    isLoading: isLoadingFeedback,
    error: feedbackError,
  } = useCourseFeedback(enrollment?.uuid);

  const [clarityRating, setClarityRating] = useState(0);
  const [difficultyRating, setDifficultyRating] = useState(0);
  const [usefulnessRating, setUsefulnessRating] = useState(0);
  const [overallRating, setOverallRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isFormValid = clarityRating > 0 && difficultyRating > 0 && usefulnessRating > 0 && overallRating > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await submitCourseFeedback(enrollment.uuid, {
        clarityRating,
        difficultyRating,
        usefulnessRating,
        overallRating,
        comment: comment.trim() || undefined,
      });
      mutateFeedback();

      showSnackbar({
        title: t('feedbackSubmitted', 'Feedback submitted successfully'),
        kind: 'success',
        isLowContrast: true,
      });

      navigate({ to: `${window.spaBase}/training/courses` });
    } catch (err) {
      setSubmitError(getErrorMessage(err, t('failedToSubmitFeedback', 'Failed to submit feedback')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = t('courseFeedback', 'Course feedback');

  if (isLoadingCourse || isLoadingEnrollment || isLoadingFeedback) {
    return (
      <article className={styles.feedbackContainer} aria-busy="true">
        <section className={styles.feedbackCard}>
          <SkeletonText heading />
        </section>
      </article>
    );
  }

  if (courseError || enrollmentError || feedbackError) {
    return <ErrorState headerTitle={title} error={courseError ?? enrollmentError ?? feedbackError} />;
  }

  return (
    // Laid out like a lesson or an exercise: the course name above the title, on a card.
    <article className={styles.feedbackContainer}>
      <section className={styles.feedbackCard}>
        <header className={styles.feedbackHeader}>
          <ConfigurableLink to={`${window.spaBase}/training/courses/${courseUuid}`} className={styles.courseLink}>
            {course?.name}
          </ConfigurableLink>
          <h1>{title}</h1>
        </header>

        {!enrollment?.dateCompleted || existingFeedback ? (
          <InlineNotification
            kind="info"
            title={
              existingFeedback
                ? t('feedbackAlreadyGiven', 'You have already given feedback on this course')
                : t('completeCourseForFeedback', 'Complete the course to give feedback on it')
            }
            lowContrast
            hideCloseButton
          />
        ) : (
          <Form onSubmit={handleSubmit} className={styles.feedbackForm}>
            {submitError && (
              <InlineNotification kind="error" title={t('error', 'Error')} subtitle={submitError} lowContrast />
            )}

            <RatingInput
              label={t('clarityRating', 'Clarity rating')}
              name="clarityRating"
              value={clarityRating}
              onChange={setClarityRating}
              scaleDescription={t('clarityRatingScale', '1 = very unclear, 5 = very clear')}
            />

            <RatingInput
              label={t('difficultyRating', 'Difficulty rating')}
              name="difficultyRating"
              value={difficultyRating}
              onChange={setDifficultyRating}
              scaleDescription={t('difficultyRatingScale', '1 = very easy, 5 = very difficult')}
            />

            <RatingInput
              label={t('usefulnessRating', 'Usefulness rating')}
              name="usefulnessRating"
              value={usefulnessRating}
              onChange={setUsefulnessRating}
              scaleDescription={t('usefulnessRatingScale', '1 = not useful, 5 = very useful')}
            />

            <RatingInput
              label={t('overallRating', 'Overall rating')}
              name="overallRating"
              value={overallRating}
              onChange={setOverallRating}
              scaleDescription={t('overallRatingScale', '1 = very poor, 5 = excellent')}
            />

            <TextArea
              id="comment"
              labelText={t('comments', 'Comments')}
              placeholder={t('optionalComments', 'Optional comments')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              maxCount={maxCommentLength}
              enableCounter
            />

            <Button type="submit" kind="primary" disabled={!isFormValid || isSubmitting}>
              {isSubmitting ? t('submitting', 'Submitting...') : t('submitFeedback', 'Submit feedback')}
            </Button>
          </Form>
        )}
      </section>
    </article>
  );
};

export default CourseFeedback;
