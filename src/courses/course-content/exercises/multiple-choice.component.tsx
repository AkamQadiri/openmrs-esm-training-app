import React, { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, CheckboxGroup, RadioButton, RadioButtonGroup } from '@carbon/react';
import { type MultipleChoiceContent, type MultipleChoiceOption, type MultipleChoiceResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import { type AnswerInputProps } from './answer-input';

interface MultipleChoiceProps extends AnswerInputProps<MultipleChoiceContent, MultipleChoiceResponse> {
  /** Decides the order of the options of an exercise that shuffles them, the same for the same seed. */
  shuffleSeed: string;
}

const MultipleChoice: React.FC<MultipleChoiceProps> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
  shuffleSeed,
}) => {
  const { t } = useTranslation();
  const id = useId();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  // An option removed from the exercise since the answer was submitted is left out.
  const [selectedOptions, setSelectedOptions] = useState(() => {
    const kept =
      initialResponse?.selectedOptions?.filter((selected) => content.options.some(({ id }) => id === selected)) ?? [];
    // Several options from before the author allowed only one are no choice between them.
    return content.multipleAnswers || kept.length === 1 ? kept : [];
  });
  const options = useMemo(
    () => (content.shuffleOptions ? shuffle(content.options, shuffleSeed) : content.options),
    [content, shuffleSeed],
  );

  useEffect(() => {
    if (selectedOptions.length > 0) {
      onResponseChange({ selectedOptions }, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (newOptions: string[]) => {
    setSelectedOptions(newOptions);
    onResponseChange({ selectedOptions: newOptions }, newOptions.length > 0);
  };

  // The question names the group, so a screen reader reads it with each option.
  const question = <h2 {...languageOf(content.question)}>{getLocalizedText(language, content.question)}</h2>;
  const optionText = (option: MultipleChoiceOption) => (
    <span {...languageOf(option.text)}>{getLocalizedText(language, option.text)}</span>
  );

  if (content.multipleAnswers) {
    return (
      <CheckboxGroup
        legendText={question}
        helperText={t('chooseEveryRightOption', 'Choose every right option.')}
        readOnly={readOnly}
      >
        {options.map((option) => (
          <Checkbox
            key={option.id}
            id={`${id}-${option.id}`}
            labelText={optionText(option)}
            checked={selectedOptions.includes(option.id)}
            readOnly={readOnly}
            onChange={(_, { checked }) =>
              select(
                checked
                  ? [...selectedOptions, option.id]
                  : selectedOptions.filter((selected) => selected !== option.id),
              )
            }
          />
        ))}
      </CheckboxGroup>
    );
  }

  return (
    <RadioButtonGroup
      legendText={question}
      name={`${id}-options`}
      valueSelected={selectedOptions[0] ?? ''}
      onChange={(value: string) => select([value])}
      orientation="vertical"
      readOnly={readOnly}
      // Carbon only styles a read-only group, so screen readers would offer a graded answer as one to change.
      role="radiogroup"
      aria-readonly={readOnly}
    >
      {options.map((option) => (
        <RadioButton key={option.id} id={`${id}-${option.id}`} labelText={optionText(option)} value={option.id} />
      ))}
    </RadioButtonGroup>
  );
};

/** Shuffles the options by the seed, so that they keep their order while a student works on them and once graded. */
function shuffle(options: MultipleChoiceOption[], seed: string) {
  const rank = (option: MultipleChoiceOption) => hash(`${seed}:${option.id}`);
  return [...options].sort((a, b) => rank(a) - rank(b));
}

/** The FNV-1a hash of the text, mixed once more so that texts differing only in their last letter come out far apart. */
function hash(text: string) {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return (value ^ (value >>> 16)) >>> 0;
}

export default MultipleChoice;
