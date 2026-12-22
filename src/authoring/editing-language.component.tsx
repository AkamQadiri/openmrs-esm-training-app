import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { getLocale, useSession } from '@openmrs/esm-framework';
import { useLanguageName } from '../utils/content-language';

/**
 * The two-letter languages the server allows, without regions, English first and the others by their names in the
 * user's language. Course texts are keyed by language, and exercise content must have an English text, which is the
 * one blanks are graded against.
 */
export function useEditingLanguages() {
  const allowedLocales = useSession()?.allowedLocales ?? [];
  const languageName = useLanguageName();
  const collator = new Intl.Collator(getLocale());
  const languages = allowedLocales.map((locale) => locale.split(/[-_]/)[0].toLowerCase());
  // The lesson and exercise schemas take two-letter languages only.
  const others = new Set(languages.filter((language) => language !== 'en' && /^[a-z]{2}$/.test(language)));
  return ['en', ...[...others].sort((a, b) => collator.compare(languageName(a), languageName(b)))];
}

const languageKey = /^[a-z]{2}$/;

/**
 * Counts the texts in the draft that have English but not the language. A text is an object keyed by language only,
 * as course, lesson and exercise texts are.
 */
export function countUntranslated(draft: unknown, language: string): number {
  if (!draft || typeof draft !== 'object') {
    return 0;
  }
  const entries = Object.entries(draft);
  const isText =
    !Array.isArray(draft) &&
    entries.length > 0 &&
    entries.every(([key, value]) => languageKey.test(key) && typeof value === 'string');
  if (isText) {
    return draft['en']?.trim() && !draft[language]?.trim() ? 1 : 0;
  }
  return entries.reduce((count, [, value]) => count + countUntranslated(value, language), 0);
}

interface LanguageSwitcherProps {
  language: string;
  onChange: (language: string) => void;
  /** The texts being edited, so that each language says how many of them it lacks. */
  draft: unknown;
}

/** Picks the language to edit the texts in, when the server allows more than one. */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ language, onChange, draft }) => {
  const { t } = useTranslation();
  const languages = useEditingLanguages();
  const languageName = useLanguageName();
  if (languages.length < 2) {
    return null;
  }

  return (
    <Select
      id="editing-language"
      inline
      labelText={t('editingLanguage', 'Language')}
      value={language}
      onChange={(event) => onChange(event.target.value)}
    >
      {languages.map((code) => {
        const name = languageName(code);
        const untranslated = countUntranslated(draft, code);
        return (
          <SelectItem
            key={code}
            value={code}
            text={
              untranslated > 0
                ? t('languageUntranslated', '{{language}} ({{count}} untranslated)', {
                    language: name,
                    count: untranslated,
                    interpolation: { escapeValue: false },
                  })
                : name
            }
          />
        );
      })}
    </Select>
  );
};
