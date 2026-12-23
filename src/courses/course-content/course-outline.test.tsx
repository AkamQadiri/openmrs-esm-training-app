import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { type CourseEnrollment, type CourseModule } from '../../types';
import CourseOutline from './course-outline.component';

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
  { uuid: 'm1', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: true },
  { uuid: 'm2', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l2' }, required: true },
] as Array<CourseModule>;
const enrollment = { uuid: 'enrollment-uuid', progressPercentage: 33 } as CourseEnrollment;

describe('CourseOutline', () => {
  it('marks the current module and links only the modules the student can open', () => {
    // The lesson is done and the student is on the required quiz, so the wrap-up is not open yet.
    render(
      <CourseOutline
        courseUuid="course-uuid"
        modules={modules}
        currentModuleUuid="m1"
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0'])}
        startedModuleUuids={new Set(['m0', 'm1'])}
        firstTryResults={new Map([['e1', false]])}
      />,
    );

    expect(screen.getByRole('link', { name: 'Quiz' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Wrong on the first try')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Basics' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('link', { name: 'Wrap-up' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Completed')).toBeInTheDocument();
    expect(screen.getByLabelText('Locked')).toBeInTheDocument();
  });

  it('folds the outline away until the student opens it when it is collapsible', async () => {
    const user = userEvent.setup();
    render(
      <CourseOutline
        collapsible
        courseUuid="course-uuid"
        modules={modules}
        currentModuleUuid="m1"
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0'])}
        startedModuleUuids={new Set(['m0', 'm1'])}
        firstTryResults={new Map()}
      />,
    );
    const toggle = screen.getByRole('button', { name: 'Course content' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Quiz' })).toBeVisible();
  });
});
