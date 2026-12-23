import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonSet, Modal } from '@carbon/react';
import { ArrowLeftIcon, getCoreTranslation, navigate, ViewIcon } from '@openmrs/esm-framework';
import { InlineLoading } from '../components';
import { ContentLanguageProvider } from '../utils/content-language';
import { LanguageSwitcher, useEditingLanguages } from './editing-language.component';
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

/** The language last edited in, which the next editor opens in, such as a lesson's editor opened from its course's. */
let lastLanguage = 'en';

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
  const [chosenLanguage, setLanguage] = useState(lastLanguage);
  // English while the chosen language is not allowed, such as after the allowed languages changed.
  const language = useEditingLanguages().includes(chosenLanguage) ? chosenLanguage : 'en';
  const changeLanguage = (changed: string) => {
    lastLanguage = changed;
    setLanguage(changed);
  };
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const goBack = () => navigate({ to: `${window.spaBase}/training${backTo}` });

  // The app keeps the scroll position when it moves between pages, which would open a long editor halfway down. At
  // once, since the page scrolls smoothly, which the content loading below would cut short.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    // The text fields and the preview show the texts in the language being edited.
    <ContentLanguageProvider value={language}>
      <div className={styles.page}>
        <header className={styles.header}>
          <Button className={styles.backButton} kind="ghost" size="sm" renderIcon={ArrowLeftIcon} onClick={goBack}>
            {backLabel}
          </Button>
          <h1 className={styles.title}>{title}</h1>
          <div className={styles.headerActions}>
            <LanguageSwitcher language={language} onChange={changeLanguage} draft={draft} />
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
      </div>
      {renderPreview && (
        <Modal
          open={isPreviewOpen}
          passiveModal
          size="lg"
          modalHeading={t('preview', 'Preview')}
          closeButtonLabel={getCoreTranslation('close')}
          onRequestClose={() => setIsPreviewOpen(false)}
        >
          {/* Mounted only while open, so the preview starts from the draft as it is when opened. It takes the focus
              that would otherwise go to the close button, whose tooltip would stay open over the preview. */}
          {isPreviewOpen && (
            <div tabIndex={-1} data-modal-primary-focus>
              {renderPreview(language)}
            </div>
          )}
        </Modal>
      )}
    </ContentLanguageProvider>
  );
};

export default EditorPage;
