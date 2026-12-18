import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentLanguage } from '../../../utils/content-language';
import { Select, SelectItem } from '@carbon/react';
import { type FillInBlankContent, type FillInBlankResponse } from '../../../types';
import { getLocalizedText } from '../../../utils/helpers';
import styles from './fill-in-blank.scss';

interface FillInBlankProps {
  content: FillInBlankContent;
  /** Receives the option text in each blank, by blank id, or null until every blank is filled. */
  onResponseChange: (response: FillInBlankResponse | null) => void;
  /** The answer the student submitted, shown once the exercise is finished. */
  submittedResponse?: FillInBlankResponse;
  readOnly?: boolean;
}

/** Blanks are written in the text as {1}, {2} and so on. */
const blankPattern = /\{([1-9][0-9]*)\}/;
const blankSeparator = /(\{[1-9][0-9]*\})/;

const FillInBlank: React.FC<FillInBlankProps> = ({
  content,
  onResponseChange,
  submittedResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const parts = getLocalizedText(language, content.text).split(blankSeparator);
  const blankIds = parts.map((part) => part.match(blankPattern)?.[1]).filter(Boolean);
  const optionTexts = content.options.map((option) => getLocalizedText(language, option));
  // The index of the option chosen for each blank id. Each option fills one blank at most.
  const [answers, setAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      Object.entries(submittedResponse ?? {})
        // The text is in the language the student answered in, which may not be the current one.
        .map(([id, text]) => [id, content.options.findIndex((option) => Object.values(option).includes(text))])
        .filter(([, optionIndex]) => optionIndex !== -1),
    ),
  );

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

    const isComplete = blankIds.every((id) => id in newAnswers);
    onResponseChange(
      isComplete
        ? Object.fromEntries(Object.entries(newAnswers).map(([id, optionIndex]) => [id, optionTexts[optionIndex]]))
        : null,
    );
  };

  return (
    <div className={styles.text}>
      {parts.map((part, index) => {
        const blankId = part.match(blankPattern)?.[1];
        if (!blankId) {
          return <span key={index}>{part}</span>;
        }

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
