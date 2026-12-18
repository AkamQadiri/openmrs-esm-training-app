import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonSet, InlineLoading } from '@carbon/react';
import { ArrowLeftIcon, navigate } from '@openmrs/esm-framework';
import { EditingLanguageProvider, LanguageSwitcher } from './editing-language';
import styles from './editor-page.scss';

interface EditorPageProps {
  title: string;
  /** The page to go back to, under the training app, such as "/courses/{uuid}". */
  backTo: string;
  backLabel: string;
  isSaving: boolean;
  /** Locks the form, such as while a file uploads, whose result would otherwise overwrite edits made meanwhile. */
  isLocked?: boolean;
  onSave: () => void;
  /** The fields that saving sends. */
  children: React.ReactNode;
  /** What follows the form, which saves on its own. */
  after?: React.ReactNode;
}

/** The frame of an authoring page: a way back, the language to edit in, the form and its save button. */
const EditorPage: React.FC<EditorPageProps> = ({
  title,
  backTo,
  backLabel,
  isSaving,
  isLocked = false,
  onSave,
  children,
  after,
}) => {
  const { t } = useTranslation();
  const [language, setLanguage] = useState('en');
  const goBack = () => navigate({ to: `${window.spaBase}/training${backTo}` });

  // The app keeps the scroll position when it moves between pages, which would open a long editor halfway down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <EditingLanguageProvider value={language}>
      <article className={styles.page}>
        <header className={styles.header}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeftIcon} onClick={goBack}>
            {backLabel}
          </Button>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{title}</h1>
            <LanguageSwitcher language={language} onChange={setLanguage} />
          </div>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <fieldset className={styles.form} disabled={isLocked}>
            {children}
            <ButtonSet className={styles.buttons}>
              <Button kind="secondary" onClick={goBack}>
                {t('cancel', 'Cancel')}
              </Button>
              <Button kind="primary" type="submit" disabled={isSaving}>
                {isSaving ? <InlineLoading description={t('saving', 'Saving') + '...'} /> : t('save', 'Save')}
              </Button>
            </ButtonSet>
          </fieldset>
        </form>
        {after}
      </article>
    </EditingLanguageProvider>
  );
};

export default EditorPage;
