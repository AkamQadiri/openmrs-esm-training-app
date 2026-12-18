import React from 'react';
import { TextArea, TextInput } from '@carbon/react';
import { type LocalizedText } from '../types';
import { useEditingLanguage } from './editing-language.component';

interface LocalizedTextInputProps {
  id: string;
  labelText: string;
  value: LocalizedText | undefined;
  /** Gets nothing when no language has a text left, so that an optional text is left out rather than empty. */
  onChange: (value: LocalizedText | undefined) => void;
  multiline?: boolean;
  helperText?: string;
}

/**
 * Edits the text in the language being edited. The English text shows as the placeholder, so that a translator sees
 * what to translate. Clearing the field removes the language from the text.
 */
const LocalizedTextInput: React.FC<LocalizedTextInputProps> = ({
  id,
  labelText,
  value,
  onChange,
  multiline,
  helperText,
}) => {
  const language = useEditingLanguage();
  const props = {
    id: `${id}-${language}`,
    labelText,
    helperText,
    value: value?.[language] ?? '',
    placeholder: language === 'en' ? undefined : value?.en,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { [language]: _, ...others } = value ?? {};
      const changed = event.target.value ? { ...others, [language]: event.target.value } : others;
      onChange(Object.keys(changed).length > 0 ? changed : undefined);
    },
  };

  return multiline ? <TextArea rows={3} {...props} /> : <TextInput {...props} />;
};

export default LocalizedTextInput;
