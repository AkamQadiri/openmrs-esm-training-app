import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, IconButton, Modal, Tag } from '@carbon/react';
import {
  AddIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  navigate,
  PenIcon,
  showSnackbar,
  TrashCanIcon,
} from '@openmrs/esm-framework';
import { ModuleTypeTag, SectionCard } from '../components';
import { useExerciseTypeLabels } from '../utils/exercise-types';
import { getErrorMessage } from '../utils/helpers';
import { type EditableModule, removeModule, updateModule } from './authoring.resource';
import styles from './module-list.scss';

interface ModuleListProps {
  courseUuid: string;
  modules: EditableModule[];
  /** Called after a change is saved, to load the modules again. */
  onChange: () => Promise<unknown>;
}

/** The lessons and exercises of a course, which this list saves as soon as they are moved, removed or changed. */
const ModuleList: React.FC<ModuleListProps> = ({ courseUuid, modules, onChange }) => {
  const { t } = useTranslation();
  const exerciseTypeLabels = useExerciseTypeLabels();
  const [isBusy, setIsBusy] = useState(false);
  const [moduleToRemove, setModuleToRemove] = useState<EditableModule | null>(null);
  const editorUrl = `${window.spaBase}/training/courses/${courseUuid}/edit`;

  const run = async (change: () => Promise<unknown>) => {
    setIsBusy(true);
    try {
      await change();
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('courseNotSaved', 'The course could not be saved'),
        subtitle: getErrorMessage(error, t('unknownError', 'An unknown error occurred')),
      });
    }
    // The buttons stay disabled until the modules are loaded again, since a move computes from their sort weights.
    try {
      await onChange();
    } finally {
      setIsBusy(false);
    }
  };

  // Every module gets its position as its sort weight, since the weights a course already has can have gaps or ties.
  const move = (index: number, offset: number) => {
    const order = [...modules];
    [order[index], order[index + offset]] = [order[index + offset], order[index]];
    return run(() =>
      Promise.all(
        order
          .map((module, sortWeight) => ({ module, sortWeight }))
          .filter(({ module, sortWeight }) => module.sortWeight !== sortWeight)
          .map(({ module, sortWeight }) => updateModule(courseUuid, module.uuid, { sortWeight })),
      ),
    );
  };

  return (
    <SectionCard title={t('courseContent', 'Course content')}>
      <p className={styles.note}>{t('contentSavesAtOnce', 'Changes to the content are saved as you make them.')}</p>
      {modules.length === 0 ? (
        <p className={styles.empty}>{t('noModulesYet', 'The course has no lessons or exercises yet.')}</p>
      ) : (
        <ol className={styles.modules}>
          {modules.map((module, index) => {
            const name = module.lesson?.name ?? module.exercise?.name;
            const editPath = module.lesson ? `lessons/${module.lesson.uuid}` : `exercises/${module.exercise.uuid}`;
            return (
              <li key={module.uuid} className={styles.module}>
                <span className={styles.number}>{index + 1}</span>
                <h3 className={styles.name}>{name}</h3>
                <div className={styles.tags}>
                  <ModuleTypeTag moduleType={module.moduleType} />
                  {module.exercise && (
                    <Tag type="gray" size="sm">
                      {exerciseTypeLabels[module.exercise.exerciseType] ?? module.exercise.exerciseType}
                    </Tag>
                  )}
                </div>
                <Checkbox
                  className={styles.required}
                  id={`required-${module.uuid}`}
                  labelText={t('required', 'Required')}
                  checked={module.required}
                  disabled={isBusy}
                  onChange={(_, { checked }) => run(() => updateModule(courseUuid, module.uuid, { required: checked }))}
                />
                <div className={styles.actions}>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('editItem', 'Edit {{item}}', { item: name })}
                    onClick={() => navigate({ to: `${editorUrl}/${editPath}` })}
                  >
                    <PenIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('moveUpItem', 'Move {{item}} up', { item: name })}
                    disabled={isBusy || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('moveDownItem', 'Move {{item}} down', { item: name })}
                    disabled={isBusy || index === modules.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('removeItem', 'Remove {{item}}', { item: name })}
                    disabled={isBusy}
                    onClick={() => setModuleToRemove(module)}
                  >
                    <TrashCanIcon size={16} />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className={styles.addButtons}>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() => navigate({ to: `${editorUrl}/lessons/new` })}
        >
          {t('addLesson', 'Add lesson')}
        </Button>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() => navigate({ to: `${editorUrl}/exercises/new` })}
        >
          {t('addExercise', 'Add exercise')}
        </Button>
      </div>
      <Modal
        open={Boolean(moduleToRemove)}
        danger
        size="sm"
        modalHeading={t('removeFromCourse', 'Remove {{item}} from the course?', {
          item: moduleToRemove?.lesson?.name ?? moduleToRemove?.exercise?.name,
        })}
        primaryButtonText={t('remove', 'Remove')}
        secondaryButtonText={t('cancel', 'Cancel')}
        onRequestClose={() => setModuleToRemove(null)}
        onRequestSubmit={() => {
          const { uuid } = moduleToRemove;
          setModuleToRemove(null);
          run(() => removeModule(courseUuid, uuid));
        }}
      >
        <p>
          {t(
            'removeFromCourseExplanation',
            'Students no longer see it in this course. Other courses that use it keep it.',
          )}
        </p>
      </Modal>
    </SectionCard>
  );
};

export default ModuleList;
