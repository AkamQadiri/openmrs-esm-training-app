import { describe, expect, it } from 'vitest';
import { type CourseEnrollment } from '../types';
import { describeReminders, getTrainingReminders } from './training-reminders';

const now = Date.parse('2026-12-21T12:00:00.000Z');
const day = 24 * 60 * 60 * 1000;
const iso = (time: number) => new Date(time).toISOString();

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
        enrollment('late', { dateDue: iso(now - day), lastAccessedModule: { uuid: 'm1' } }),
        enrollment('soon', { dateDue: iso(now + 3 * day), dateAssigned: iso(now - day) }),
        enrollment('new', { dateAssigned: iso(now - 2 * day) }),
        enrollment('later', { dateDue: iso(now + 20 * day), lastAccessedModule: { uuid: 'm1' } }),
      ],
      now,
    );

    expect(reminders.overdue.map((item) => item.uuid)).toEqual(['late']);
    expect(reminders.dueSoon.map((item) => item.uuid)).toEqual(['soon']);
    expect(reminders.newlyAssigned.map((item) => item.uuid)).toEqual(['new']);
  });

  it('leaves out completed courses, test enrollments, and courses started, chosen or assigned long ago', () => {
    const reminders = getTrainingReminders(
      [
        enrollment('completed', { dateDue: iso(now - day), dateCompleted: iso(now - 2 * day) }),
        enrollment('test', { dateDue: iso(now - day), test: true }),
        enrollment('started', { dateAssigned: iso(now - day), lastAccessedModule: { uuid: 'm1' } }),
        enrollment('self-enrolled', { dateAssigned: null, assigned: false }),
        enrollment('old', {}),
      ],
      now,
    );

    expect(reminders).toEqual({ overdue: [], dueSoon: [], newlyAssigned: [] });
  });
});

describe('describeReminders', () => {
  it('gives a sentence for each group that has courses', () => {
    const t = ((key: string, defaultValue: string) => `${key}: ${defaultValue}`) as never;
    const reminders = { overdue: [enrollment('late', {})], dueSoon: [], newlyAssigned: [enrollment('new', {})] };

    expect(describeReminders(t, reminders)).toEqual([
      'remindersOverdue: Overdue: {{courses}}',
      'remindersNewlyAssigned: Newly assigned: {{courses}}',
    ]);
  });
});
