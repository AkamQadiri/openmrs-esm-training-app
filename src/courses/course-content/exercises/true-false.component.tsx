import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type TrueFalseContent, type TrueFalseResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';

interface TrueFalseProps {
  content: TrueFalseContent;
  onResponseChange: (response: TrueFalseResponse) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: TrueFalseResponse;
  readOnly?: boolean;
}

const TrueFalse: React.FC<TrueFalseProps> = ({ content, onResponseChange, initialResponse, readOnly = false }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const [selectedAnswer, setSelectedAnswer] = useState(initialResponse ? String(initialResponse.answer) : '');

  // A retry starts from the last answer, which can be submitted again unchanged.
  useEffect(() => {
    if (initialResponse) {
      onResponseChange({ answer: initialResponse.answer });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (value: string) => {
    setSelectedAnswer(value);
    onResponseChange({ answer: value === 'true' });
  };

  return (
    <RadioButtonGroup
      // The question names the group, so a screen reader reads it with each option.
      legendText={<h2 {...languageOf(content.statement)}>{getLocalizedText(language, content.statement)}</h2>}
      name="true-false-options"
      valueSelected={selectedAnswer}
      onChange={handleChange}
      orientation="vertical"
      readOnly={readOnly}
      // Carbon only styles a read-only group, so screen readers would offer a graded answer as one to change.
      role="radiogroup"
      aria-readonly={readOnly}
    >
      <RadioButton id="option-true" labelText={t('true', 'True')} value="true" />
      <RadioButton id="option-false" labelText={t('false', 'False')} value="false" />
    </RadioButtonGroup>
  );
};

export default TrueFalse;
