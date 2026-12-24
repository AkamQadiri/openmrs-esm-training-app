import React from 'react';
import { type TFunction } from 'i18next';
import { formatDate, navigate, showToast } from '@openmrs/esm-framework';
import { fetchUserEnrollments } from '../resources/enrollment.resource';
import { type CourseEnrollment } from '../types';
import { compareDueDates, formatList, isolate, parseDueDate, toDate, toDateString } from '../utils/helpers';

const reminderWindowMs = 7 * 24 * 60 * 60 * 1000;

/** The open courses a learner should hear about. Each course is in one group only, the most pressing. */
export interface TrainingReminders {
  overdue: Array<CourseEnrollment>;
  dueToday: Array<CourseEnrollment>;
  /** Due after today, within a week. */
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
  // Due dates are days such as "2026-12-31", which compare as text in date order.
  const date = new Date(now);
  const today = toDateString(date);
  const weekFromToday = toDateString(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7));
  const due = open.filter((enrollment) => enrollment.dateDue);
  // Overdue as the server tells, which the other screens show, while the days ahead are the learner's own.
  const overdue = due.filter((enrollment) => enrollment.overdue);
  // Also a course due yesterday here that the server, whose day may still be yesterday, does not count as overdue yet.
  const dueToday = due.filter((enrollment) => !enrollment.overdue && enrollment.dateDue <= today);
  const dueSoon = due.filter((enrollment) => enrollment.dateDue > today && enrollment.dateDue <= weekFromToday);
  const newlyAssigned = open.filter(
    (enrollment) =>
      enrollment.dateAssigned &&
      !enrollment.lastAccessedModule &&
      now - toDate(enrollment.dateAssigned).getTime() <= reminderWindowMs &&
      !overdue.includes(enrollment) &&
      !dueToday.includes(enrollment) &&
      !dueSoon.includes(enrollment),
  );
  return { overdue, dueToday, dueSoon, newlyAssigned };
}

/** Whether a course is overdue or due today, which the reminders warn of. */
export function isUrgent({ overdue, dueToday }: TrainingReminders): boolean {
  return overdue.length + dueToday.length > 0;
}

export function hasReminders({ overdue, dueToday, dueSoon, newlyAssigned }: TrainingReminders): boolean {
  return overdue.length + dueToday.length + dueSoon.length + newlyAssigned.length > 0;
}

/** One sentence for each group of reminders that has courses, the most pressing first, with each course's due date. */
export function describeReminders(t: TFunction, reminders: TrainingReminders): Array<string> {
  const { overdue, dueToday, dueSoon, newlyAssigned } = reminders;
  const courseName = (enrollment: CourseEnrollment) => isolate(enrollment.course.display ?? '');
  // A date even for today, as "due Today" reads wrong. The courses due today need none.
  const withDueDate = (enrollment: CourseEnrollment) =>
    enrollment.dateDue
      ? t('courseDueOn', '{{course}} (due {{date}})', {
          course: courseName(enrollment),
          date: formatDate(parseDueDate(enrollment.dateDue), { time: false, noToday: true }),
          interpolation: { escapeValue: false },
        })
      : courseName(enrollment);
  // The courses with a due date come first, so that "A and B (due 11 January)" does not seem to date both.
  const courses = (enrollments: Array<CourseEnrollment>, describe = withDueDate) => ({
    courses: formatList([...enrollments].sort((a, b) => compareDueDates(a.dateDue, b.dateDue)).map(describe)),
    interpolation: { escapeValue: false },
  });
  return [
    overdue.length > 0 && t('remindersOverdue', 'Overdue: {{courses}}', courses(overdue)),
    dueToday.length > 0 && t('remindersDueToday', 'Due today: {{courses}}', courses(dueToday, courseName)),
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
    kind: isUrgent(reminders) ? 'warning' : 'info',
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
