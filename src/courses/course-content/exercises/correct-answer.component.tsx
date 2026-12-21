import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Exercise,
  type FillInBlankResponse,
  type LocalizedText,
  type MatchingResponse,
  type MultipleChoiceResponse,
  type OrderingResponse,
  type TrueFalseResponse,
} from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { getLocalizedText, isSameAnswer } from '../../../utils/helpers';
import { blankPattern } from './fill-in-blank.component';
import styles from './exercise-viewer.scss';

interface CorrectAnswerProps {
  exercise: Exercise;
  /** The right answer in the shape of a response to the exercise. */
  answer: unknown;
}

/** Shows the right answer to an exercise in the words the student saw, as the text of a notification. */
const CorrectAnswer: React.FC<CorrectAnswerProps> = ({ exercise, answer }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const localize = (text: LocalizedText | undefined) => getLocalizedText(language, text);

  switch (exercise.exerciseType) {
    case 'MULTIPLE_CHOICE': {
      const { selectedOption } = answer as MultipleChoiceResponse;
      return (
        <span className={styles.answerText}>
          {localize(exercise.content.options.find((option) => option.id === selectedOption)?.text)}
        </span>
      );
    }
    case 'TRUE_FALSE':
      return (
        <span className={styles.answerText}>
          {(answer as TrueFalseResponse).answer ? t('true', 'True') : t('false', 'False')}
        </span>
      );
    case 'FILL_IN_BLANK': {
      const blanks = answer as FillInBlankResponse;
      // The blank ids are at the odd indexes, as in the exercise.
      const parts = localize(exercise.content.text).split(blankPattern);
      // The answers are the English texts of the options, shown in the language the options are shown in.
      const optionText = (english: string) =>
        localize(exercise.content.options.find((option) => isSameAnswer(option.en, english))) || english;
      return (
        <span className={styles.answerText}>
          {parts.map((part, index) =>
            index % 2 === 0 ? part : <strong key={index}>{optionText(blanks[part])}</strong>,
          )}
        </span>
      );
    }
    case 'MATCHING': {
      const matches = answer as MatchingResponse;
      return (
        <dl className={styles.answerPairs}>
          {exercise.content.leftItems.map((left) => (
            <React.Fragment key={left.id}>
              <dt>{localize(left.text)}</dt>
              <dd>{localize(exercise.content.rightItems.find((right) => right.id === matches[left.id])?.text)}</dd>
            </React.Fragment>
          ))}
        </dl>
      );
    }
    case 'ORDERING': {
      const { order } = answer as OrderingResponse;
      return (
        <ol className={styles.answerOrder}>
          {order.map((id) => (
            <li key={id}>{localize(exercise.content.items.find((item) => item.id === id)?.text)}</li>
          ))}
        </ol>
      );
    }
    default:
      return null;
  }
};

export default CorrectAnswer;
