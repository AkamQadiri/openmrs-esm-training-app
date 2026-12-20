import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { type FillInBlankContent, type FillInBlankResponse } from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import styles from './fill-in-blank.scss';

interface FillInBlankProps {
  content: FillInBlankContent;
  /** Receives the option text in each blank, by blank id, or null until every blank is filled. */
  onResponseChange: (response: FillInBlankResponse | null) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: FillInBlankResponse;
  readOnly?: boolean;
}

/** A blank, which the text marks as {1}, {2} and so on, capturing its id. */
export const blankPattern = /\{([1-9][0-9]*)\}/g;

const FillInBlank: React.FC<FillInBlankProps> = ({ content, onResponseChange, initialResponse, readOnly = false }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  // Splitting on the blanks puts the id of each blank at an odd index, between the texts around it.
  const parts = getLocalizedText(language, content.text).split(blankPattern);
  const blankIds = parts.filter((_, index) => index % 2 === 1);
  const optionTexts = content.options.map((option) => getLocalizedText(language, option));
  // The index of the option chosen for each blank id. Each option fills one blank at most.
  const [answers, setAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      Object.entries(initialResponse ?? {})
        // A blank removed from the exercise since the answer was submitted is left out.
        .filter(([id]) => blankIds.includes(id))
        // The text is in the language the student answered in, which may not be the current one.
        .map(([id, text]) => [id, content.options.findIndex((option) => Object.values(option).includes(text))])
        .filter(([, optionIndex]) => optionIndex !== -1),
    ),
  );

  const reportAnswers = (newAnswers: Record<string, number>) => {
    const isComplete = blankIds.every((id) => id in newAnswers);
    onResponseChange(isComplete ? Object.fromEntries(blankIds.map((id) => [id, optionTexts[newAnswers[id]]])) : null);
  };

  // A retry starts from the last answer, which can be submitted again unchanged.
  useEffect(() => {
    reportAnswers(answers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (blankId: string, value: string) => {
    // Carbon's read-only select still changes on a typed letter, Home or End.
    if (readOnly) {
      return;
    }
    const newAnswers = { ...answers };
    if (value === '') {
      delete newAnswers[blankId];
    } else {
      newAnswers[blankId] = Number(value);
    }
    setAnswers(newAnswers);
    reportAnswers(newAnswers);
  };

  return (
    <div className={styles.text}>
      {parts.map((part, index) => {
        if (index % 2 === 0) {
          return <React.Fragment key={index}>{part}</React.Fragment>;
        }
        const blankId = part;

        const usedByOtherBlanks = Object.entries(answers)
          .filter(([id]) => id !== blankId)
          .map(([, optionIndex]) => optionIndex);

        return (
          <Select
            key={index}
            id={`blank-${index}`}
            className={styles.blank}
            labelText={t('blankNumber', 'Blank {{number}}', { number: blankId })}
            hideLabel
            inline
            size="sm"
            value={answers[blankId] ?? ''}
            onChange={(event) => handleChange(blankId, event.target.value)}
            readOnly={readOnly}
          >
            <SelectItem value="" text={t('chooseAnswer', 'Choose an answer')} />
            {optionTexts.map(
              (optionText, optionIndex) =>
                !usedByOtherBlanks.includes(optionIndex) && (
                  <SelectItem key={optionIndex} value={optionIndex} text={optionText} />
                ),
            )}
          </Select>
        );
      })}
    </div>
  );
};

export default FillInBlank;
