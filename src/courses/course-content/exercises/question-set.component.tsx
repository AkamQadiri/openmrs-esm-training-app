import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ExerciseGrade, type QuestionSetContent, type QuestionSetResponse } from '../../../types';
import { type AnswerInputProps } from './answer-input';
import {
  CorrectAnswerNotification,
  EvaluationErrors,
  GradeNotification,
  HintNotification,
} from './grade-notification.component';
import QuestionInputs, { Instructions, QuestionImage } from './question-inputs.component';
import styles from './question-set.scss';

interface QuestionSetProps extends AnswerInputProps<QuestionSetContent, QuestionSetResponse> {
  shuffleSeed: string;
  /**
   * The grade of the answer shown or, while the student tries again, of their last one, whose right answers they keep.
   */
  grade?: ExerciseGrade;
  /** The answer that the grade is of. */
  gradedResponse?: QuestionSetResponse;
  /** The right answers, once the student can see them. */
  correctAnswer?: QuestionSetResponse;
}

const QuestionSet: React.FC<QuestionSetProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
  shuffleSeed,
  grade,
  gradedResponse,
  correctAnswer,
}) => {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<string, { response: unknown; isComplete: boolean }>>({});

  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      onResponseChange(
        { answers: Object.fromEntries(Object.entries(answers).map(([id, { response }]) => [id, response])) },
        content.questions.every(({ id }) => answers[id]?.isComplete),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);

  return (
    <ol className={styles.questions}>
      {content.questions.map((question, index) => {
        const { id } = question;
        const questionGrade = grade?.questions?.find((candidate) => candidate.id === id);
        // An answer that lost a part, as the author changed the question since, can be given again.
        const isKept =
          !readOnly &&
          questionGrade?.correct &&
          answers[id]?.isComplete &&
          JSON.stringify(answers[id].response) === JSON.stringify(gradedResponse?.answers[id]);

        return (
          <li key={id} className={styles.question}>
            <p className={styles.questionNumber}>
              {t('questionNumberOfTotal', 'Question {{number}} of {{total}}', {
                number: index + 1,
                total: content.questions.length,
              })}
            </p>
            <Instructions content={question.content} />
            <QuestionImage content={question.content} />
            <QuestionInputs
              question={question}
              initialResponse={initialResponse?.answers?.[id]}
              shuffleSeed={`${shuffleSeed}:${id}`}
              readOnly={readOnly || isKept}
              onResponseChange={(response, isComplete) =>
                setAnswers((current) => ({ ...current, [id]: { response, isComplete } }))
              }
            />
            {questionGrade && (readOnly || isKept) && (
              <GradeNotification
                title={questionGrade.correct ? t('correct', 'Correct') : t('wrong', 'Wrong')}
                grade={questionGrade}
                content={question.content}
              />
            )}
            {readOnly && questionGrade && <EvaluationErrors grade={questionGrade} />}
            {readOnly && questionGrade?.correct === false && correctAnswer?.answers[id] != null && (
              <CorrectAnswerNotification question={question} answer={correctAnswer.answers[id]} />
            )}
            {questionGrade?.correct === false && <HintNotification hint={question.content.hint} />}
          </li>
        );
      })}
    </ol>
  );
};

export default QuestionSet;
