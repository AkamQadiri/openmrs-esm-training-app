import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, CheckboxGroup, NumberInput, Toggle } from '@carbon/react';
import { ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification, SectionCard } from '../components';
import { useCourseCategories } from '../resources/course.resource';
import { confirmSaveOverNewerChanges, showConfirmModal } from '../utils/confirm';
import { getErrorMessage, isConflict } from '../utils/helpers';
import { type CourseCategory } from '../types';
import { openModal } from '../utils/modal';
import { useUnsavedChangesPrompt } from '../utils/unsaved-changes';
import { type EditableCourse, saveCourse, useEditableCourse } from './authoring.resource';
import EditorPage from './editor-page.component';
import LocalizedTextInput from './localized-text-input.component';
import ModuleList from './module-list.component';
import styles from './editor-page.scss';

/** Creates a course, or edits one and the order of its lessons and exercises. */
const CourseEditor: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams();
  const { course, error, isLoading, mutate } = useEditableCourse(courseUuid);

  // Loading it again after a change can fail too, which keeps the form and what was entered in it.
  if (error && !course) {
    return <ErrorState headerTitle={t('course', 'Course')} error={error} />;
  }
  if (isLoading) {
    return <InlineLoading description={t('loading', 'Loading...')} />;
  }
  return <CourseForm key={course?.uuid} course={course} onSaved={mutate} />;
};

interface CourseFormProps {
  course: EditableCourse | undefined;
  /** Loads the course again. */
  onSaved: () => Promise<{ data: EditableCourse } | undefined>;
}

