import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getLocale } from '@openmrs/esm-framework';
import { type LocalizedText } from '../types';
import { getTextLanguage } from './helpers';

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
export function useTextLanguageAttributes(): (text: LocalizedText | undefined) => {
  lang?: string;
  dir?: 'ltr' | 'rtl';
} {
  const { i18n } = useTranslation();
  const language = useContentLanguage();
  return (text) => {
    const textLanguage = getTextLanguage(language, text);
    if (!textLanguage || [i18n.language, i18n.language?.split(/[-_]/)[0]].includes(textLanguage)) {
      return {};
    }
    return { lang: textLanguage, dir: i18n.dir(textLanguage) };
  };
}

/** Names languages in the user's language, such as "French" for "fr", or gives the code of one without a name. */
export function useLanguageName(): (code: string) => string {
  const locale = getLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'language' });
    return (code: string) => names.of(code) ?? code;
  }, [locale]);
}
