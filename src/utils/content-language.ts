import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';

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
