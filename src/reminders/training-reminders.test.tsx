import { describe, expect, it, vi } from 'vitest';
import { formatDate } from '@openmrs/esm-framework';
import { type CourseEnrollment } from '../types';
import { toDateString } from '../utils/helpers';
import { describeReminders, getTrainingReminders } from './training-reminders';

// Noon in the time zone the tests run in, so that the day's end is hours away.
const now = new Date(2026, 11, 21, 12).getTime();
const day = 24 * 60 * 60 * 1000;
const iso = (time: number) => new Date(time).toISOString();
const dayOf = (time: number) => toDateString(new Date(time));

function enrollment(name: string, fields: Partial<CourseEnrollment>): CourseEnrollment {
  return {
    uuid: name,
    course: { uuid: name, display: name },
    progressPercentage: 0,
    assigned: true,
    dateAssigned: iso(now - 30 * day),
    ...fields,
  };
}

describe('getTrainingReminders', () => {
  it('puts each open course in its most pressing group', () => {
    const reminders = getTrainingReminders(
      [
        enrollment('late', { dateDue: dayOf(now - day), overdue: true, lastAccessedModule: { uuid: 'm1' } }),
        enrollment('soon', { dateDue: dayOf(now + 3 * day), dateAssigned: iso(now - day) }),
        enrollment('new', { dateAssigned: iso(now - 2 * day) }),
        enrollment('later', { dateDue: dayOf(now + 20 * day), lastAccessedModule: { uuid: 'm1' } }),
      ],
      now,
    );

    expect(reminders.overdue.map((item) => item.uuid)).toEqual(['late']);
    expect(reminders.dueSoon.map((item) => item.uuid)).toEqual(['soon']);
    expect(reminders.newlyAssigned.map((item) => item.uuid)).toEqual(['new']);
  });

  it('keeps a course due today apart from those due within a week, and leaves overdue to the server', () => {
    const reminders = getTrainingReminders(
      [
        enrollment('today', { dateDue: '2026-12-21' }),
        enrollment('tomorrow', { dateDue: '2026-12-22' }),
        enrollment('yesterday', { dateDue: '2026-12-20', overdue: true }),
        // The server's day is still the 20th, so the course is not overdue yet: it is due today there.
        enrollment('behind', { dateDue: '2026-12-20', overdue: false }),
      ],
      now,
    );

    expect(reminders.overdue.map((item) => item.uuid)).toEqual(['yesterday']);
    expect(reminders.dueToday.map((item) => item.uuid)).toEqual(['today', 'behind']);
    expect(reminders.dueSoon.map((item) => item.uuid)).toEqual(['tomorrow']);
  });

  it('counts a course due a week from today as due within a week, and one due the day after as not', () => {
    const reminders = getTrainingReminders(
      [
        enrollment('week', { dateDue: '2026-12-28', lastAccessedModule: { uuid: 'm1' } }),
        enrollment('eightDays', { dateDue: '2026-12-29', lastAccessedModule: { uuid: 'm1' } }),
      ],
      now,
    );

    expect(reminders.dueSoon.map((item) => item.uuid)).toEqual(['week']);
  });

  it('leaves out completed courses, test enrollments, and courses started, chosen or assigned long ago', () => {
    const reminders = getTrainingReminders(
      [
        enrollment('completed', { dateDue: dayOf(now - day), dateCompleted: iso(now - 2 * day) }),
        enrollment('test', { dateDue: dayOf(now - day), test: true }),
        enrollment('started', { dateAssigned: iso(now - day), lastAccessedModule: { uuid: 'm1' } }),
        enrollment('self-enrolled', { dateAssigned: null, assigned: false }),
        enrollment('old', {}),
      ],
      now,
    );

    expect(reminders).toEqual({ overdue: [], dueToday: [], dueSoon: [], newlyAssigned: [] });
  });
});

describe('describeReminders', () => {
  it('gives a sentence for each group that has courses, with the due date of each course due after today', () => {
    const t = vi.fn((key: string, defaultValue: string) => `${key}: ${defaultValue}`) as never;
    const reminders = {
      overdue: [enrollment('late', { dateDue: '2026-12-20' })],
      dueToday: [enrollment('today', { dateDue: '2026-12-21' })],
      dueSoon: [],
      newlyAssigned: [enrollment('new', {})],
    };

    expect(describeReminders(t, reminders)).toEqual([
      'remindersOverdue: Overdue: {{courses}}',
      'remindersDueToday: Due today: {{courses}}',
      'remindersNewlyAssigned: Newly assigned: {{courses}}',
    ]);
    expect(t).toHaveBeenCalledWith('courseDueOn', '{{course}} (due {{date}})', {
      course: '\u2068late\u2069',
      date: formatDate(new Date(2026, 11, 20), { time: false, noToday: true }),
      interpolation: { escapeValue: false },
    });
    expect(t).toHaveBeenCalledTimes(4);
  });

  it('names the newly assigned courses with a due date before those without one', () => {
    const t = vi.fn((key: string, defaultValue: string, options: Record<string, string>) =>
      key === 'courseDueOn' ? `${options.course} (due)` : options.courses,
    ) as never;
    const reminders = {
      overdue: [],
      dueToday: [],
      dueSoon: [],
      newlyAssigned: [enrollment('undated', {}), enrollment('dated', { dateDue: '2027-01-11' })],
    };

    expect(describeReminders(t, reminders)).toEqual(['\u2068dated\u2069 (due) and \u2068undated\u2069']);
  });
});
