import { createContext, useContext, useMemo } from 'react';
import { type i18n as I18n } from 'i18next';
import { useTranslation } from 'react-i18next';
import { getLocale } from '@openmrs/esm-framework';
import { type LocalizedText } from '../types';
import { getLocalizedText, getTextLanguage } from './helpers';

/** Characters of the scripts written right to left, such as Hebrew and Arabic, without the byte order mark. */
export const RIGHT_TO_LEFT_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;

const ContentLanguageContext = createContext<string | undefined>(undefined);

/**
 * Shows and edits the texts of lessons and exercises inside it in another language than the user's, such as the one
 * an author edits.
 */
export const ContentLanguageProvider = ContentLanguageContext.Provider;

/** The language to show the text of lessons and exercises in. */
export function useContentLanguage() {
  const { i18n } = useTranslation();
  return useContext(ContentLanguageContext) ?? i18n.language;
}

/**
 * Gives the lang and dir attributes for an element that shows a localized text in another language than the page,
 * such as an English lesson shown to an Arabic-speaking user, so that it is laid out and read aloud as written.
 */
export function getTextLanguageAttributes(
  i18n: I18n,
  text: LocalizedText | undefined,
  language = i18n.language,
): { lang?: string; dir?: 'rtl' | 'auto' } {
  const textLanguage = getTextLanguage(language, text);
  if (!textLanguage || [i18n.language, i18n.language?.split(/[-_]/)[0]].includes(textLanguage)) {
    // Arabic typed into the English text still reads right to left on an English page.
    return i18n.dir(textLanguage) === 'ltr' && RIGHT_TO_LEFT_LETTER.test(getLocalizedText(language, text))
      ? { dir: 'auto' }
      : {};
  }
  // A text filed under a left-to-right language may still be written right to left, such as Arabic typed into the
  // English field, so its own letters decide.
  return { lang: textLanguage, dir: i18n.dir(textLanguage) === 'rtl' ? 'rtl' : 'auto' };
}

export function useTextLanguageAttributes() {
  const { i18n } = useTranslation();
  const language = useContentLanguage();
  return (text: LocalizedText | undefined) => getTextLanguageAttributes(i18n, text, language);
}

/** Names languages in the user's language, such as "French" for "fr", or gives the code of one without a name. */
export function useLanguageName(): (code: string) => string {
  const locale = getLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'language' });
    return (code: string) => names.of(code) ?? code;
  }, [locale]);
}
