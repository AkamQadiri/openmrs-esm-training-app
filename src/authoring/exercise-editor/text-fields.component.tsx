import React from 'react';
import { useTranslation } from 'react-i18next';
import { type LocalizedText } from '../../types';
import LocalizedTextInput from '../localized-text-input.component';
import { useEnglishTextError } from './exercise-content';

interface TextFieldProps {
  /** The start of the field's id. */
  id: string;
  value: LocalizedText | undefined;
  onChange: (text: LocalizedText | undefined) => void;
  showErrors?: boolean;
}

export const HintField: React.FC<TextFieldProps> = ({ id, value, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  return (
    <LocalizedTextInput
      id={`${id}-hint`}
      labelText={t('hintOptional', 'Hint (optional)')}
      value={value}
      onChange={onChange}
      invalidText={englishTextError(value, { optional: true })}
    />
  );
};

export const InstructionsField: React.FC<TextFieldProps> = ({ id, value, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  return (
    <LocalizedTextInput
      id={`${id}-instructions`}
      labelText={t('instructionsOptional', 'Instructions (optional)')}
      value={value}
      onChange={onChange}
      invalidText={englishTextError(value, { optional: true })}
      multiline
    />
  );
};
