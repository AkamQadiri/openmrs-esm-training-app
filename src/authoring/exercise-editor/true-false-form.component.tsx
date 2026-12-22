import React from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { type TrueFalseContent } from '../../types';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps, useEnglishTextError } from './exercise-content';

type TrueFalseFormProps = ExerciseTypeFormProps<TrueFalseContent, { correctAnswer: boolean }>;

const TrueFalseForm: React.FC<TrueFalseFormProps> = ({ id, content, validation, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);

  return (
    <>
      <LocalizedTextInput
        id={`${id}-statement`}
        labelText={t('statement', 'Statement')}
        value={content.statement}
        onChange={(statement) => onChange({ ...content, statement }, validation)}
        multiline
        invalidText={englishTextError(content.statement)}
      />
      <RadioButtonGroup
        name={`${id}-correct`}
        legendText={t('rightAnswer', 'Right answer')}
        valueSelected={String(validation.correctAnswer)}
        onChange={(value) => onChange(content, { correctAnswer: value === 'true' })}
      >
        <RadioButton id={`${id}-true`} labelText={t('true', 'True')} value="true" />
        <RadioButton id={`${id}-false`} labelText={t('false', 'False')} value="false" />
      </RadioButtonGroup>
    </>
  );
};

export default TrueFalseForm;
