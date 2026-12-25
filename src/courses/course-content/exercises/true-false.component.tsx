import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type TrueFalseContent, type TrueFalseResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import { type AnswerInputProps } from './answer-input';

const TrueFalse: React.FC<AnswerInputProps<TrueFalseContent, TrueFalseResponse>> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const id = useId();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  // An answer from before the author made this a true/false question has no such value.
  const initialAnswer = initialResponse?.answer;
  const [selectedAnswer, setSelectedAnswer] = useState(initialAnswer == null ? '' : String(initialAnswer));

  useEffect(() => {
    if (initialAnswer != null) {
      onResponseChange({ answer: initialAnswer }, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (value: string) => {
    setSelectedAnswer(value);
    onResponseChange({ answer: value === 'true' }, true);
  };

  return (
    <RadioButtonGroup
      // The question names the group, so a screen reader reads it with each option.
      legendText={<h2 {...languageOf(content.statement)}>{getLocalizedText(language, content.statement)}</h2>}
      name={`${id}-options`}
      valueSelected={selectedAnswer}
      onChange={handleChange}
      orientation="vertical"
      readOnly={readOnly}
      // Carbon only styles a read-only group, so screen readers would offer a graded answer as one to change.
      role="radiogroup"
      aria-readonly={readOnly}
    >
      <RadioButton id={`${id}-true`} labelText={t('true', 'True')} value="true" />
      <RadioButton id={`${id}-false`} labelText={t('false', 'False')} value="false" />
    </RadioButtonGroup>
  );
};

export default TrueFalse;
