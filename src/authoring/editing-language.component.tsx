import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { getLocale, useSession } from '@openmrs/esm-framework';
import { useLanguageName } from '../utils/content-language';

const languageKey = /^[a-z]{2}$/;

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
  const others = new Set(languages.filter((language) => language !== 'en' && languageKey.test(language)));
  return ['en', ...[...others].sort((a, b) => collator.compare(languageName(a), languageName(b)))];
}

/**
 * Counts the texts in the draft that have English but not the language. A text is an object keyed by language only,
 * as course, lesson and exercise texts are. The texts that students find or type rather than read are left out, as the
 * server leaves them out of a course's languages: the names of a dictionary's concepts, which the dictionary may have in
 * a few languages only, and the IDs of form questions.
 */
export function countUntranslated(draft: unknown, language: string): number {
  return countIn(draft, language);
}

/**
 * @param field the name of the field that holds the value, or of the array that holds it
 * @param parentField the name of the field that holds that field's object
 */
function countIn(draft: unknown, language: string, field?: string, parentField?: string): number {
  if (!draft || typeof draft !== 'object' || isTypedByStudents(field, parentField)) {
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
  return entries.reduce(
    (count, [key, value]) =>
      count +
      (Array.isArray(draft) ? countIn(value, language, field, parentField) : countIn(value, language, key, field)),
    0,
  );
}

function isTypedByStudents(field: string | undefined, parentField: string | undefined) {
  return (
    field === 'conceptName' ||
    field === 'id' ||
    (field === 'name' && ['concept', 'answer', 'severity'].includes(parentField))
  );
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
  const id = useId();
  const languages = useEditingLanguages();
  const languageName = useLanguageName();
  if (languages.length < 2) {
    return null;
  }

  return (
    <Select
      // The dialog of the course categories has a switcher of its own over the page's.
      id={id}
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
