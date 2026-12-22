import React from 'react';
import { type TFunction } from 'i18next';
import { navigate, showToast } from '@openmrs/esm-framework';
import { fetchUserEnrollments } from '../resources/enrollment.resource';
import { type CourseEnrollment } from '../types';
import { formatList, isolate, toDate } from '../utils/helpers';

const reminderWindowMs = 7 * 24 * 60 * 60 * 1000;

/** The open courses a learner should hear about. Each course is in one group only, the most pressing. */
export interface TrainingReminders {
  overdue: Array<CourseEnrollment>;
  dueSoon: Array<CourseEnrollment>;
  /** Assigned in the last week and not started. */
  newlyAssigned: Array<CourseEnrollment>;
}

/**
 * Sorts the learner's open courses into reminders, leaving out completed courses and the test enrollments an author
 * makes to try a draft.
 */
export function getTrainingReminders(enrollments: Array<CourseEnrollment>, now = Date.now()): TrainingReminders {
  const open = enrollments.filter((enrollment) => !enrollment.test && !enrollment.dateCompleted);
  const dueTime = (enrollment: CourseEnrollment) =>
    enrollment.dateDue ? toDate(enrollment.dateDue).getTime() : undefined;
  const overdue = open.filter((enrollment) => dueTime(enrollment) < now);
  const dueSoon = open.filter(
    (enrollment) => dueTime(enrollment) >= now && dueTime(enrollment) - now <= reminderWindowMs,
  );
  const newlyAssigned = open.filter(
    (enrollment) =>
      enrollment.dateAssigned &&
      !enrollment.lastAccessedModule &&
      now - toDate(enrollment.dateAssigned).getTime() <= reminderWindowMs &&
      !overdue.includes(enrollment) &&
      !dueSoon.includes(enrollment),
  );
  return { overdue, dueSoon, newlyAssigned };
}

export function hasReminders({ overdue, dueSoon, newlyAssigned }: TrainingReminders): boolean {
  return overdue.length + dueSoon.length + newlyAssigned.length > 0;
}

/** One sentence for each group of reminders that has courses, the most pressing first. */
export function describeReminders(t: TFunction, { overdue, dueSoon, newlyAssigned }: TrainingReminders): Array<string> {
  const courses = (enrollments: Array<CourseEnrollment>) => ({
    courses: formatList(enrollments.map((enrollment) => isolate(enrollment.course.display ?? ''))),
    interpolation: { escapeValue: false },
  });
  return [
    overdue.length > 0 && t('remindersOverdue', 'Overdue: {{courses}}', courses(overdue)),
    dueSoon.length > 0 && t('remindersDueSoon', 'Due within a week: {{courses}}', courses(dueSoon)),
    newlyAssigned.length > 0 && t('remindersNewlyAssigned', 'Newly assigned: {{courses}}', courses(newlyAssigned)),
  ].filter(Boolean);
}

/**
 * Shows the learner a toast with their training reminders, if they have any. The toast is the only way O3 has to tell
 * them, as it does not show OpenMRS alerts.
 */
export async function showReminderToast(moduleName: string, userUuid: string): Promise<void> {
  const [reminders] = await Promise.all([
    fetchUserEnrollments(userUuid).then((enrollments) => getTrainingReminders(enrollments)),
    window.i18next.loadNamespaces(moduleName),
  ]);
  if (!hasReminders(reminders)) {
    return;
  }
  const t = window.i18next.getFixedT(null, moduleName);
  showToast({
    kind: reminders.overdue.length > 0 ? 'warning' : 'info',
    title: t('trainingReminders', 'Training reminders'),
    description: (
      <>
        {describeReminders(t, reminders).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </>
    ),
    actionButtonLabel: t('goToTraining', 'Go to training'),
    onActionButtonClick: () => navigate({ to: `${window.spaBase}/training/dashboard` }),
  });
}
