import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type MultipleChoiceContent, type MultipleChoiceResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';

interface MultipleChoiceProps {
  content: MultipleChoiceContent;
  onResponseChange: (response: MultipleChoiceResponse) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: MultipleChoiceResponse;
  readOnly?: boolean;
}

const MultipleChoice: React.FC<MultipleChoiceProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  // An option removed from the exercise since the answer was submitted is left out.
  const [selectedOption, setSelectedOption] = useState(() =>
    content.options.some((option) => option.id === initialResponse?.selectedOption)
      ? initialResponse.selectedOption
      : '',
  );

  // A retry starts from the last answer, which can be submitted again unchanged.
  useEffect(() => {
    if (selectedOption) {
      onResponseChange({ selectedOption });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (value: string) => {
    setSelectedOption(value);
    onResponseChange({ selectedOption: value });
  };

  return (
    <RadioButtonGroup
      // The question names the group, so a screen reader reads it with each option.
      legendText={<h2 {...languageOf(content.question)}>{getLocalizedText(language, content.question)}</h2>}
      name="multiple-choice-options"
      valueSelected={selectedOption}
      onChange={handleChange}
      orientation="vertical"
      readOnly={readOnly}
      // Carbon only styles a read-only group, so screen readers would offer a graded answer as one to change.
      role="radiogroup"
      aria-readonly={readOnly}
    >
      {content.options.map((option) => (
        <RadioButton
          key={option.id}
          id={`option-${option.id}`}
          labelText={<span {...languageOf(option.text)}>{getLocalizedText(language, option.text)}</span>}
          value={option.id}
        />
      ))}
    </RadioButtonGroup>
  );
};

export default MultipleChoice;
