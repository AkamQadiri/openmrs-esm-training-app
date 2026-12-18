import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type CourseEnrollment, type CourseModule } from '../../types';
import CourseOutline from './course-outline.component';

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0', name: 'Basics' }, required: true },
  { uuid: 'm1', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1', name: 'Quiz' }, required: true },
  { uuid: 'm2', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l2', name: 'Wrap-up' }, required: true },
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
      />,
    );

    expect(screen.getByRole('link', { name: 'Quiz' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Basics' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('link', { name: 'Wrap-up' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Completed')).toBeInTheDocument();
    expect(screen.getByLabelText('Locked')).toBeInTheDocument();
  });
});
