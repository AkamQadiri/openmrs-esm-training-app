import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader, Search, Tag } from '@carbon/react';
import { getCoreTranslation, showSnackbar, useDebounce } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification, ModuleTypeTag } from '../components';
import { useExerciseTypeLabels } from '../utils/exercise-types';
import { getErrorMessage, isolate } from '../utils/helpers';
import { useModalHeaderRef } from '../utils/modal';
import {
  addModule,
  type EditableModule,
  nextSortWeight,
  type ReusableItem,
  useReusableItemSearch,
} from './authoring.resource';
import styles from './add-existing-module.scss';

interface AddExistingModuleModalProps {
  courseUuid: string;
  modules: Array<EditableModule>;
  /** Loads the course again with the module added. */
  onAdded: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** Adds a lesson or exercise of another course to the end of this one, which then uses the same lesson or exercise. */
const AddExistingModuleModal: React.FC<AddExistingModuleModalProps> = ({ courseUuid, modules, onAdded, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const exerciseTypeLabels = useExerciseTypeLabels();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const { items, isLoading, error } = useReusableItemSearch(debouncedQuery);
  const [addingUuid, setAddingUuid] = useState<string | null>(null);
  const usedUuids = new Set(modules.map((module) => (module.lesson ?? module.exercise)?.uuid));

  const add = async (item: ReusableItem) => {
    setAddingUuid(item.uuid);
    try {
      await addModule(courseUuid, {
        moduleType: item.moduleType,
        [item.moduleType === 'LESSON' ? 'lesson' : 'exercise']: item.uuid,
        sortWeight: nextSortWeight(modules),
        required: true,
      });
      showSnackbar({
        kind: 'success',
        isLowContrast: true,
        title: t('itemAdded', '{{item}} added', { item: isolate(item.display), interpolation: { escapeValue: false } }),
      });
      onAdded();
      close();
    } catch (addError) {
      showSnackbar({
        kind: 'error',
        title: t('itemNotAdded', '{{item}} could not be added', {
          item: isolate(item.display),
          interpolation: { escapeValue: false },
        }),
        subtitle: getErrorMessage(t, addError),
      });
      setAddingUuid(null);
    }
  };

  return (
    <>
      <ModalHeader
        ref={headerRef}
        closeModal={close}
        iconDescription={getCoreTranslation('close')}
        title={t('addExistingLessonOrExercise', 'Add an existing lesson or exercise')}
      />
      <ModalBody>
        <p className={styles.explanation}>
          {t(
            'addExistingExplanation',
            'The course uses the lesson or exercise itself, not a copy, so a change to it shows in every course that uses it.',
          )}
        </p>
        <Search
          closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
          size="md"
          labelText={t('findLessonOrExercise', 'Find a lesson or exercise by name')}
          placeholder={t('findLessonOrExercise', 'Find a lesson or exercise by name')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus
        />
        {isLoading && <InlineLoading description={t('searching', 'Searching...')} />}
        {error && (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title={t('lessonOrExerciseSearchFailed', 'The lessons and exercises could not be searched')}
            subtitle={getErrorMessage(t, error)}
          />
        )}
        {debouncedQuery.trim() && !isLoading && !error && items.length === 0 && (
          <p className={styles.noMatches}>{t('noMatches', 'Nothing matches the search')}</p>
        )}
        {items.length > 0 && (
          <ul className={styles.items} aria-label={t('matchingLessonsAndExercises', 'Matching lessons and exercises')}>
            {items.map((item) => (
              <li key={item.uuid} className={styles.item}>
                <span className={styles.name} dir="auto">
                  {item.display}
                </span>
                <ModuleTypeTag moduleType={item.moduleType} />
                {item.exerciseType && (
                  <Tag type="gray" size="sm">
                    {exerciseTypeLabels[item.exerciseType] ?? item.exerciseType}
                  </Tag>
                )}
                {usedUuids.has(item.uuid) ? (
                  <span className={styles.used}>{t('inThisCourse', 'In this course')}</span>
                ) : (
                  <Button
                    kind="ghost"
                    size="sm"
                    className={styles.add}
                    disabled={addingUuid !== null}
                    aria-label={t('addItem', 'Add {{item}}', {
                      item: isolate(item.display),
                      interpolation: { escapeValue: false },
                    })}
                    onClick={() => add(item)}
                  >
                    {t('add', 'Add')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={close}>
          {t('cancel', 'Cancel')}
        </Button>
      </ModalFooter>
    </>
  );
};

export default AddExistingModuleModal;
