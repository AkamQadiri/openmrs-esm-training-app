import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, IconButton, Tag } from '@carbon/react';
import {
  AddIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  navigate,
  PenIcon,
  showSnackbar,
  TrashCanIcon,
} from '@openmrs/esm-framework';
import { InlineNotification, ModuleTypeTag, SectionCard } from '../components';
import { showConfirmModal } from '../utils/confirm';
import { useExerciseTypeLabels } from '../utils/exercise-types';
import { getErrorMessage, isolate } from '../utils/helpers';
import { openModal } from '../utils/modal';
import { type EditableModule, removeModule, updateModule } from './authoring.resource';
import styles from './module-list.scss';

interface ModuleListProps {
  courseUuid: string;
  modules: EditableModule[];
  /**
   * How many students are enrolled in the course, if the user may know it. An unpublished course keeps the students
   * enrolled before it was unpublished.
   */
  enrollmentCount?: number;
  /** Called after a change is saved, to load the modules again. */
  onChange: () => Promise<unknown>;
}

/**
 * The lessons and exercises of a course, which this list saves as soon as they are moved, removed or changed. A change
 * to what is required in a course that students may be enrolled in is confirmed first, as it changes the progress of
 * those still working on it. Those who completed the course keep their result.
 */
const ModuleList: React.FC<ModuleListProps> = ({ courseUuid, modules, enrollmentCount, onChange }) => {
  const { t } = useTranslation();
  const exerciseTypeLabels = useExerciseTypeLabels();
  const [isBusy, setIsBusy] = useState(false);
  const editorUrl = `${window.spaBase}/training/courses/${courseUuid}/edit`;

  const run = async (change: () => Promise<unknown>) => {
    setIsBusy(true);
    try {
      await change();
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('courseNotSaved', 'The course could not be saved'),
        subtitle: getErrorMessage(t, error),
      });
    }
    // The buttons stay disabled until the modules are loaded again, since a move computes from their sort weights.
    try {
      await onChange();
    } finally {
      setIsBusy(false);
    }
  };

  // The controls are disabled while a change saves, which takes the focus from the one used. It goes back once the
  // modules are loaded again.
  const moveButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const [focusAfterSave, setFocusAfterSave] = useState<{ focus: () => void } | null>(null);
  useEffect(() => {
    if (!isBusy && focusAfterSave) {
      focusAfterSave.focus();
      setFocusAfterSave(null);
    }
  }, [isBusy, focusAfterSave]);

  // Every module gets its position as its sort weight, since the weights a course already has can have gaps or ties.
  const move = (index: number, offset: number) => {
    const { uuid } = modules[index];
    // The pressed button, or the module's other one where the pressed one is disabled, at the end of the list.
    setFocusAfterSave({
      focus: () => {
        const pressed = moveButtons.current[`${uuid}-${offset < 0 ? 'up' : 'down'}`];
        const other = moveButtons.current[`${uuid}-${offset < 0 ? 'down' : 'up'}`];
        (pressed?.disabled ? other : pressed)?.focus();
      },
    });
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

  const confirmRemove = (module: EditableModule) =>
    showConfirmModal({
      title: t('removeFromCourse', 'Remove {{item}} from the course?', {
        item: isolate(module.display),
        interpolation: { escapeValue: false },
      }),
      explanation: t(
        'removeFromCourseExplanation',
        'Students no longer see it in this course. Other courses that use it keep it.',
      ),
      confirmLabel: t('remove', 'Remove'),
      onConfirm: () => run(() => removeModule(courseUuid, module.uuid)),
    });

  const saveRequired = (module: EditableModule, required: boolean) => {
    setFocusAfterSave({ focus: () => document.getElementById(`required-${module.uuid}`)?.focus() });
    return run(() => updateModule(courseUuid, module.uuid, { required }));
  };

  // Whether a module is required decides when students still working on the course complete it, possibly at once.
  const changeRequired = (module: EditableModule, required: boolean) => {
    if (enrollmentCount === 0) {
      saveRequired(module, required);
      return;
    }
    const item = isolate(module.display);
    showConfirmModal({
      title: required
        ? t('makeRequiredQuestion', 'Make {{item}} required?', { item, interpolation: { escapeValue: false } })
        : t('makeOptionalQuestion', 'Make {{item}} optional?', { item, interpolation: { escapeValue: false } }),
      explanation:
        enrollmentCount != null
          ? t(
              'requiredChangeExplanationCount',
              "{{count}} students are enrolled. For those who haven't finished the course, this changes what they must do to complete it, and so their progress. Students who already completed it keep their result and certificate.",
              {
                count: enrollmentCount,
                defaultValue_one:
                  "{{count}} student is enrolled. If they haven't finished the course, this changes what they must do to complete it, and so their progress. A student who already completed it keeps their result and certificate.",
              },
            )
          : t(
              'requiredChangeExplanation',
              "For enrolled students who haven't finished the course, this changes what they must do to complete it, and so their progress. Students who already completed it keep their result and certificate.",
            ),
      confirmLabel: required ? t('makeRequired', 'Make required') : t('makeOptional', 'Make optional'),
      isDanger: false,
      onConfirm: () => saveRequired(module, required),
    });
  };

  const withoutEstimate = modules.filter((module) => !hasEstimate(module)).length;

  return (
    <SectionCard title={t('courseContent', 'Course content')}>
      <p className={styles.note}>{t('contentSavesAtOnce', 'Changes to the content are saved as you make them.')}</p>
      {withoutEstimate > 0 && (
        <div className={styles.notice}>
          <InlineNotification
            kind="warning"
            lowContrast
            hideCloseButton
            title={t('modulesWithoutEstimate', '{{count}} modules have no time estimate', {
              count: withoutEstimate,
              defaultValue_one: '{{count}} module has no time estimate',
            })}
            subtitle={t(
              'modulesWithoutEstimateDetail',
              "The course's time leaves them out, so it looks shorter than it is. Add an estimate in each lesson or exercise.",
            )}
          />
        </div>
      )}
      {modules.length === 0 ? (
        <p className={styles.empty}>{t('noModulesYet', 'The course has no lessons or exercises yet.')}</p>
      ) : (
        <ol>
          {modules.map((module, index) => {
            const editPath = module.lesson ? `lessons/${module.lesson.uuid}` : `exercises/${module.exercise.uuid}`;
            return (
              <li key={module.uuid} className={styles.module}>
                <span className={styles.number}>{index + 1}</span>
                <h3 className={styles.name} dir="auto">
                  {module.display}
                </h3>
                <div className={styles.tags}>
                  <ModuleTypeTag moduleType={module.moduleType} />
                  {module.exercise && (
                    <Tag type="gray" size="sm">
                      {exerciseTypeLabels[module.exercise.exerciseType] ?? module.exercise.exerciseType}
                    </Tag>
                  )}
                  {!hasEstimate(module) && (
                    <Tag type="outline" size="sm">
                      {t('noTimeEstimate', 'No time estimate')}
                    </Tag>
                  )}
                </div>
                <Checkbox
                  className={styles.required}
                  id={`required-${module.uuid}`}
                  labelText={t('required', 'Required')}
                  // Names the module, as every row has a box labeled Required.
                  aria-label={t('requiredItem', 'Required: {{item}}', {
                    item: isolate(module.display),
                    interpolation: { escapeValue: false },
                  })}
                  checked={module.required}
                  disabled={isBusy}
                  onChange={(_, { checked }) => changeRequired(module, checked)}
                />
                <div className={styles.actions}>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('editItem', 'Edit {{item}}', {
                      item: isolate(module.display),
                      interpolation: { escapeValue: false },
                    })}
                    onClick={() => navigate({ to: `${editorUrl}/${editPath}` })}
                  >
                    <PenIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('moveUpItem', 'Move {{item}} up', {
                      item: isolate(module.display),
                      interpolation: { escapeValue: false },
                    })}
                    disabled={isBusy || index === 0}
                    ref={(element: HTMLButtonElement | null) => (moveButtons.current[`${module.uuid}-up`] = element)}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUpIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('moveDownItem', 'Move {{item}} down', {
                      item: isolate(module.display),
                      interpolation: { escapeValue: false },
                    })}
                    disabled={isBusy || index === modules.length - 1}
                    ref={(element: HTMLButtonElement | null) => (moveButtons.current[`${module.uuid}-down`] = element)}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDownIcon size={16} />
                  </IconButton>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('removeItem', 'Remove {{item}}', {
                      item: isolate(module.display),
                      interpolation: { escapeValue: false },
                    })}
                    disabled={isBusy}
                    onClick={() => confirmRemove(module)}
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
        <Button
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() =>
            openModal('training-add-existing-module-modal', { size: 'md', courseUuid, modules, onAdded: onChange })
          }
        >
          {t('addExisting', 'Add existing')}
        </Button>
      </div>
    </SectionCard>
  );
};

export default ModuleList;

function hasEstimate(module: EditableModule): boolean {
  return (module.lesson ?? module.exercise)?.estimatedMinutes != null;
}
