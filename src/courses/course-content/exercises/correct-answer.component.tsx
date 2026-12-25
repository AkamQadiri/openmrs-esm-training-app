import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  type FillInBlankResponse,
  type LocalizedText,
  type MatchingResponse,
  type MultipleChoiceResponse,
  type OrderingResponse,
  type Question,
  type TrueFalseResponse,
} from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { getLocalizedText, isSameAnswer } from '../../../utils/helpers';
import { blankPattern } from './fill-in-blank.component';
import { type SingleQuestion } from './question-inputs.component';
import styles from './exercise-viewer.scss';

interface CorrectAnswerProps {
  question: SingleQuestion;
  /** The right answer in the shape of a response to the question. */
  answer: unknown;
}

/** Shows the right answer to a question in the words the student saw, as the text of a notification. */
const CorrectAnswer: React.FC<CorrectAnswerProps> = ({ question, answer }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const localize = (text: LocalizedText | undefined) => getLocalizedText(language, text);

  const { type, content } = question as Question;

  switch (type) {
    case 'MULTIPLE_CHOICE': {
      const { selectedOptions } = answer as MultipleChoiceResponse;
      const texts = content.options
        .filter((option) => selectedOptions.includes(option.id))
        .map((option) => localize(option.text));
      return texts.length === 1 ? (
        <span className={styles.answerText}>{texts[0]}</span>
      ) : (
        <ul className={styles.answerList}>
          {texts.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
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
      const parts = localize(content.text).split(blankPattern);
      // The answers are the English texts of the options, shown in the language the options are shown in.
      const optionText = (english: string) =>
        localize(content.options.find((option) => isSameAnswer(option.en, english))) || english;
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
          {content.leftItems.map((left) => (
            <React.Fragment key={left.id}>
              <dt>{localize(left.text)}</dt>
              <dd>{localize(content.rightItems.find((right) => right.id === matches[left.id])?.text)}</dd>
            </React.Fragment>
          ))}
        </dl>
      );
    }
    case 'ORDERING': {
      const { order } = answer as OrderingResponse;
      return (
        <ol className={styles.answerList}>
          {order.map((id) => (
            <li key={id}>{localize(content.items.find((item) => item.id === id)?.text)}</li>
          ))}
        </ol>
      );
    }
  }
};

export default CorrectAnswer;
