import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MenuButton, MenuItem, NumberInput } from '@carbon/react';
import { ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification, SectionCard } from '../../components';
import { type ContentBlock } from '../../types';
import { LessonBody } from '../../courses/course-content/lessons/lesson-viewer.component';
import { confirmSaveOverNewerChanges } from '../../utils/confirm';
import { getErrorMessage, getLocalizedText, hasEnglish, isConflict } from '../../utils/helpers';
import { useUnsavedChangesPrompt } from '../../utils/unsaved-changes';
import {
  addModule,
  type EditableLesson,
  type EditableModule,
  nextSortWeight,
  saveLesson,
  useEditableCourse,
  useEditableLesson,
} from '../authoring.resource';
import EditorPage from '../editor-page.component';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import BlockFields, {
  type BlockType,
  createBlock,
  isBlockComplete,
  useBlockTypeLabels,
} from './block-fields.component';
import styles from './lesson-editor.scss';

/** Creates a lesson at the end of a course, or edits one, which changes it in every course that uses it. */
const LessonEditor: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid, lessonUuid } = useParams();
  const isNew = lessonUuid === 'new';
  const lessonState = useEditableLesson(isNew ? undefined : lessonUuid);
  const courseState = useEditableCourse(courseUuid);

  const error = lessonState.error ?? courseState.error;
  if (error) {
    return <ErrorState headerTitle={t('lesson', 'Lesson')} error={error} />;
  }
  if (lessonState.isLoading || courseState.isLoading) {
    return <InlineLoading description={t('loading', 'Loading...')} />;
  }
  return (
    <LessonForm
      key={lessonUuid}
      courseUuid={courseUuid}
      modules={courseState.course?.modules ?? []}
      lesson={lessonState.lesson}
    />
  );
};

interface LessonFormProps {
  courseUuid: string;
  modules: EditableModule[];
  /** The lesson to edit, or nothing for a new one. */
  lesson: EditableLesson | undefined;
}

