import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { TextArea, TextInput } from '@carbon/react';
import { type LocalizedText } from '../types';
import { useContentLanguage } from '../utils/content-language';
import styles from './localized-text-input.scss';

interface LocalizedTextInputProps {
  id: string;
  labelText: string;
  value: LocalizedText | undefined;
  /** Gets nothing when no language has a text left, so that an optional text is left out rather than empty. */
  onChange: (value: LocalizedText | undefined) => void;
  multiline?: boolean;
  helperText?: React.ReactNode;
  /** Marks the field as invalid, with this message. */
  invalidText?: string;
  /** Warns about the value, with this message, without keeping it from being saved. */
  warnText?: string;
}

/**
 * Edits the text in the language being edited. In another language than English, the English text shows under the
 * field, so that a translator sees what to translate. Clearing the field removes the language from the text.
 */
const LocalizedTextInput: React.FC<LocalizedTextInputProps> = ({
  id,
  labelText,
  value,
  onChange,
  multiline,
  helperText,
  invalidText,
  warnText,
}) => {
  const { i18n } = useTranslation();
  const language = useContentLanguage();
  const props = {
    id: `${id}-${language}`,
    // The text is typed in the language being edited, which may be written right to left when the page is not.
    lang: language,
    dir: i18n.dir(language),
    labelText,
    helperText,
    invalid: Boolean(invalidText),
    invalidText,
    warn: Boolean(warnText),
    warnText,
    value: value?.[language] ?? '',
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { [language]: _, ...others } = value ?? {};
      const changed = event.target.value ? { ...others, [language]: event.target.value } : others;
      onChange(Object.keys(changed).length > 0 ? changed : undefined);
    },
  };
  const field = multiline ? <TextArea rows={3} {...props} /> : <TextInput {...props} />;
  const englishText = language !== 'en' && value?.en?.trim() ? value.en : undefined;
  if (!englishText) {
    return field;
  }

  return (
    <div>
      {field}
      <p className={styles.englishText}>
        <Trans
          i18nKey="englishSourceText"
          defaults="English: <text/>"
          components={{
            text: (
              <span lang="en" dir="ltr">
                {englishText}
              </span>
            ),
          }}
        />
      </p>
    </div>
  );
};

export default LocalizedTextInput;
