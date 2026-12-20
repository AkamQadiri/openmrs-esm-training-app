import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getLocale } from '@openmrs/esm-framework';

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

/** Names languages in the user's language, such as "French" for "fr", or gives the code of one without a name. */
export function useLanguageName(): (code: string) => string {
  const locale = getLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'language' });
    return (code: string) => names.of(code) ?? code;
  }, [locale]);
}
