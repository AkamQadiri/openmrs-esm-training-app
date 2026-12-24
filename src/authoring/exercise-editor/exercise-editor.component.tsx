import React, { useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';
import { useParams } from 'react-router-dom';
import { type TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, NumberInput, Select, SelectItem } from '@carbon/react';
import { ErrorState, getLocale, navigate, showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification, SectionCard } from '../../components';
import { ExercisePreview } from '../../courses/course-content/exercises/exercise-viewer.component';
import {
  type BaseExerciseContent,
  type ConceptCreationContent,
  type Exercise,
  type ExerciseType,
  type FillInBlankContent,
  type FormCreationContent,
  type MatchingContent,
  type MultipleChoiceContent,
} from '../../types';
import { confirmSaveOverNewerChanges, showConfirmModal } from '../../utils/confirm';
import { useLanguageName } from '../../utils/content-language';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import {
  formatList,
  formatLongDate,
  getErrorMessage,
  getLocalizedText,
  isConflict,
  isolate,
} from '../../utils/helpers';
import { useUnsavedChangesPrompt } from '../../utils/unsaved-changes';
import {
  addModule,
  type EditableExercise,
  type EditableModule,
  nextSortWeight,
  regradeExercise,
  saveExercise,
  toComparable,
  useEditableCourse,
  useEditableExercise,
} from '../authoring.resource';
import EditorPage from '../editor-page.component';
import LocalizedTextInput from '../localized-text-input.component';
import ConceptCreationForm, { hasCompleteMappings, hasValidLimits } from './concept-creation-form.component';
import QuestionImageField, { isQuestionImageComplete } from './question-image-field.component';
import { createExerciseContent, getPreviewContent, hasEnglishTexts, useEnglishTextError } from './exercise-content';
import FillInBlankForm, {
  getRepeatedOptions,
  getTranslationsWithOtherBlanks,
  hasAnswerForEveryBlank,
  withAnswersForBlanks,
} from './fill-in-blank-form.component';
import FormCreationForm, { hasRequiredFormDetails } from './form-creation-form.component';
import MatchingForm, { hasMatchForEveryLeftItem } from './matching-form.component';
import MultipleChoiceForm, { hasCorrectOption } from './multiple-choice-form.component';
import OrderingForm, { withItemsInAnswerOrder } from './ordering-form.component';
import TrueFalseForm, { hasRightAnswer } from './true-false-form.component';
import styles from '../editor-page.scss';

/** Creates an exercise at the end of a course, or edits one, which changes it in every course that uses it. */
const ExerciseEditor: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid, exerciseUuid } = useParams();
  const isNew = exerciseUuid === 'new';
  const exerciseState = useEditableExercise(isNew ? undefined : exerciseUuid);
  const courseState = useEditableCourse(courseUuid);

  // Loading the exercise again after a regrade can fail too, which keeps the form and what was entered in it.
  const error = (exerciseState.exercise ? undefined : exerciseState.error) ?? courseState.error;
  if (error) {
    return <ErrorState headerTitle={t('exercise', 'Exercise')} error={error} />;
  }
  if (exerciseState.isLoading || courseState.isLoading) {
    return <InlineLoading description={t('loading', 'Loading...')} />;
  }
  return (
    <ExerciseEditorForm
      key={exerciseUuid}
      courseUuid={courseUuid}
      modules={courseState.course?.modules ?? []}
      exercise={exerciseState.exercise}
      onRegraded={exerciseState.mutate}
    />
  );
};

interface ExerciseEditorFormProps {
  courseUuid: string;
  modules: EditableModule[];
  /** The exercise to edit, or nothing for a new one. */
  exercise: EditableExercise | undefined;
  /** Loads the exercise again, which says who regraded it last. */
  onRegraded: () => Promise<unknown>;
}

