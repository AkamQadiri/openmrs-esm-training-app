import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import {
  DownloadIcon,
  navigate,
  PenIcon,
  showModal,
  showSnackbar,
  TrashCanIcon,
  UserFollowIcon,
} from '@openmrs/esm-framework';
import {
  duplicateCourse,
  getCourseArchiveUrl,
  purgeCourse,
  restoreCourse,
  retireCourse,
} from '../../resources/course.resource';
import { type CourseStructure } from '../../types';
import { showConfirmModal } from '../../utils/confirm';
import { getErrorMessage } from '../../utils/helpers';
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
  const names = { course: course.name, interpolation: { escapeValue: false } };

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
          onClick={() => showModal('training-assign-course-modal', { courseUuid, courseName: course.name })}
        >
          {t('assignCourse', 'Assign course')}
        </Button>
      )}
      <Button
        kind="ghost"
        href={getCourseArchiveUrl(courseUuid)}
        renderIcon={(props) => <DownloadIcon size={16} {...props} />}
      >
        {t('exportCourse', 'Export course')}
      </Button>
      <Button
        kind="ghost"
        disabled={isBusy}
        onClick={() =>
          run(
            () => duplicateCourse(courseUuid),
            t('courseDuplicated', 'Course duplicated'),
            t('courseNotDuplicated', 'The course could not be duplicated'),
            ({ data }) => navigate({ to: `${window.spaBase}/training/courses/${data.uuid}` }),
          )
        }
      >
        {t('duplicateCourse', 'Duplicate course')}
      </Button>
      {course.retired ? (
        <>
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
          {canPurgeCourses && (
            <Button
              kind="danger--ghost"
              disabled={isBusy}
              renderIcon={(props) => <TrashCanIcon size={16} {...props} />}
              onClick={() =>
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
                )
              }
            >
              {t('deletePermanently', 'Delete permanently')}
            </Button>
          )}
        </>
      ) : (
        <Button
          kind="ghost"
          disabled={isBusy}
          onClick={() =>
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
            )
          }
        >
          {t('retireCourse', 'Retire course')}
        </Button>
      )}
    </div>
  );
};

export default CourseManageActions;
