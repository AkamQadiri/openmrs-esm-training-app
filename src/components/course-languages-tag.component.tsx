import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { useLanguageName } from '../utils/content-language';

/**
 * The languages a course is translated into, when there is more than one or the user's is not among them. Students
 * see the rest of a course in English, which every text has.
 */
const CourseLanguagesTag: React.FC<{ languages: Array<string> | undefined }> = ({ languages }) => {
  const { t, i18n } = useTranslation();
  const languageName = useLanguageName();
  const userLanguage = i18n.language.split(/[-_]/)[0];
  if (!languages?.length || (languages.length === 1 && languages[0] === userLanguage)) {
    return null;
  }

  return (
    <Tag type="outline" size="sm">
      <span className="cds--visually-hidden">{t('translatedInto', 'Translated into')} </span>
      {languages.map(languageName).join(', ')}
    </Tag>
  );
};

export default CourseLanguagesTag;
