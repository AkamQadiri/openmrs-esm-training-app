import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, MenuButton, MenuItem } from '@carbon/react';
import { navigate, PenIcon, restBaseUrl, showSnackbar, UserFollowIcon } from '@openmrs/esm-framework';
import { duplicateCourse, purgeCourse, restoreCourse, retireCourse } from '../../resources/course.resource';
import { type CourseStructure } from '../../types';
import { showConfirmModal } from '../../utils/confirm';
import { downloadFile } from '../../utils/download';
import { getErrorMessage, isolate } from '../../utils/helpers';
import { openModal } from '../../utils/modal';
import { useTrainingAccess } from '../../utils/training-access';

interface CourseManageActionsProps {
  courseUuid: string;
  /** Only a published course that is not retired can be assigned. */
  course: Pick<CourseStructure, 'name' | 'published' | 'retired'>;
  /** Loads the course again after it was retired or restored. Called without arguments, so it can be SWR's mutate. */
  onChange: () => void;
  className?: string;
}

/**
 * Edits, assigns, exports and duplicates a course, and retires it or restores or permanently deletes a retired one, for
 * those who manage courses.
 */
const CourseManageActions: React.FC<CourseManageActionsProps> = ({ courseUuid, course, onChange, className }) => {
  const { t } = useTranslation();
  const { canManageCourses, canPurgeCourses } = useTrainingAccess();
  const names = { course: isolate(course.name), interpolation: { escapeValue: false } };

  // A ref as well as state, since a double click comes before the re-render that disables the buttons.
  const busy = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  const run = async <T,>(action: () => Promise<T>, done: string, failed: string, after: (result: T) => void) => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setIsBusy(true);
    let result: T;
    try {
      result = await action();
    } catch (error) {
      showSnackbar({ kind: 'error', title: failed, subtitle: getErrorMessage(t, error) });
      return;
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
    showSnackbar({ kind: 'success', isLowContrast: true, title: done });
    after(result);
  };

  const confirm = (title: string, explanation: string, confirmLabel: string, onConfirm: () => void) =>
    showConfirmModal({ title, explanation, confirmLabel, onConfirm });

  if (!canManageCourses) {
    return null;
  }

  const retire = () =>
    confirm(
      t('retireCourseQuestion', 'Retire {{course}}?', names),
      t(
        'retireCourseExplanation',
        'It leaves the catalog and nobody else can enroll in it. Students already enrolled can still finish it. You can restore it later.',
      ),
      t('retire', 'Retire'),
      () =>
        run(
          () => retireCourse(courseUuid),
          t('courseRetired', 'Course retired'),
          t('courseNotRetired', 'The course could not be retired'),
          () => onChange(),
        ),
    );

  const exportCourse = async () => {
    try {
      await downloadFile(`${restBaseUrl}/training/coursearchive/${courseUuid}`, `${course.name}.zip`);
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('courseNotExported', 'The course could not be exported'),
        subtitle: getErrorMessage(t, error),
      });
    }
  };

  const purge = () =>
    confirm(
      t('deleteCourseQuestion', 'Delete {{course}} permanently?', names),
      t(
        'deleteCourseExplanation',
        'The course is removed from the database and cannot be restored. This is only possible while nobody has enrolled in it. Its lessons and exercises stay.',
      ),
      t('deletePermanently', 'Delete permanently'),
      () =>
        run(
          () => purgeCourse(courseUuid),
          t('courseDeleted', 'Course deleted'),
          t('courseNotDeleted', 'The course could not be deleted'),
          () => navigate({ to: `${window.spaBase}/training/courses` }),
        ),
    );

  return (
    <div className={className}>
      <Button
        kind="ghost"
        renderIcon={(props) => <PenIcon size={16} {...props} />}
        onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/edit` })}
      >
        {t('editCourse', 'Edit course')}
      </Button>
      {course.published && !course.retired && (
        <Button
          kind="ghost"
          renderIcon={(props) => <UserFollowIcon size={16} {...props} />}
          onClick={() => openModal('training-assign-course-modal', { courseUuid, courseName: course.name })}
        >
          {t('assignCourse', 'Assign course')}
        </Button>
      )}
      {course.retired && (
        <Button
          kind="ghost"
          disabled={isBusy}
          onClick={() =>
            run(
              () => restoreCourse(courseUuid),
              t('courseRestored', 'Course restored'),
              t('courseNotRestored', 'The course could not be restored'),
              () => onChange(),
            )
          }
        >
          {t('restoreCourse', 'Restore course')}
        </Button>
      )}
      {/* What a manager does less often, so that the course's header stays short. */}
      <MenuButton kind="ghost" label={t('moreActions', 'More actions')}>
        <MenuItem label={t('exportCourse', 'Export course')} onClick={exportCourse} />
        <MenuItem
          label={t('duplicateCourse', 'Duplicate course')}
          disabled={isBusy}
          onClick={() =>
            run(
              () => duplicateCourse(courseUuid),
              t('courseDuplicated', 'Course duplicated'),
              t('courseNotDuplicated', 'The course could not be duplicated'),
              ({ data }) => navigate({ to: `${window.spaBase}/training/courses/${data.uuid}` }),
            )
          }
        />
        {!course.retired && <MenuItem label={t('retireCourse', 'Retire course')} disabled={isBusy} onClick={retire} />}
        {course.retired && canPurgeCourses && (
          <MenuItem
            kind="danger"
            label={t('deletePermanently', 'Delete permanently')}
            disabled={isBusy}
            onClick={purge}
          />
        )}
      </MenuButton>
    </div>
  );
};

export default CourseManageActions;