const LessonForm: React.FC<LessonFormProps> = ({ courseUuid, modules, lesson }) => {
  const { t } = useTranslation();
  const blockTypeLabels = useBlockTypeLabels();
  const [draft, setDraft] = useState<EditableLesson>(lesson ?? { names: {}, content: [createBlock('paragraph')] });
  /** What the draft started from, or nothing until a new lesson is saved. */
  const [saved, setSaved] = useState(lesson);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const setHasUnsavedChanges = useUnsavedChangesPrompt();
  const change = (changes: Partial<EditableLesson>) => {
    setHasUnsavedChanges(true);
    setDraft((current) => ({ ...current, ...changes }));
  };
  const insertBlock = (index: number, block: ContentBlock) => {
    setHasUnsavedChanges(true);
    setDraft((current) => ({
      ...current,
      content: [...current.content.slice(0, index), block, ...current.content.slice(index)],
    }));
  };

  // An upload or a save finishing would write the blocks it started with, leaving out a block restored meanwhile.
  const isBusy = useRef(false);
  isBusy.current = isUploading || isSaving;
  const offerUndo = (block: ContentBlock, index: number, title: string) =>
    showSnackbar({
      kind: 'info',
      isLowContrast: true,
      title,
      actionButtonLabel: t('undo', 'Undo'),
      onActionButtonClick: () =>
        isBusy.current
          ? offerUndo(block, index, t('undoWhenDone', 'Undo once the upload or save has finished'))
          : insertBlock(index, block),
    });

  // The server would refuse an incomplete lesson with a message about its JSON, so the fields are checked here.
  const isComplete = hasEnglish(draft.names) && draft.content.length > 0 && draft.content.every(isBlockComplete);
  const [blockedSaves, setBlockedSaves] = useState(0);
  const showErrors = blockedSaves > 0;
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (blockedSaves > 0) {
      const firstProblem = fields.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-block-error]');
      firstProblem?.scrollIntoView({ block: 'center' });
      firstProblem?.focus();
    }
  }, [blockedSaves]);

  const handleSave = () => {
    if (!isComplete) {
      setBlockedSaves((count) => count + 1);
      return;
    }
    save(draft);
  };

  const save = async (draft: EditableLesson) => {
    let current = draft;
    setIsSaving(true);
    try {
      const { data } = await saveLesson(draft, saved);
      // A retry after the module could not be added updates the lesson instead of creating another.
      current = { ...draft, uuid: data.uuid, version: data.version };
      setDraft(current);
      setSaved(current);
      if (!lesson) {
        await addModule(courseUuid, {
          moduleType: 'LESSON',
          lesson: data.uuid,
          sortWeight: nextSortWeight(modules),
          required: true,
        });
      }
      setHasUnsavedChanges(false);
      showSnackbar({ kind: 'success', isLowContrast: true, title: t('lessonSaved', 'Lesson saved') });
      navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/edit` });
    } catch (error) {
      setIsSaving(false);
      if (isConflict(error) && confirmSaveOverNewerChanges(t, () => save({ ...current, version: undefined }))) {
        return;
      }
      showSnackbar({
        kind: 'error',
        title: t('lessonNotSaved', 'The lesson could not be saved'),
        subtitle: getErrorMessage(t, error),
      });
    }
  };

  return (
    <EditorPage
      title={lesson ? t('editLesson', 'Edit lesson') : t('newLesson', 'New lesson')}
      backTo={`/courses/${courseUuid}/edit`}
      backLabel={t('backToCourseEditor', 'Back to the course editor')}
      isSaving={isSaving}
      draft={draft}
      isLocked={isUploading || isSaving}
      onSave={handleSave}
      renderPreview={(language) => (
        <LessonBody
          lesson={{
            name: getLocalizedText(language, draft.names),
            estimatedMinutes: draft.estimatedMinutes ?? undefined,
            content: draft.content,
          }}
        />
      )}
    >
      <div ref={fields} className={styles.fields}>
        <SectionCard title={t('details', 'Details')} padded>
          <LocalizedTextInput
            id="lesson-name"
            labelText={t('name', 'Name')}
            value={draft.names}
            onChange={(names) => change({ names: names ?? {} })}
            invalidText={
              showErrors && !hasEnglish(draft.names) ? t('enterEnglishText', 'Enter the text in English') : undefined
            }
          />
          <LocalizedTextInput
            id="lesson-description"
            labelText={t('description', 'Description')}
            value={draft.descriptions}
            onChange={(descriptions) => change({ descriptions: descriptions ?? {} })}
            multiline
          />
          <NumberInput
            id="lesson-minutes"
            label={t('estimatedMinutes', 'Estimated minutes')}
            min={0}
            allowEmpty
            hideSteppers
            value={draft.estimatedMinutes ?? ''}
            onChange={(_, { value }) => change({ estimatedMinutes: value === '' ? null : Number(value) })}
          />
        </SectionCard>
        <SectionCard title={t('content', 'Content')} padded>
          <ListEditor
            items={draft.content}
            onChange={(content) => change({ content })}
            itemLabel={(index) => t('blockNumber', 'Block {{number}}', { number: index + 1 })}
            onItemRemoved={(block, index) => offerUndo(block, index, t('blockRemoved', 'Block removed'))}
          >
            {(block, onBlockChange, index) => (
              <>
                <h3 className={styles.blockType}>{blockTypeLabels[block.type]}</h3>
                <BlockFields
                  id={`block-${index}`}
                  block={block}
                  onChange={onBlockChange}
                  onUploadingChange={setIsUploading}
                  showErrors={showErrors}
                />
                <AddBlockMenu
                  label={t('addBlockBelow', 'Add block below')}
                  kind="ghost"
                  size="sm"
                  onAdd={(type) => insertBlock(index + 1, createBlock(type))}
                />
              </>
            )}
          </ListEditor>
          {showErrors && draft.content.length === 0 && (
            <p className={styles.blockError} data-block-error>
              {t('addBlockRequired', 'Add at least one block')}
            </p>
          )}
          <AddBlockMenu
            label={t('addBlock', 'Add block')}
            kind="tertiary"
            size="md"
            onAdd={(type) => insertBlock(draft.content.length, createBlock(type))}
          />
        </SectionCard>
        {showErrors && !isComplete && (
          <InlineNotification
            kind="error"
            role="alert"
            lowContrast
            hideCloseButton
            title={t('lessonIncomplete', 'Some fields are incomplete')}
            subtitle={t('lessonIncompleteDetail', 'Fix the marked fields, then save again.')}
          />
        )}
      </div>
    </EditorPage>
  );
};

interface AddBlockMenuProps {
  label: string;
  kind: 'ghost' | 'tertiary';
  size: 'sm' | 'md';
  onAdd: (type: BlockType) => void;
}

const AddBlockMenu: React.FC<AddBlockMenuProps> = ({ label, kind, size, onAdd }) => {
  const blockTypeLabels = useBlockTypeLabels();
  return (
    <MenuButton
      kind={kind}
      size={size}
      label={label}
      className={classNames(styles.addBlock, { [styles.addBlockBelow]: kind === 'ghost' })}
    >
      {(Object.keys(blockTypeLabels) as BlockType[]).map((type) => (
        <MenuItem key={type} label={blockTypeLabels[type]} onClick={() => onAdd(type)} />
      ))}
    </MenuButton>
  );
};

export default LessonEditor;
