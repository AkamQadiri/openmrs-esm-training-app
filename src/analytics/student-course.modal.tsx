import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, ModalBody, ModalFooter, ModalHeader, Tag } from '@carbon/react';
import { ErrorState, getCoreTranslation, showSnackbar } from '@openmrs/esm-framework';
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
import { getErrorMessage, isolate } from '../utils/helpers';
import { useModalHeaderRef } from '../utils/modal';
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

/** What a reset that waits for the manager's confirmation would reset. */
type PendingReset = { module: CourseModule; progressUuid: string } | 'course';

/**
 * A student's progress and graded attempts in each module of a course. Course managers can reset a module or the
 * course, so that the student does it again, and take an assignment off.
 *
 * A reset is confirmed in this dialog, since the framework lays out a dialog opened over another one off center.
 */
const StudentCourseModal: React.FC<StudentCourseModalProps> = ({ detail, studentName, onChange, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const { canManageCourses } = useTrainingAccess();
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(detail.courseUuid);
  const records = useStudentModuleRecords(detail.enrollmentUuid);
  const revalidateCourseAnalytics = useRevalidateCourseAnalytics();
  // The detail is a copy taken when the modal opened, so the modal keeps track of what it changed itself.
  const [assigned, setAssigned] = useState(detail.assigned);
  const [completed, setCompleted] = useState(detail.dateCompleted != null);
  const [isWorking, setIsWorking] = useState(false);
  const names = {
    student: isolate(studentName),
    course: isolate(detail.courseName),
    interpolation: { escapeValue: false },
  };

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

  const [pendingReset, setPendingReset] = useState<PendingReset>(null);
  // The Reset button that a cancelled confirmation goes back to: 'course' or a module uuid. The buttons are not shown
  // while the confirmation is, so each one takes the focus when it shows again. A button that does not show right away,
  // such as while the records load, does not take it later: refs are set before effects run.
  const cancelledReset = useRef<string>(null);
  useEffect(() => {
    cancelledReset.current = null;
  }, [pendingReset]);
  const focusIfCancelled = (key: string) => (button: HTMLButtonElement | null) => {
    if (button && cancelledReset.current === key) {
      cancelledReset.current = null;
      button.focus();
    }
  };

  const cancelReset = () => {
    cancelledReset.current = pendingReset === 'course' ? 'course' : pendingReset.module.uuid;
    setPendingReset(null);
  };

  const modules = courseStructure?.modules ?? [];
  // A module counts toward completing the course if it is required, or if none is.
  const opensCourseAgain =
    completed &&
    pendingReset &&
    (pendingReset === 'course' || pendingReset.module.required || !modules.some((module) => module.required));

  const confirmReset = () => {
    setPendingReset(null);
    const reset = async (action: () => Promise<unknown>) => {
      await action();
      if (opensCourseAgain) {
        setCompleted(false);
      }
    };
    if (pendingReset === 'course') {
      run(
        () => reset(() => resetEnrollment(detail.enrollmentUuid)),
        t('courseReset', 'Course reset'),
        t('courseNotReset', 'The course could not be reset'),
      );
    } else {
      run(
        () => reset(() => resetModule(detail.enrollmentUuid, pendingReset.progressUuid)),
        t('moduleReset', 'Module reset'),
        t('moduleNotReset', 'The module could not be reset'),
      );
    }
  };

  const opensAgainWarning = opensCourseAgain && (
    <p className={styles.warning}>
      {t(
        'resetOpensCourseAgain',
        'The student completed this course. Resetting opens it again: they have no score or certificate until they complete it again. The record of this completion is kept.',
      )}
    </p>
  );

  let content: React.ReactNode;
  if (pendingReset === 'course') {
    content = (
      <>
        <h3 className={styles.question}>
          {t('resetCourseQuestion', "Reset {{student}}'s progress in {{course}}?", names)}
        </h3>
        <p>
          {t(
            'resetCourseExplanation',
            'The student starts the course over. Their answers stay in the records but no longer count.',
          )}
        </p>
        {opensAgainWarning}
      </>
    );
  } else if (pendingReset) {
    content = (
      <>
        <h3 className={styles.question}>
          {t('resetModuleQuestion', "Reset {{student}}'s progress in {{module}}?", {
            ...names,
            module: isolate(pendingReset.module.display),
          })}
        </h3>
        <p>
          {t(
            'resetModuleExplanation',
            'The student does the module again. Their answers stay in the records but no longer count.',
          )}
        </p>
        {opensAgainWarning}
      </>
    );
  } else if (isLoadingCourse || records.isLoading) {
    content = <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  } else if (courseError || records.error) {
    content = <ErrorState headerTitle={detail.courseName} error={courseError ?? records.error} />;
  } else {
    const headers = [
      { key: 'module', header: t('module', 'Module') },
      { key: 'status', header: t('status', 'Status') },
      { key: 'attempts', header: t('attempts', 'Attempts') },
      ...(canManageCourses ? [{ key: 'action', header: t('actions', 'Actions'), isHidden: true }] : []),
    ];
    const rows = modules.map((module) => {
      const progress = records.progressByModule.get(module.uuid);
      const attempts = module.exercise ? records.attemptsByExercise(module.exercise.uuid) : [];
      return {
        id: module.uuid,
        module: (
          <span className={styles.module}>
            <span dir="auto">{module.display}</span>
            <ModuleTypeTag moduleType={module.moduleType} />
          </span>
        ),
        status: !progress
          ? t('moduleNotStarted', 'Not started')
          : progress.completed
            ? t('moduleCompleted', 'Completed')
            : t('moduleStarted', 'Started'),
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
            {attempts.at(-1)?.problems.length > 0 && (
              <ul aria-label={t('lastCheckFound', 'What the last check found')} className={styles.problems}>
                {attempts.at(-1).problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            )}
          </span>
        ) : (
          ''
        ),
        action: progress && (
          <Button
            ref={focusIfCancelled(module.uuid)}
            kind="ghost"
            aria-label={t('resetNamedModule', 'Reset: {{module}}', {
              module: module.display,
              interpolation: { escapeValue: false },
            })}
            size="sm"
            disabled={isWorking}
            onClick={() => setPendingReset({ module, progressUuid: progress.uuid })}
          >
            {t('reset', 'Reset')}
          </Button>
        ),
      };
    });
    content = <DataTableWrapper ariaLabel={detail.courseName} rows={rows} headers={headers} />;
  }

  return (
    <>
      <ModalHeader
        ref={headerRef}
        closeModal={close}
        iconDescription={getCoreTranslation('close')}
        label={studentName}
        title={<span dir="auto">{detail.courseName}</span>}
      />
      <ModalBody>{content}</ModalBody>
      {pendingReset ? (
        <ModalFooter>
          {/* Cancel takes the focus, as it is the safer choice. */}
          <Button kind="secondary" onClick={cancelReset} autoFocus>
            {t('cancel', 'Cancel')}
          </Button>
          <Button kind="danger" onClick={confirmReset}>
            {pendingReset === 'course' ? t('resetCourse', 'Reset course') : t('resetModule', 'Reset module')}
          </Button>
        </ModalFooter>
      ) : (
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
            <Button
              ref={focusIfCancelled('course')}
              kind="danger--ghost"
              disabled={isWorking}
              onClick={() => setPendingReset('course')}
            >
              {t('resetCourse', 'Reset course')}
            </Button>
          )}
          <Button kind="secondary" onClick={close}>
            {t('close', 'Close')}
          </Button>
        </ModalFooter>
      )}
    </>
  );
};

export default StudentCourseModal;
