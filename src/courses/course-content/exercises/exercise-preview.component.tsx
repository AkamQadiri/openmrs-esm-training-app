import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { InlineNotification } from '../../../components';
import { checkResponse } from '../../../resources/exercise.resource';
import { type Exercise, type ExerciseGrade } from '../../../types';
import { getErrorMessage } from '../../../utils/helpers';
import ExerciseInputs, { isPractical } from './exercise-inputs.component';
import { EvaluationErrors, GradeNotification } from './grade-notification.component';
import { Instructions } from './question-inputs.component';
import styles from './exercise-viewer.scss';

interface ExercisePreviewProps {
  exercise: Exercise;
  /** Whether the exercise is shown as it is saved, which is what the server checks an answer against. */
  isSaved: boolean;
}

/**
 * The exercise as students see it once they start it, for its author, who can have an answer checked. Nothing is
 * recorded.
 */
const ExercisePreview: React.FC<ExercisePreviewProps> = ({ exercise, isSaved }) => {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState<{ response: unknown; isComplete: boolean } | null>(null);
  const [grade, setGrade] = useState<ExerciseGrade | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  // Counts the tries, each of which starts the inputs over.
  const [round, setRound] = useState(0);

  const check = async () => {
    setIsChecking(true);
    setError(null);
    try {
      const { data } = await checkResponse(exercise.uuid, answer.response);
      setGrade(data);
    } catch (error) {
      setError(getErrorMessage(t, error));
    } finally {
      setIsChecking(false);
    }
  };

  const startOver = () => {
    setAnswer(null);
    setGrade(null);
    setRound(round + 1);
  };

  return (
    <article className={styles.exerciseContainer}>
      <h1 dir="auto">{exercise.name}</h1>
      <Instructions content={exercise.content} />
      <ExerciseInputs
        key={round}
        exercise={exercise}
        shuffleSeed={`preview ${round}`}
        onResponseChange={(response, isComplete) => setAnswer({ response, isComplete })}
        readOnly={isChecking || grade != null}
        gradedAttempt={grade ?? undefined}
      />
      {grade ? (
        <Button kind="tertiary" size="md" className={styles.checkButton} onClick={startOver}>
          {t('tryAgain', 'Try again')}
        </Button>
      ) : isSaved ? (
        <Button
          kind="tertiary"
          size="md"
          className={styles.checkButton}
          onClick={check}
          disabled={!answer?.isComplete || isChecking}
        >
          {isPractical(exercise) ? t('checkMyWork', 'Check my work') : t('checkAnswer', 'Check answer')}
        </Button>
      ) : (
        <p className={styles.previewNote}>{t('saveToCheckAnswers', 'Save the exercise to check answers here.')}</p>
      )}
      <div className={styles.feedbackSection}>
        {error && (
          <InlineNotification
            kind="error"
            title={t('answerNotChecked', 'The answer was not checked')}
            subtitle={error}
            lowContrast
            hideCloseButton
          />
        )}
        {grade && (
          <>
            <GradeNotification
              title={grade.correct ? t('correctAnswer', 'Correct answer!') : t('wrongAnswer', 'Wrong answer')}
              grade={grade}
              content={exercise.content}
            />
            <EvaluationErrors grade={grade} />
          </>
        )}
      </div>
    </article>
  );
};

export default ExercisePreview;
