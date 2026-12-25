import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification } from '../../../components';
import { type Grade, type LocalizedText, type MultipleChoiceContent } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import CorrectAnswer from './correct-answer.component';
import { type SingleQuestion } from './question-inputs.component';
import styles from './exercise-viewer.scss';

interface GradeNotificationProps {
  title: string;
  grade: Grade;
  /** The content of the exercise or question, whose options the messages about them name. */
  content: object;
  children?: React.ReactNode;
}

/** Says whether an answer is right, with the author's message for it and for each option that was chosen. */
export const GradeNotification: React.FC<GradeNotificationProps> = ({ title, grade, content, children }) => {
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const { options, multipleAnswers } = content as Partial<MultipleChoiceContent>;
  const { feedback, optionFeedback } = grade;

  return (
    <InlineNotification kind={grade.correct ? 'success' : 'error'} title={title} lowContrast hideCloseButton>
      {/* As children rather than the subtitle, which takes only plain text, so that each gets its direction. */}
      {feedback && (
        <p className={styles.answerText} dir="auto">
          {feedback}
        </p>
      )}
      {optionFeedback &&
        options
          ?.filter((option) => optionFeedback[option.id])
          .map((option) => (
            <p key={option.id} className={styles.answerText} dir="auto">
              {multipleAnswers && (
                <strong {...languageOf(option.text)}>{getLocalizedText(language, option.text)}: </strong>
              )}
              {optionFeedback[option.id]}
            </p>
          ))}
      {children}
    </InlineNotification>
  );
};

/** Why the answer is wrong, if the grade says so. */
export const EvaluationErrors: React.FC<{ grade: Grade }> = ({ grade: { evaluationErrors } }) => {
  const { t } = useTranslation();
  return evaluationErrors?.length > 0 ? (
    <InlineNotification
      kind="error"
      title={t('feedback', 'Feedback')}
      subtitle={evaluationErrors.join('\n')}
      lowContrast
      hideCloseButton
      className={styles.errorWithWhitespace}
    />
  ) : null;
};

export const CorrectAnswerNotification: React.FC<{ question: SingleQuestion; answer: unknown }> = (props) => {
  const { t } = useTranslation();
  return (
    <InlineNotification kind="info" title={t('theCorrectAnswer', 'The correct answer')} lowContrast hideCloseButton>
      <CorrectAnswer {...props} />
    </InlineNotification>
  );
};

/** The author's hint, if there is one. */
export const HintNotification: React.FC<{ hint: LocalizedText | undefined }> = ({ hint }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const text = getLocalizedText(language, hint);
  return text ? (
    <InlineNotification kind="info" title={t('hint', 'Hint')} lowContrast hideCloseButton>
      <p className={styles.answerText} {...languageOf(hint)}>
        {text}
      </p>
    </InlineNotification>
  ) : null;
};