const ExerciseEditorForm: React.FC<ExerciseEditorFormProps> = ({ courseUuid, modules, exercise, onRegraded }) => {
  const { t } = useTranslation();
  const languageName = useLanguageName();
  const exerciseTypeLabels = useExerciseTypeLabels();
  const [draft, setDraft] = useState<EditableExercise>(() =>
    exercise
      ? withItemsInAnswerOrder(exercise)
      : { names: {}, allowRetry: true, ...createExerciseContent('MULTIPLE_CHOICE') },
  );
  /** What the draft started from, or nothing until a new exercise is saved. */
  const [saved, setSaved] = useState(exercise && draft);
  const hasNewAnswer = Boolean(saved) && getGradingKey(draft) !== getGradingKey(saved);
  // Kept while the content is unchanged, so that a preview opened again shows the same shuffle.
  const { exerciseType, content, validation } = draft;
  const previewContent = useMemo(
    () => getPreviewContent({ exerciseType, content, validation }, exercise),
    [exerciseType, content, validation, exercise],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isRegrading, setIsRegrading] = useState(false);
  // A regrade uses the saved answer key, which unsaved edits in the form may differ from.
  const [hasChanges, setHasChanges] = useState(false);
  const [blockedSaves, setBlockedSaves] = useState(0);
  const unpassableNotice = useRef<HTMLDivElement>(null);
  const setHasUnsavedChanges = useUnsavedChangesPrompt();
  const change = (changes: Partial<EditableExercise>) => {
    setHasUnsavedChanges(true);
    setHasChanges(true);
    setDraft((current) => ({ ...current, ...changes }));
  };
  const hasEnteredContent = useRef(false);
  const changeAnswer = (content: unknown, validation: unknown) => {
    hasEnteredContent.current = true;
    change({ content: content as EditableExercise['content'], validation: validation as object });
  };
  const changeType = (type: ExerciseType) => {
    hasEnteredContent.current = false;
    setBlockedSaves(0);
    change(createExerciseContent(type));
  };

  /** Why no student could get the exercise right, if that is so. */
  const getUnpassableReason = () => {
    if (
      draft.exerciseType === 'MULTIPLE_CHOICE' &&
      !hasCorrectOption(draft.content as MultipleChoiceContent, draft.validation as never)
    ) {
      return t('chooseCorrectOption', 'Choose the correct option.');
    }
    if (draft.exerciseType === 'TRUE_FALSE' && !hasRightAnswer(draft.validation as never)) {
      return t('chooseTrueOrFalse', 'Choose whether the statement is true or false.');
    }
    if (
      draft.exerciseType === 'FILL_IN_BLANK' &&
      !hasAnswerForEveryBlank(draft.content as FillInBlankContent, draft.validation as never)
    ) {
      return t('chooseAnswerForEveryBlank', 'Choose the correct answer for every blank.');
    }
    if (
      draft.exerciseType === 'FILL_IN_BLANK' &&
      (draft.content as FillInBlankContent).options.some((option) => !option.en?.trim())
    ) {
      return t('enterEnglishOfEveryOption', 'Enter the English text of every option, which students answer with.');
    }
    if (draft.exerciseType === 'FILL_IN_BLANK' && getRepeatedOptions(draft.content as FillInBlankContent).length > 0) {
      return t('giveOptionsOwnText', 'Give each option its own English text.');
    }
    if (draft.exerciseType === 'FILL_IN_BLANK') {
      const languages = getTranslationsWithOtherBlanks(draft.content as FillInBlankContent);
      if (languages.length > 0) {
        return t('translationBlanksDiffer', 'Use the blanks of the English text in each translation: {{languages}}.', {
          languages: formatList(languages.map(languageName)),
          interpolation: { escapeValue: false },
        });
      }
    }
    if (
      draft.exerciseType === 'MATCHING' &&
      !hasMatchForEveryLeftItem(draft.content as MatchingContent, draft.validation as never)
    ) {
      return t('chooseMatchForEveryItem', 'Choose the match of every item in the first column.');
    }
    if (draft.exerciseType === 'FORM_CREATION' && !hasRequiredFormDetails(draft.content as FormCreationContent)) {
      return t(
        'enterFormDetails',
        'Enter the encounter type, the English description and a version that starts with a digit. Students cannot save a form without them.',
      );
    }
    if (
      !hasEnglishTexts(draft) ||
      !isQuestionImageComplete((draft.content as BaseExerciseContent).image) ||
      (draft.exerciseType === 'CONCEPT_CREATION' &&
        !(
          hasCompleteMappings(draft.content as ConceptCreationContent) &&
          hasValidLimits(draft.content as ConceptCreationContent)
        ))
    ) {
      return t('lessonIncompleteDetail', 'Fix the marked fields, then save again.');
    }
    return undefined;
  };

  // Once a save was refused, the reason stays in the form until the exercise is fixed.
  const unpassableReason = blockedSaves > 0 ? getUnpassableReason() : undefined;
  const englishTextError = useEnglishTextError(blockedSaves > 0);
  useEffect(() => {
    if (blockedSaves > 0) {
      unpassableNotice.current?.scrollIntoView({ block: 'center' });
    }
  }, [blockedSaves]);

  const handleSave = () => {
    if (getUnpassableReason()) {
      setBlockedSaves((count) => count + 1);
      return;
    }
    if (exercise?.answered && hasNewAnswer) {
      showConfirmModal({
        title: t('changeCorrectAnswerQuestion', 'Change the correct answer?'),
        explanation: t(
          'changeCorrectAnswerExplanation',
          'Students have already answered this exercise. Their answers keep the grades they got until you use Regrade answers, and new answers are graded against the changed answer.',
        ),
        confirmLabel: t('save', 'Save'),
        isDanger: false,
        onConfirm: () => save(draft),
      });
      return;
    }
    save(draft);
  };

  const save = async (draft: EditableExercise) => {
    let current = draft;
    setIsSaving(true);
    try {
      const { data } = await saveExercise(
        { ...draft, validation: getSavedValidation(draft) },
        saved && { ...saved, validation: getSavedValidation(saved) },
      );
      // A retry after the module could not be added updates the exercise instead of creating another.
      current = { ...draft, uuid: data.uuid, version: data.version };
      setDraft(current);
      setSaved(current);
      if (!exercise) {
        await addModule(courseUuid, {
          moduleType: 'EXERCISE',
          exercise: data.uuid,
          sortWeight: nextSortWeight(modules),
          required: true,
        });
      }
      setHasUnsavedChanges(false);
      // Students' answers keep their grades from the old answer key, which the author can regrade from here. Saving
      // over newer changes, which goes without a version, can also change what a concept or form must have.
      const canRegrade = data.answered && (hasNewAnswer || (exercise && draft.version === undefined));
      showSnackbar({
        kind: 'success',
        isLowContrast: true,
        title: t('exerciseSaved', 'Exercise saved'),
        ...(canRegrade && {
          subtitle: t('regradeAfterSave', 'Answers given before keep their grades until you regrade them.'),
          actionButtonLabel: t('regradeAnswers', 'Regrade answers'),
          onActionButtonClick: () => confirmRegrade(t, () => regradeAnswers(t, data.uuid)),
          autoClose: false,
        }),
      });
      navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/edit` });
    } catch (error) {
      setIsSaving(false);
      if (isConflict(error) && confirmSaveOverNewerChanges(t, () => save({ ...current, version: undefined }))) {
        return;
      }
      showSnackbar({
        kind: 'error',
        title: t('exerciseNotSaved', 'The exercise could not be saved'),
        subtitle: getErrorMessage(t, error),
      });
    }
  };

  const regrade = async () => {
    setIsRegrading(true);
    try {
      if (await regradeAnswers(t, exercise.uuid)) {
        await onRegraded();
      }
    } finally {
      setIsRegrading(false);
    }
  };

  const formProps = {
    id: 'exercise',
    content: draft.content as never,
    validation: draft.validation as never,
    onChange: changeAnswer,
    showErrors: blockedSaves > 0,
  };
  const typeForms: Record<ExerciseType, React.ReactNode> = {
    MULTIPLE_CHOICE: <MultipleChoiceForm {...formProps} />,
    TRUE_FALSE: <TrueFalseForm {...formProps} />,
    FILL_IN_BLANK: <FillInBlankForm {...formProps} />,
    MATCHING: <MatchingForm {...formProps} />,
    ORDERING: <OrderingForm {...formProps} />,
    CONCEPT_CREATION: <ConceptCreationForm {...formProps} />,
    FORM_CREATION: <FormCreationForm {...formProps} />,
  };

  return (
    <EditorPage
      title={exercise ? t('editExercise', 'Edit exercise') : t('newExercise', 'New exercise')}
      backTo={`/courses/${courseUuid}/edit`}
      backLabel={t('backToCourseEditor', 'Back to the course editor')}
      isSaving={isSaving}
      isLocked={isUploading || isSaving}
      draft={draft}
      onSave={handleSave}
      renderPreview={(language) => (
        <ExercisePreview
          exercise={
            {
              uuid: draft.uuid,
              name: getLocalizedText(language, draft.names),
              exerciseType: draft.exerciseType,
              content: previewContent,
            } as Exercise
          }
        />
      )}
    >
      <SectionCard title={t('details', 'Details')} padded>
        <LocalizedTextInput
          id="exercise-name"
          labelText={t('name', 'Name')}
          value={draft.names}
          onChange={(names) => change({ names: names ?? {} })}
          invalidText={englishTextError(draft.names)}
        />
        <div className={styles.row}>
          <Select
            id="exercise-type"
            labelText={t('exerciseType', 'Exercise type')}
            helperText={exercise && t('exerciseTypeFixed', 'The type of a saved exercise cannot change.')}
            value={draft.exerciseType}
            readOnly={Boolean(exercise)}
            onChange={(event) => {
              // Carbon's read-only select blocks the mouse and arrow keys, but not typing the first letter of a type.
              if (exercise) {
                return;
              }
              const type = event.target.value as ExerciseType;
              if (!hasEnteredContent.current) {
                changeType(type);
                return;
              }
              showConfirmModal({
                title: t('changeExerciseTypeQuestion', 'Change the exercise type?'),
                explanation: t(
                  'changeExerciseTypeExplanation',
                  'What you entered for this type, such as the question and its answers, will be lost.',
                ),
                confirmLabel: t('changeType', 'Change type'),
                onConfirm: () => changeType(type),
              });
            }}
          >
            {(Object.keys(exerciseTypeLabels) as ExerciseType[]).map((type) => (
              <SelectItem key={type} value={type} text={exerciseTypeLabels[type]} />
            ))}
          </Select>
          <NumberInput
            id="exercise-minutes"
            label={t('estimatedMinutes', 'Estimated minutes')}
            min={0}
            allowEmpty
            hideSteppers
            value={draft.estimatedMinutes ?? ''}
            onChange={(_, { value }) => change({ estimatedMinutes: value === '' ? null : Number(value) })}
          />
        </div>
      </SectionCard>
      <SectionCard
        title={t('questionAndAnswer', 'Question and answer')}
        padded
        headerAction={
          exercise && (
            <Button
              kind="ghost"
              size="sm"
              onClick={() => confirmRegrade(t, regrade)}
              disabled={isRegrading || hasChanges}
              aria-describedby={hasChanges ? 'regrade-reason' : undefined}
            >
              {t('regradeAnswers', 'Regrade answers')}
            </Button>
          )
        }
      >
        {/* Hidden rather than left out until the form changes, so that the fields below do not move. */}
        {exercise && (
          <p id="regrade-reason" className={classNames(styles.note, { [styles.hidden]: !hasChanges })}>
            {t('saveBeforeRegrading', 'Save your changes to regrade the answers against them.')}
          </p>
        )}
        {exercise?.dateRegraded && (
          <p className={styles.note}>
            {t('lastRegraded', 'Last regraded by {{user}} on {{date}}', {
              user: isolate(exercise.regradedBy?.person?.display ?? exercise.regradedBy?.display ?? ''),
              date: formatLongDate(exercise.dateRegraded),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        {unpassableReason && (
          <div ref={unpassableNotice}>
            <InlineNotification
              kind="error"
              role="alert"
              lowContrast
              hideCloseButton
              title={t('exerciseNotSaved', 'The exercise could not be saved')}
              subtitle={unpassableReason}
            />
          </div>
        )}
        {typeForms[draft.exerciseType]}
        <QuestionImageField
          image={(draft.content as BaseExerciseContent).image}
          onChange={(image) => changeAnswer({ ...(draft.content as BaseExerciseContent), image }, draft.validation)}
          onUploadingChange={setIsUploading}
          showErrors={blockedSaves > 0}
        />
      </SectionCard>
      <SectionCard title={t('feedback', 'Feedback')} padded>
        <LocalizedTextInput
          id="exercise-correct"
          labelText={t('feedbackCorrect', 'Message for a correct answer (optional)')}
          value={draft.feedback?.correct}
          onChange={(correct) => change({ feedback: { ...draft.feedback, correct } })}
          invalidText={englishTextError(draft.feedback?.correct, { optional: true })}
          multiline
        />
        <LocalizedTextInput
          id="exercise-incorrect"
          labelText={t('feedbackIncorrect', 'Message for a wrong answer (optional)')}
          value={draft.feedback?.incorrect}
          onChange={(incorrect) => change({ feedback: { ...draft.feedback, incorrect } })}
          invalidText={englishTextError(draft.feedback?.incorrect, { optional: true })}
          multiline
        />
        <Checkbox
          id="exercise-retry"
          labelText={t('allowRetry', 'Students can try again after a wrong answer')}
          checked={draft.allowRetry ?? true}
          onChange={(_, { checked }) => change({ allowRetry: checked })}
        />
      </SectionCard>
    </EditorPage>
  );
};

export default ExerciseEditor;

/** Asks the author to confirm a regrade, which can lower grades. */
function confirmRegrade(t: TFunction, regrade: () => Promise<unknown>) {
  showConfirmModal({
    title: t('regradeAnswersQuestion', 'Regrade answers?'),
    explanation: t(
      'regradeAnswersExplanation',
      "Each student's answer that counts toward their score is graded again against the saved answer key, and their course scores are recalculated. Grades can go up or down.",
    ),
    confirmLabel: t('regradeAnswers', 'Regrade answers'),
    isDanger: false,
    onConfirm: regrade,
  });
}

/**
 * Regrades the students' answers to the exercise and says how many grades changed, or why it failed. Runs on its own,
 * since it can be started from the snackbar of a save, after the editor has closed.
 */
async function regradeAnswers(t: TFunction, exerciseUuid: string) {
  try {
    const { data } = await regradeExercise(exerciseUuid);
    showSnackbar({
      kind: 'success',
      isLowContrast: true,
      title: t('answersRegraded', '{{count}} answers regraded', {
        count: data.regraded,
        defaultValue_one: '{{count}} answer regraded',
      }),
      subtitle: t('gradesChanged', '{{count}} grades changed', {
        count: data.changed,
        defaultValue_one: '{{count}} grade changed',
      }),
    });
    return true;
  } catch (error) {
    showSnackbar({
      kind: 'error',
      title: t('answersNotRegraded', 'The answers could not be regraded'),
      subtitle: getErrorMessage(t, error),
    });
    return false;
  }
}

/** The answer key as it is saved: a fill-in-blank exercise keeps the answers only of the blanks in its text. */
function getSavedValidation(exercise: EditableExercise) {
  return exercise.exerciseType === 'FILL_IN_BLANK'
    ? withAnswersForBlanks(exercise.content as FillInBlankContent, exercise.validation as never)
    : exercise.validation;
}

/** What the exercise is graded against: its answer key, or the requirements of a concept or form to create. */
function getGradingKey(exercise: EditableExercise) {
  const { requirements } = exercise.content as { requirements?: unknown };
  return toComparable({ validation: getSavedValidation(exercise) ?? null, requirements });
}
