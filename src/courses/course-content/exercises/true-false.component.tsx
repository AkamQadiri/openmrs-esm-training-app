import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentLanguage } from '../../../utils/content-language';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type TrueFalseContent, type TrueFalseResponse } from '../../../types';
import { getLocalizedText } from '../../../utils/helpers';

interface TrueFalseProps {
  content: TrueFalseContent;
  onResponseChange: (response: TrueFalseResponse) => void;
  /** The answer the student submitted, shown once the exercise is finished. */
  submittedResponse?: TrueFalseResponse;
  readOnly?: boolean;
}

const TrueFalse: React.FC<TrueFalseProps> = ({ content, onResponseChange, submittedResponse, readOnly = false }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const [selectedAnswer, setSelectedAnswer] = useState(submittedResponse ? String(submittedResponse.answer) : '');

  const handleChange = (value: string) => {
    setSelectedAnswer(value);
    onResponseChange({ answer: value === 'true' });
  };

  return (
    <>
      <h2>{getLocalizedText(language, content.statement)}</h2>

      <RadioButtonGroup
        legendText={t('selectAnAnswer', 'Select an answer')}
        name="true-false-options"
        valueSelected={selectedAnswer}
        onChange={handleChange}
        orientation="vertical"
        readOnly={readOnly}
      >
        <RadioButton id="option-true" labelText={t('true', 'True')} value="true" />
        <RadioButton id="option-false" labelText={t('false', 'False')} value="false" />
      </RadioButtonGroup>
    </>
  );
};

export default TrueFalse;
