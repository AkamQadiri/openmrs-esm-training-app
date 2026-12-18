import React, { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { useSession } from '@openmrs/esm-framework';

const EditingLanguageContext = createContext('en');

export const EditingLanguageProvider = EditingLanguageContext.Provider;

/** The language that the text fields of an editor read and write. */
export function useEditingLanguage() {
  return useContext(EditingLanguageContext);
}

/**
 * The two-letter languages the server allows, without regions, English first. Course texts are keyed by language, and exercise
 * content must have an English text, which is the one blanks are graded against.
 */
function useEditingLanguages() {
  const allowedLocales = useSession()?.allowedLocales ?? [];
  const languages = allowedLocales.map((locale) => locale.split(/[-_]/)[0].toLowerCase());
  // The lesson and exercise schemas take two-letter languages only.
  return [...new Set(['en', ...languages.filter((language) => /^[a-z]{2}$/.test(language))])];
}

interface LanguageSwitcherProps {
  language: string;
  onChange: (language: string) => void;
}

/** Picks the language to edit the texts in, when the server allows more than one. */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ language, onChange }) => {
  const { t, i18n } = useTranslation();
  const languages = useEditingLanguages();
  if (languages.length < 2) {
    return null;
  }

  const languageNames = new Intl.DisplayNames([i18n.language], { type: 'language' });
  return (
    <Select
      id="editing-language"
      inline
      labelText={t('editingLanguage', 'Language')}
      value={language}
      onChange={(event) => onChange(event.target.value)}
    >
      {languages.map((code) => (
        <SelectItem key={code} value={code} text={languageNames.of(code) ?? code} />
      ))}
    </Select>
  );
};
