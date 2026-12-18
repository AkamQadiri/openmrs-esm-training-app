import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate, showSnackbar } from '@openmrs/esm-framework';
import { completeModule } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule, type CourseStructure } from '../../types';
import CourseNavigation from './course-navigation.component';

vi.mock('../../resources/enrollment.resource', () => ({ completeModule: vi.fn() }));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0', name: 'Basics' }, required: true },
  { uuid: 'm1', display: 'Extra', moduleType: 'EXERCISE', exercise: { uuid: 'e1', name: 'Extra' }, required: false },
  { uuid: 'm2', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e2', name: 'Quiz' }, required: true },
  { uuid: 'm3', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l3', name: 'Wrap-up' }, required: true },
] as Array<CourseModule>;
const courseStructure = { name: 'Course', modules } as CourseStructure;
const enrollment = { uuid: 'enrollment-uuid', progressPercentage: 66 } as CourseEnrollment;

function showNavigation(currentModule: CourseModule, completedModuleUuids: Array<string>) {
  render(
    <CourseNavigation
      courseUuid="course-uuid"
      currentModule={currentModule}
      courseStructure={courseStructure}
      enrollment={enrollment}
      completedModuleUuids={new Set(completedModuleUuids)}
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

    expect(screen.getByRole('button', { name: /next module/i })).toBeDisabled();
  });

  it('finishes the course when only optional modules are incomplete', async () => {
    const user = userEvent.setup();
    showNavigation(modules[3], skippedOptional);

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).toHaveBeenCalledWith('enrollment-uuid', 'm3');
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/feedback') });
  });

  it('names the required modules left instead of finishing the course', async () => {
    const user = userEvent.setup();
    showNavigation(modules[3], ['m0']);

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).not.toHaveBeenCalled();
    expect(showSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Complete the remaining modules to finish the course' }),
    );
  });

  it('counts every module when the course has no required module, as the server does', async () => {
    const user = userEvent.setup();
    const optionalModules = modules.map((module) => ({ ...module, required: false }));
    render(
      <CourseNavigation
        courseUuid="course-uuid"
        currentModule={optionalModules[3]}
        courseStructure={{ ...courseStructure, modules: optionalModules }}
        enrollment={enrollment}
        completedModuleUuids={new Set(['m0'])}
        mutateEnrollment={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Complete course' }));

    expect(completeModule).not.toHaveBeenCalled();
  });
});
