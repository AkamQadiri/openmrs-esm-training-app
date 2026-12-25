import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, ModalBody, ModalFooter, ModalHeader, Stack } from '@carbon/react';
import { AddIcon, getCoreTranslation, showSnackbar, TrashCanIcon } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification } from '../components';
import { ContentLanguageProvider } from '../utils/content-language';
import { getErrorMessage, hasEnglish } from '../utils/helpers';
import { useModalHeaderRef } from '../utils/modal';
import {
  deleteCategory,
  type EditableCategory,
  saveCategory,
  toComparable,
  useEditableCategories,
} from './authoring.resource';
import { LanguageSwitcher } from './editing-language.component';
import LocalizedTextInput from './localized-text-input.component';
import styles from './course-categories.scss';

interface CourseCategoriesModalProps {
  /** Called after categories were saved or deleted. */
  onChange: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Adds, renames and deletes the course categories. */
const CourseCategoriesModal: React.FC<CourseCategoriesModalProps> = ({ onChange, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const { categories, isLoading, error } = useEditableCategories();

  return (
    <>
      <ModalHeader
        ref={headerRef}
        iconDescription={getCoreTranslation('close')}
        closeModal={close}
        title={t('courseCategories', 'Course categories')}
      />
      {categories ? (
        <CategoriesForm saved={categories} onChange={onChange} close={close} />
      ) : (
        <ModalBody>
          {isLoading && <InlineLoading description={t('loading', 'Loading...')} />}
          {error && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('categoriesNotLoaded', 'The categories could not be loaded')}
              subtitle={getErrorMessage(t, error)}
            />
          )}
        </ModalBody>
      )}
    </>
  );
};

/** A category being edited, with a key of its own, as a new one has no uuid yet. */
type Draft = EditableCategory & { key: number };

const CategoriesForm: React.FC<CourseCategoriesModalProps & { saved: Array<EditableCategory> }> = ({
  saved: initial,
  onChange,
  close,
}) => {
  const { t } = useTranslation();
  // What the server has, which a save that failed halfway has changed too.
  const [saved, setSaved] = useState(initial);
  const [drafts, setDrafts] = useState<Array<Draft>>(() => initial.map((category, key) => ({ ...category, key })));
  const [nextKey, setNextKey] = useState(initial.length);
  const [language, setLanguage] = useState('en');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      for (const category of saved.filter(({ uuid }) => !drafts.some((draft) => draft.uuid === uuid))) {
        await deleteCategory(category.uuid);
        setSaved((current) => current.filter(({ uuid }) => uuid !== category.uuid));
      }
      for (const { key, uuid, names } of drafts) {
        const before = saved.find((category) => category.uuid === uuid);
        if (!uuid || toComparable(before?.names) !== toComparable(names)) {
          const { data } = await saveCategory({ uuid, names });
          setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, uuid: data.uuid } : draft)));
          setSaved((current) => [...current.filter((category) => category.uuid !== uuid), { uuid: data.uuid, names }]);
        }
      }
      showSnackbar({ kind: 'success', isLowContrast: true, title: t('categoriesSaved', 'Categories saved') });
      close();
    } catch (saveError) {
      setError(getErrorMessage(t, saveError));
    } finally {
      setIsSaving(false);
      onChange();
    }
  };

  return (
    <ContentLanguageProvider value={language}>
      <ModalBody hasForm>
        <Stack gap={5}>
          {error && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('categoriesNotSaved', 'The categories could not be saved')}
              subtitle={error}
            />
          )}
          <LanguageSwitcher language={language} onChange={setLanguage} draft={drafts} />
          {drafts.map((draft, index) => {
            const label = t('categoryNumber', 'Category {{number}}', { number: index + 1 });
            return (
              <div key={draft.key} className={styles.category}>
                <LocalizedTextInput
                  id={`category-name-${draft.key}`}
                  labelText={label}
                  value={draft.names}
                  onChange={(names) =>
                    setDrafts(
                      drafts.map((other) => (other.key === draft.key ? { ...draft, names: names ?? {} } : other)),
                    )
                  }
                />
                <IconButton
                  className={styles.remove}
                  kind="ghost"
                  size="md"
                  label={t('removeItem', 'Remove {{item}}', { item: label, interpolation: { escapeValue: false } })}
                  onClick={() => setDrafts(drafts.filter((other) => other.key !== draft.key))}
                >
                  <TrashCanIcon size={16} />
                </IconButton>
              </div>
            );
          })}
          <Button
            kind="ghost"
            size="sm"
            renderIcon={AddIcon}
            onClick={() => {
              setDrafts([...drafts, { key: nextKey, names: {} }]);
              setNextKey(nextKey + 1);
            }}
          >
            {t('addCategory', 'Add category')}
          </Button>
          {saved.some(({ uuid }) => !drafts.some((draft) => draft.uuid === uuid)) && (
            <p>{t('removedCategoriesLeaveCourses', 'Courses in a removed category lose it once you save.')}</p>
          )}
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={close}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button
          kind="primary"
          onClick={handleSave}
          disabled={isSaving || drafts.some((draft) => !hasEnglish(draft.names))}
        >
          {isSaving ? <InlineLoading description={t('saving', 'Saving...')} /> : t('save', 'Save')}
        </Button>
      </ModalFooter>
    </ContentLanguageProvider>
  );
};

export default CourseCategoriesModal;
