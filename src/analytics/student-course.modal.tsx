import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DataTableSkeleton, ModalBody, ModalFooter, ModalHeader, Tag } from '@carbon/react';
import { ErrorState, getCoreTranslation, showSnackbar } from '@openmrs/esm-framework';
import { DataTableWrapper, DueDatePicker, ModuleTypeTag } from '../components';
import { useRevalidateAnalytics } from '../resources/analytics.resource';
import { useCourseStructure } from '../resources/course.resource';
import {
  changeDueDate,
  resetEnrollment,
  resetModule,
  unassignCourse,
  useStudentModuleRecords,
} from '../resources/enrollment.resource';
import { type CourseDetail, type CourseModule } from '../types';
import { getErrorMessage, isolate, isOptional, isPastDay, parseDueDate, toDateString } from '../utils/helpers';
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

/** What a reset that waits for the manager's confirmation would reset, or the due date, which waits for a new one. */
type PendingChange = { module: CourseModule; progressUuid: string } | 'course' | 'dateDue';

/**
 * A student's progress and graded attempts in each module of a course. Course managers can reset a module or the
 * course, so that the student does it again, and change the due date of an assignment or take it off.
 *
 * A reset is confirmed in this dialog, since the framework lays out a dialog opened over another one off center.
 */
const StudentCourseModal: React.FC<StudentCourseModalProps> = ({ detail, studentName, onChange, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const { canManageCourses } = useTrainingAccess();
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(detail.courseUuid);
  const records = useStudentModuleRecords(detail.enrollmentUuid);
  const revalidateAnalytics = useRevalidateAnalytics();
  // The detail is a copy taken when the modal opened, so the modal keeps track of what it changed itself.
  const [assigned, setAssigned] = useState(detail.assigned);
  const [completed, setCompleted] = useState(detail.dateCompleted != null);
  const [savedDateDue, setSavedDateDue] = useState(detail.dateDue ? parseDueDate(detail.dateDue) : null);
  const [dateDue, setDateDue] = useState<Date | null>(null);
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
      await Promise.all([records.mutate(), revalidateAnalytics()]);
      onChange();
    } catch (error) {
      showSnackbar({ kind: 'error', title: failed, subtitle: getErrorMessage(t, error) });
    } finally {
      setIsWorking(false);
    }
  };

  const [pendingChange, setPendingChange] = useState<PendingChange>(null);
  // The button that a cancelled change goes back to: 'course', 'dateDue' or a module uuid. The buttons are not shown
  // while the change waits, so each one takes the focus when it shows again. A button that does not show right away,
  // such as while the records load, does not take it later: refs are set before effects run.
  const cancelledChange = useRef<string>(null);
  useEffect(() => {
    cancelledChange.current = null;
  }, [pendingChange]);
  const focusIfCancelled = (key: string) => (button: HTMLButtonElement | null) => {
    if (button && cancelledChange.current === key) {
      cancelledChange.current = null;
      button.focus();
    }
  };

  const cancelChange = () => {
    cancelledChange.current = typeof pendingChange === 'string' ? pendingChange : pendingChange.module.uuid;
    setPendingChange(null);
  };

  const modules = courseStructure?.modules ?? [];
  const opensCourseAgain =
    completed &&
    pendingChange &&
    pendingChange !== 'dateDue' &&
    (pendingChange === 'course' || !isOptional(modules, pendingChange.module));

  const confirmChange = () => {
    setPendingChange(null);
    if (pendingChange === 'dateDue') {
      run(
        async () => {
          await changeDueDate(detail.enrollmentUuid, dateDue && toDateString(dateDue));
          setSavedDateDue(dateDue);
        },
        t('dueDateChanged', 'Due date changed'),
        t('dueDateNotChanged', 'The due date could not be changed'),
      );
      return;
    }
    const reset = async (action: () => Promise<unknown>) => {
      await action();
      if (opensCourseAgain) {
        setCompleted(false);
      }
    };
    if (pendingChange === 'course') {
      run(
        () => reset(() => resetEnrollment(detail.enrollmentUuid)),
        t('courseReset', 'Course reset'),
        t('courseNotReset', 'The course could not be reset'),
      );
    } else {
      run(
        () => reset(() => resetModule(detail.enrollmentUuid, pendingChange.progressUuid)),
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
  if (pendingChange === 'course') {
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
  } else if (pendingChange === 'dateDue') {
    content = <DueDatePicker value={dateDue} onChange={setDateDue} />;
  } else if (pendingChange) {
    content = (
      <>
        <h3 className={styles.question}>
          {t('resetModuleQuestion', "Reset {{student}}'s progress in {{module}}?", {
            ...names,
            module: isolate(pendingChange.module.display),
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
            onClick={() => setPendingChange({ module, progressUuid: progress.uuid })}
          >
            {t('reset', 'Reset')}
          </Button>
        ),
      };
    });
    content = (
      <>
        {canManageCourses && assigned && (
          <div className={styles.assignmentActions}>
            {!completed && (
              <Button
                ref={focusIfCancelled('dateDue')}
                kind="ghost"
                size="sm"
                disabled={isWorking}
                onClick={() => {
                  setDateDue(savedDateDue);
                  setPendingChange('dateDue');
                }}
              >
                {t('changeDueDate', 'Change due date')}
              </Button>
            )}
            <Button
              kind="ghost"
              size="sm"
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
          </div>
        )}
        <DataTableWrapper ariaLabel={detail.courseName} rows={rows} headers={headers} />
      </>
    );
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
      {pendingChange ? (
        <ModalFooter>
          {/* Cancel takes the focus, as it is the safer choice. */}
          <Button kind="secondary" onClick={cancelChange} autoFocus>
            {t('cancel', 'Cancel')}
          </Button>
          {pendingChange === 'dateDue' ? (
            <Button kind="primary" onClick={confirmChange} disabled={isPastDay(dateDue)}>
              {t('save', 'Save')}
            </Button>
          ) : (
            <Button kind="danger" onClick={confirmChange}>
              {pendingChange === 'course' ? t('resetCourse', 'Reset course') : t('resetModule', 'Reset module')}
            </Button>
          )}
        </ModalFooter>
      ) : (
        <ModalFooter>
          {canManageCourses && (
            <Button
              ref={focusIfCancelled('course')}
              kind="danger--ghost"
              disabled={isWorking}
              onClick={() => setPendingChange('course')}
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
