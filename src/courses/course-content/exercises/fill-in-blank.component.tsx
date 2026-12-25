import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { type FillInBlankContent, type FillInBlankResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText, isSameAnswer } from '../../../utils/helpers';
import { type AnswerInputProps } from './answer-input';
import styles from './fill-in-blank.scss';

/** A blank, which the text marks as {1}, {2} and so on, capturing its id. */
export const blankPattern = /\{([1-9][0-9]*)\}/g;

const FillInBlank: React.FC<AnswerInputProps<FillInBlankContent, FillInBlankResponse>> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t, i18n } = useTranslation();
  const id = useId();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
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
        .map(([id, text]) => [id, content.options.findIndex((option) => isSameAnswer(option.en, text))])
        .filter(([, optionIndex]) => optionIndex !== -1),
    ),
  );

  const reportAnswers = (newAnswers: Record<string, number>) => {
    const filledIds = blankIds.filter((blankId) => blankId in newAnswers);
    onResponseChange(
      Object.fromEntries(filledIds.map((blankId) => [blankId, content.options[newAnswers[blankId]].en])),
      filledIds.length === blankIds.length,
    );
  };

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

  // The sentence takes the language and direction of its text; the select's own words keep the page's.
  const pageLanguage = { lang: i18n.language, dir: i18n.dir() };

  return (
    <div className={styles.text} {...languageOf(content.text)}>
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
            id={`${id}-blank-${index}`}
            className={styles.blank}
            labelText={<span {...pageLanguage}>{t('blankNumber', 'Blank {{number}}', { number: blankId })}</span>}
            hideLabel
            inline
            size="sm"
            value={answers[blankId] ?? ''}
            onChange={(event) => handleChange(blankId, event.target.value)}
            readOnly={readOnly}
          >
            <SelectItem value="" text={t('chooseAnswer', 'Choose an answer')} {...pageLanguage} />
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
