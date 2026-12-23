import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate } from '@openmrs/esm-framework';
import { completeModule } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule } from '../../types';
import CourseNavigation from './course-navigation.component';

vi.mock('../../resources/enrollment.resource', () => ({ completeModule: vi.fn() }));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
  { uuid: 'm1', display: 'Extra', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: false },
  { uuid: 'm2', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e2' }, required: true },
  { uuid: 'm3', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l3' }, required: true },
] as Array<CourseModule>;
const enrollment = { uuid: 'enrollment-uuid', progressPercentage: 66 } as CourseEnrollment;

function showNavigation(currentModule: CourseModule, completedModuleUuids: Array<string>) {
  render(
    <CourseNavigation
      courseUuid="course-uuid"
      currentModule={currentModule}
      modules={modules}
      enrollment={enrollment}
      completedModuleUuids={new Set(completedModuleUuids)}
      isLocked={false}
      mutateEnrollment={vi.fn(async () => {})}
    />,
  );
}

// The student finished the lesson and the required quiz, and skipped the optional exercise between them.
const skippedOptional = ['m0', 'm2'];

describe('CourseNavigation', () => {
  it('lets the student move on from a required exercise they finished', () => {
    showNavigation(modules[2], skippedOptional);

    expect(screen.getByRole('button', { name: /next module/i })).toBeEnabled();
  });

  it('keeps the student on a required exercise they have not finished', () => {
    showNavigation(modules[2], ['m0']);

    const next = screen.getByRole('button', { name: /next module/i });
    expect(next).toBeDisabled();
    expect(next).toHaveAccessibleDescription('Finish this exercise to go on.');
  });

  it('finishes the course when only optional modules are incomplete', async () => {
    const user = userEvent.setup();
    showNavigation(modules[3], skippedOptional);

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).toHaveBeenCalledWith('enrollment-uuid', 'm3');
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/complete') });
  });

  it('names the required modules left instead of finishing the course', async () => {
    const user = userEvent.setup();
    showNavigation(modules[3], ['m0']);

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).not.toHaveBeenCalled();
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('Complete the remaining modules to finish the course');

    await user.click(within(notice).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('counts every module when the course has no required module, as the server does', async () => {
    const user = userEvent.setup();
    const optionalModules = modules.map((module) => ({ ...module, required: false }));
    render(
      <CourseNavigation
        courseUuid="course-uuid"
        currentModule={optionalModules[3]}
        modules={optionalModules}
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0'])}
        isLocked={false}
        mutateEnrollment={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).not.toHaveBeenCalled();
  });

  it('keeps the student on an optional last exercise they have not answered when every module counts', () => {
    const optionalModules = [modules[0], modules[1]].map((module) => ({ ...module, required: false }));
    render(
      <CourseNavigation
        courseUuid="course-uuid"
        currentModule={optionalModules[1]}
        modules={optionalModules}
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0'])}
        isLocked={false}
        mutateEnrollment={vi.fn(async () => {})}
      />,
    );

    const complete = screen.getByRole('button', { name: 'Complete course' });
    expect(complete).toBeDisabled();
    expect(complete).toHaveAccessibleDescription('Finish this exercise to go on.');
  });

  it('lets the student move on from an optional exercise they have not answered', () => {
    showNavigation(modules[1], ['m0']);

    expect(screen.getByRole('button', { name: /next module/i })).toBeEnabled();
  });

  it('finishes the course from an optional last exercise left unanswered without completing the exercise', async () => {
    const user = userEvent.setup();
    // The required lesson and quiz are done, which completed the course, and the optional exercise after them is not.
    const lastFirst = [modules[0], modules[2], modules[1]];
    render(
      <CourseNavigation
        courseUuid="course-uuid"
        currentModule={lastFirst[2]}
        modules={lastFirst}
        enrollment={{ ...enrollment, dateCompleted: '2026-12-20T10:00:00.000+0000' }}
        completedModuleUuids={new Set(['m0', 'm2'])}
        isLocked={false}
        mutateEnrollment={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/complete') });
  });

  it('completes an answered last exercise before finishing the course', async () => {
    const user = userEvent.setup();
    const quizLast = [modules[0], modules[2]];
    render(
      <CourseNavigation
        courseUuid="course-uuid"
        currentModule={quizLast[1]}
        modules={quizLast}
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0', 'm2'])}
        isLocked={false}
        mutateEnrollment={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).toHaveBeenCalledWith('enrollment-uuid', 'm2');
  });
});
