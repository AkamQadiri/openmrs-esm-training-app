import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, ModalBody, ModalFooter, ModalHeader, Tag } from '@carbon/react';
import { ErrorState, showSnackbar } from '@openmrs/esm-framework';
import { DataTableWrapper, ModuleTypeTag } from '../components';
import { useRevalidateCourseAnalytics } from '../resources/analytics.resource';
import { useCourseStructure } from '../resources/course.resource';
import {
  resetEnrollment,
  resetModule,
  unassignCourse,
  useStudentModuleRecords,
} from '../resources/enrollment.resource';
import { type CourseDetail, type CourseModule } from '../types';
import { showConfirmModal } from '../utils/confirm';
import { getErrorMessage } from '../utils/helpers';
import { useTrainingAccess } from '../utils/training-access';
import styles from './student-course.scss';

interface StudentCourseModalProps {
  detail: CourseDetail;
  studentName: string;
  /** Loads the student's analytics again after a change. */
  onChange: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/**
 * A student's progress and graded attempts in each module of a course. Course managers can reset a module or the
 * course, so that the student does it again, and take an assignment off.
 */
const StudentCourseModal: React.FC<StudentCourseModalProps> = ({ detail, studentName, onChange, close }) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(detail.courseUuid);
  const records = useStudentModuleRecords(detail.enrollmentUuid);
  const revalidateCourseAnalytics = useRevalidateCourseAnalytics();
  // The detail is a copy taken when the modal opened, so the modal keeps track of removing the assignment itself.
  const [assigned, setAssigned] = useState(detail.assigned);
  const [isWorking, setIsWorking] = useState(false);
  const names = { student: studentName, course: detail.courseName, interpolation: { escapeValue: false } };

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    setIsWorking(true);
    try {
      await action();
      showSnackbar({ kind: 'success', isLowContrast: true, title: done });
      await Promise.all([records.mutate(), revalidateCourseAnalytics(detail.courseUuid)]);
      onChange();
    } catch (error) {
      showSnackbar({ kind: 'error', title: failed, subtitle: getErrorMessage(t, error) });
    } finally {
      setIsWorking(false);
    }
  };

  const confirmCourseReset = () =>
    showConfirmModal({
      title: t('resetCourseQuestion', "Reset {{student}}'s progress in {{course}}?", names),
      explanation: t(
        'resetCourseExplanation',
        'The student starts the course over. Their answers stay in the records but no longer count.',
      ),
      confirmLabel: t('resetCourse', 'Reset course'),
      onConfirm: () =>
        run(
          () => resetEnrollment(detail.enrollmentUuid),
          t('courseReset', 'Course reset'),
          t('courseNotReset', 'The course could not be reset'),
        ),
    });

  const confirmModuleReset = (module: CourseModule, progressUuid: string) =>
    showConfirmModal({
      title: t('resetModuleQuestion', "Reset {{student}}'s progress in {{module}}?", {
        ...names,
        module: module.display,
      }),
      explanation: t(
        'resetModuleExplanation',
        'The student does the module again. Their answers stay in the records but no longer count.',
      ),
      confirmLabel: t('resetModule', 'Reset module'),
      onConfirm: () =>
        run(
          () => resetModule(detail.enrollmentUuid, progressUuid),
          t('moduleReset', 'Module reset'),
          t('moduleNotReset', 'The module could not be reset'),
        ),
    });

  let content: React.ReactNode;
  if (isLoadingCourse || records.isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (courseError || records.error) {
    content = <ErrorState headerTitle={detail.courseName} error={courseError ?? records.error} />;
  } else {
    const headers = [
      { key: 'module', header: t('module', 'Module') },
      { key: 'status', header: t('status', 'Status') },
      { key: 'attempts', header: t('attempts', 'Attempts') },
      ...(canManageCourses ? [{ key: 'action', header: '' }] : []),
    ];
    const rows = (courseStructure?.modules ?? []).map((module) => {
      const progress = records.progressByModule.get(module.uuid);
      const attempts = module.exercise ? records.attemptsByExercise(module.exercise.uuid) : [];
      return {
        id: module.uuid,
        module: (
          <span className={styles.module}>
            {module.display}
            <ModuleTypeTag moduleType={module.moduleType} />
          </span>
        ),
        status: !progress
          ? t('notStarted', 'Not started')
          : progress.completed
            ? t('completed', 'Completed')
            : t('started', 'Started'),
        attempts: module.exercise ? (
          <span className={styles.attempts}>
            {attempts.length === 0 && '-'}
            {attempts.map((attempt, index) => (
              <Tag key={attempt.uuid} type={attempt.correct ? 'green' : 'red'} size="sm">
                {attempt.correct
                  ? t('attemptCorrect', '{{number}}: correct', { number: index + 1 })
                  : t('attemptWrong', '{{number}}: wrong', { number: index + 1 })}
              </Tag>
            ))}
          </span>
        ) : (
          ''
        ),
        action: progress && (
          <Button kind="ghost" size="sm" disabled={isWorking} onClick={() => confirmModuleReset(module, progress.uuid)}>
            {t('reset', 'Reset')}
          </Button>
        ),
      };
    });
    content = <DataTableWrapper ariaLabel={detail.courseName} rows={rows} headers={headers} />;
  }

  return (
    <>
      <ModalHeader closeModal={close} label={studentName} title={detail.courseName} />
      <ModalBody>{content}</ModalBody>
      <ModalFooter>
        {canManageCourses && assigned && (
          <Button
            kind="ghost"
            disabled={isWorking}
            onClick={() =>
              run(
                async () => {
                  await unassignCourse(detail.enrollmentUuid);
                  setAssigned(false);
                },
                t('assignmentRemoved', 'Assignment removed'),
                t('assignmentNotRemoved', 'The assignment could not be removed'),
              )
            }
          >
            {t('removeAssignment', 'Remove assignment')}
          </Button>
        )}
        {canManageCourses && (
          <Button kind="danger--ghost" disabled={isWorking} onClick={confirmCourseReset}>
            {t('resetCourse', 'Reset course')}
          </Button>
        )}
        <Button kind="secondary" onClick={close}>
          {t('close', 'Close')}
        </Button>
      </ModalFooter>
    </>
  );
};

export default StudentCourseModal;