const CourseForm: React.FC<CourseFormProps> = ({ course, onSaved }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<EditableCourse>(course ?? { names: {} });
  /** What the draft started from. The course itself also shows changes that others saved since. */
  const [saved, setSaved] = useState(course);
  const [isSaving, setIsSaving] = useState(false);
  const setHasUnsavedChanges = useUnsavedChangesPrompt();
  const change = (changes: Partial<EditableCourse>) => {
    setHasUnsavedChanges(true);
    setDraft((current) => ({ ...current, ...changes }));
  };

  const save = async (draft: EditableCourse) => {
    setIsSaving(true);
    try {
      const { data } = await saveCourse(draft, saved);
      setHasUnsavedChanges(false);
      showSnackbar({ kind: 'success', isLowContrast: true, title: t('courseSaved', 'Course saved') });
      if (course) {
        const reloaded = (await onSaved())?.data;
        // Another version when the course could not be loaded, or was saved again meanwhile.
        const current = reloaded?.version === data.version ? reloaded : { ...draft, version: data.version };
        setSaved(current);
        setDraft(current);
      } else {
        navigate({ to: `${window.spaBase}/training/courses/${data.uuid}/edit` });
      }
    } catch (error) {
      if (isConflict(error) && confirmSaveOverNewerChanges(t, () => save({ ...draft, version: undefined }))) {
        return;
      }
      showSnackbar({
        kind: 'error',
        title: t('courseNotSaved', 'The course could not be saved'),
        subtitle: getErrorMessage(t, error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Publishing and unpublishing change what students see, so they are confirmed rather than saved with the details.
  const handleSave = () => {
    const publishing = Boolean(draft.published);
    if (!course || publishing === Boolean(saved.published)) {
      save(draft);
      return;
    }
    showConfirmModal({
      title: publishing
        ? t('publishCourseQuestion', 'Publish this course?')
        : t('unpublishCourseQuestion', 'Unpublish this course?'),
      explanation: publishing
        ? course.revision > 1
          ? t(
              'publishRevisionExplanation',
              'It replaces the earlier revision for new students. Those partway through the earlier one finish it.',
            )
          : t('publishCourseExplanation', 'Students can find the course in the catalog and enroll in it.')
        : t(
            'unpublishCourseExplanation',
            'Students can no longer find the course or enroll in it. Students already enrolled keep their progress and can still finish it.',
          ),
      confirmLabel: publishing ? t('publish', 'Publish') : t('unpublish', 'Unpublish'),
      isDanger: !publishing,
      onConfirm: () => save(draft),
    });
  };

  return (
    <EditorPage
      title={course ? t('editCourse', 'Edit course') : t('newCourse', 'New course')}
      backTo={course ? `/courses/${course.uuid}` : '/courses'}
      backLabel={course ? t('backToCourse', 'Back to course') : t('backToCourses', 'Back to courses')}
      isSaving={isSaving}
      isLocked={isSaving}
      draft={draft}
      onSave={handleSave}
      after={
        course && (
          <ModuleList
            courseUuid={course.uuid}
            modules={course.modules ?? []}
            hasStudents={course.hasStudents}
            onChange={onSaved}
          />
        )
      }
    >
      {course?.hasStudents ? (
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title={t('courseHasStudents', 'Students are enrolled in this course')}
          subtitle={t(
            'courseHasStudentsExplanation',
            'They see changes to its texts, lessons and exercises right away. To change the pass mark, or which modules it has, their order or which are required, create a revision from the course page.',
          )}
        />
      ) : (
        course?.published && (
          <InlineNotification
            kind="info"
            lowContrast
            hideCloseButton
            title={t('courseIsPublished', 'This course is published')}
            subtitle={t('publishedChangesVisible', 'Students see changes to its lessons and exercises right away.')}
          />
        )
      )}
      <SectionCard title={t('details', 'Details')} padded>
        <LocalizedTextInput
          id="course-name"
          labelText={t('name', 'Name')}
          value={draft.names}
          onChange={(names) => change({ names: names ?? {} })}
        />
        <LocalizedTextInput
          id="course-description"
          labelText={t('description', 'Description')}
          value={draft.descriptions}
          onChange={(descriptions) => change({ descriptions: descriptions ?? {} })}
          multiline
        />
        <LocalizedTextInput
          id="course-objectives"
          labelText={t('objectivesOptional', 'Learning objectives (optional)')}
          helperText={t('objectivesHelp', 'What students can do after the course, one objective on each line.')}
          value={draft.objectives}
          onChange={(objectives) => change({ objectives: objectives ?? {} })}
          multiline
        />
        <LocalizedTextInput
          id="course-audience"
          labelText={t('audienceOptional', 'Who it is for (optional)')}
          value={draft.audience}
          onChange={(audience) => change({ audience: audience ?? {} })}
          multiline
        />
        <CategoryChoice value={draft.categories ?? []} onChange={(categories) => change({ categories })} />
        <div className={styles.row}>
          <NumberInput
            id="course-pass-mark"
            label={t('passMarkPercent', 'Pass mark (%)')}
            helperText={t(
              'passMarkHelp',
              'The share of required exercises, or of all exercises when none is required, that a student must answer correctly on the first try to pass and get a certificate. Leave it empty to give every student who completes the course a certificate.',
            )}
            invalidText={t('passMarkInvalid', 'Enter a percentage from 1 to 100')}
            min={1}
            max={100}
            disabled={course?.hasStudents}
            allowEmpty
            hideSteppers
            value={draft.passMark ?? ''}
            onChange={(_, { value }) => change({ passMark: value === '' ? null : Number(value) })}
          />
          <NumberInput
            id="course-valid-months"
            label={t('validMonths', 'Certificate valid for (months)')}
            helperText={t(
              'validMonthsHelp',
              'Students can take the course again from 30 days before the certificate expires, and those it was assigned to are assigned it again then. Leave it empty for a certificate that does not expire.',
            )}
            invalidText={t('validMonthsInvalid', 'Enter a number of months from 2 to 120')}
            min={2}
            max={120}
            allowEmpty
            hideSteppers
            value={draft.validMonths ?? ''}
            onChange={(_, { value }) => change({ validMonths: value === '' ? null : Number(value) })}
          />
          {/* The server publishes only a course that has modules, which a new course gets after it is saved. A
              course that is or is about to be published keeps the toggle, so that it can be switched off. */}
          {(course?.modules?.length > 0 || course?.published || draft.published) && (
            <Toggle
              id="course-published"
              labelText={t('status', 'Status')}
              labelA={t('unpublished', 'Unpublished')}
              labelB={t('published', 'Published')}
              toggled={draft.published ?? false}
              onToggle={(published) => change({ published })}
            />
          )}
        </div>
      </SectionCard>
    </EditorPage>
  );
};

interface CategoryChoiceProps {
  value: Array<CourseCategory>;
  onChange: (categories: Array<CourseCategory>) => void;
}

/** Chooses what the course is about among the categories, which a dialog edits. */
const CategoryChoice: React.FC<CategoryChoiceProps> = ({ value, onChange }) => {
  const { t } = useTranslation();
  const { categories, error, mutate } = useCourseCategories();

  return (
    <div className={styles.fieldGroup}>
      <CheckboxGroup
        legendText={t('categories', 'Categories')}
        orientation="horizontal"
        invalid={Boolean(error)}
        invalidText={error && getErrorMessage(t, error)}
        helperText={categories.length === 0 && !error ? t('noCategories', 'There are no categories yet.') : undefined}
      >
        {categories.map((category) => (
          <Checkbox
            key={category.uuid}
            id={`category-${category.uuid}`}
            labelText={category.display}
            checked={value.some((chosen) => chosen.uuid === category.uuid)}
            onChange={(_, { checked }) =>
              onChange(checked ? [...value, category] : value.filter((chosen) => chosen.uuid !== category.uuid))
            }
          />
        ))}
      </CheckboxGroup>
      <Button
        kind="ghost"
        size="sm"
        onClick={() =>
          openModal('training-course-categories-modal', {
            size: 'md',
            // A deleted category has left the course, which the draft would otherwise still name.
            onChange: async () => {
              const uuids = new Set((await mutate())?.flatMap(({ data }) => data.results).map(({ uuid }) => uuid));
              if (value.some((chosen) => !uuids.has(chosen.uuid))) {
                onChange(value.filter((chosen) => uuids.has(chosen.uuid)));
              }
            },
          })
        }
      >
        {t('editCategories', 'Edit categories')}
      </Button>
    </div>
  );
};

export default CourseEditor;
