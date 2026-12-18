import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentLanguage } from '../../../utils/content-language';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type MultipleChoiceContent, type MultipleChoiceResponse } from '../../../types';
import { getLocalizedText } from '../../../utils/helpers';

interface MultipleChoiceProps {
  content: MultipleChoiceContent;
  onResponseChange: (response: MultipleChoiceResponse) => void;
  /** The answer the student submitted, shown once the exercise is finished. */
  submittedResponse?: MultipleChoiceResponse;
  readOnly?: boolean;
}

const MultipleChoice: React.FC<MultipleChoiceProps> = ({
  content,
  onResponseChange,
  submittedResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const [selectedOption, setSelectedOption] = useState(submittedResponse?.selectedOption ?? '');

  const handleChange = (value: string) => {
    setSelectedOption(value);
    onResponseChange({ selectedOption: value });
  };

  return (
    <>
      <h2>{getLocalizedText(language, content.question)}</h2>

      <RadioButtonGroup
        legendText={t('selectAnAnswer', 'Select an answer')}
        name="multiple-choice-options"
        valueSelected={selectedOption}
        onChange={handleChange}
        orientation="vertical"
        readOnly={readOnly}
      >
        {content.options.map((option) => (
          <RadioButton
            key={option.id}
            id={`option-${option.id}`}
            labelText={getLocalizedText(language, option.text)}
            value={option.id}
          />
        ))}
      </RadioButtonGroup>
    </>
  );
};

export default MultipleChoice;
