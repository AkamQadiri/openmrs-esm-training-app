import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonSet, InlineLoading, Modal } from '@carbon/react';
import { ArrowLeftIcon, navigate, ViewIcon } from '@openmrs/esm-framework';
import { ContentLanguageProvider } from '../utils/content-language';
import { LanguageSwitcher } from './editing-language.component';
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
  /** What follows the form, which saves on its own. The save button then says that it saves the details. */
  after?: React.ReactNode;
  /** Shows the unsaved draft as students would see it, in the language being edited. */
  renderPreview?: (language: string) => React.ReactNode;
  /** The texts being edited, so that the language switcher says how many each language lacks. */
  draft: unknown;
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
  renderPreview,
  draft,
}) => {
  const { t } = useTranslation();
  const [language, setLanguage] = useState('en');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const goBack = () => navigate({ to: `${window.spaBase}/training${backTo}` });

  // The app keeps the scroll position when it moves between pages, which would open a long editor halfway down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    // The text fields and the preview show the texts in the language being edited.
    <ContentLanguageProvider value={language}>
      <article className={styles.page}>
        <header className={styles.header}>
          <Button className={styles.backButton} kind="ghost" size="sm" renderIcon={ArrowLeftIcon} onClick={goBack}>
            {backLabel}
          </Button>
          <h1 className={styles.title}>{title}</h1>
          <div className={styles.headerActions}>
            <LanguageSwitcher language={language} onChange={setLanguage} draft={draft} />
            {renderPreview && (
              <Button kind="tertiary" size="md" renderIcon={ViewIcon} onClick={() => setIsPreviewOpen(true)}>
                {t('preview', 'Preview')}
              </Button>
            )}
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
                {isSaving ? (
                  <InlineLoading description={t('saving', 'Saving...')} />
                ) : after ? (
                  t('saveDetails', 'Save details')
                ) : (
                  t('save', 'Save')
                )}
              </Button>
            </ButtonSet>
          </fieldset>
        </form>
        {after}
      </article>
      {renderPreview && (
        <Modal
          open={isPreviewOpen}
          passiveModal
          size="lg"
          modalHeading={t('preview', 'Preview')}
          onRequestClose={() => setIsPreviewOpen(false)}
        >
          {/* Mounted only while open, so the preview starts from the draft as it is when opened. */}
          {isPreviewOpen && renderPreview(language)}
        </Modal>
      )}
    </ContentLanguageProvider>
  );
};

export default EditorPage;
