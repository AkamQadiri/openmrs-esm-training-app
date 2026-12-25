import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { userHasAccess } from '@openmrs/esm-framework';
import { useCourseStructure } from '../resources/course.resource';
import {
  resetEnrollment,
  resetModule,
  unassignCourse,
  useStudentModuleRecords,
} from '../resources/enrollment.resource';
import { type CourseDetail, type CourseModule, type CourseStructure } from '../types';
import StudentCourseModal from './student-course.modal';

vi.mock('../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../resources/enrollment.resource', () => ({
  resetEnrollment: vi.fn(),
  resetModule: vi.fn(),
  unassignCourse: vi.fn(),
  useStudentModuleRecords: vi.fn(),
}));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
  { uuid: 'm1', display: 'Quiz', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: true },
] as Array<CourseModule>;
const detail = { enrollmentUuid: 'n1', courseUuid: 'c1', courseName: 'Forms', assigned: false } as CourseDetail;

function showStudentCourse(
  privileges: Array<string>,
  changes: Partial<CourseDetail> = {},
  courseModules = modules,
  lastAttempts = [],
) {
  vi.mocked(userHasAccess).mockImplementation((privilege) => privileges.includes(privilege as string));
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Forms', modules: courseModules } as CourseStructure,
    isLoading: false,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useStudentModuleRecords).mockReturnValue({
    progressByModule: new Map([['m1', { uuid: 'p1', courseModule: { uuid: 'm1' }, completed: true }]]),
    attemptsByExercise: () => [
      { uuid: 'a1', correct: false, problems: [] },
      { uuid: 'a2', correct: true, problems: [] },
      ...lastAttempts,
    ],
    isLoading: false,
    mutate: vi.fn().mockResolvedValue([]),
  } as unknown as ReturnType<typeof useStudentModuleRecords>);
  const onChange = vi.fn();
  render(
    <StudentCourseModal detail={{ ...detail, ...changes }} studentName="Nadia" onChange={onChange} close={vi.fn()} />,
  );
  return onChange;
}

describe('StudentCourseModal', () => {
  it("shows each module's progress and the student's graded attempts in order", () => {
    showStudentCourse(['View Training Analytics']);

    expect(screen.getByText('Not started')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('{{number}}: wrong')).toBeInTheDocument();
    expect(screen.getByText('{{number}}: correct')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset: {{module}}' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset course' })).not.toBeInTheDocument();
  });

  it('says what the last check of a practical task found', () => {
    showStudentCourse(['View Training Analytics'], {}, modules, [
      { uuid: 'a3', correct: false, problems: ['No concept named "Fever" was found.'] },
    ]);

    expect(
      within(screen.getByRole('list', { name: 'What the last check found' })).getByRole('listitem'),
    ).toHaveTextContent('No concept named "Fever" was found.');
  });

  it('resets a module the student started once the manager confirms it', async () => {
    const user = userEvent.setup();
    vi.mocked(resetModule).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    await user.click(screen.getByRole('button', { name: 'Reset: {{module}}' }));
    expect(screen.getByRole('heading', { name: "Reset {{student}}'s progress in {{module}}?" })).toBeInTheDocument();
    expect(resetModule).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reset module' }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(resetModule).toHaveBeenCalledWith('n1', 'p1');
  });

  it('resets the course once the manager confirms it', async () => {
    const user = userEvent.setup();
    vi.mocked(resetEnrollment).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    await user.click(screen.getByRole('button', { name: 'Reset course' }));
    expect(screen.getByRole('heading', { name: "Reset {{student}}'s progress in {{course}}?" })).toBeInTheDocument();
    expect(resetEnrollment).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reset course' }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(resetEnrollment).toHaveBeenCalledWith('n1');
  });

  it('warns that a reset opens a completed course again, once', async () => {
    const user = userEvent.setup();
    vi.mocked(resetModule).mockResolvedValue(undefined as never);
    const warning = /The student completed this course\. Resetting opens it again/;
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses'], {
      dateCompleted: Date.parse('2026-12-01T10:00:00.000+0000'),
    });

    await user.click(screen.getByRole('button', { name: 'Reset course' }));
    expect(screen.getByText(warning)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Reset: {{module}}' }));
    expect(screen.getByText(warning)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset module' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: 'Reset course' }));
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
  });

  it('does not warn when the module reset does not count toward the completed course', async () => {
    const user = userEvent.setup();
    showStudentCourse(
      ['View Training Analytics', 'Manage Training Courses'],
      { dateCompleted: Date.parse('2026-12-01T10:00:00.000+0000') },
      [modules[0], { ...modules[1], required: false }],
    );

    await user.click(screen.getByRole('button', { name: 'Reset: {{module}}' }));

    expect(screen.queryByText(/Resetting opens it again/)).not.toBeInTheDocument();
  });

  it('goes back to the modules without resetting when the manager cancels', async () => {
    const user = userEvent.setup();
    showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    await user.click(screen.getByRole('button', { name: 'Reset course' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(resetEnrollment).not.toHaveBeenCalled();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset course' })).toHaveFocus();
  });

  it('gives the focus back to the Reset button of the module whose reset the manager cancels', async () => {
    const user = userEvent.setup();
    showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    const resetButtons = screen.getAllByRole('button', { name: 'Reset: {{module}}' });
    await user.click(resetButtons[resetButtons.length - 1]);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    const resetButtonsAgain = screen.getAllByRole('button', { name: 'Reset: {{module}}' });
    expect(resetButtonsAgain[resetButtonsAgain.length - 1]).toHaveFocus();
  });

  it('hides the button to remove the assignment once it is removed', async () => {
    const user = userEvent.setup();
    vi.mocked(unassignCourse).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses'], { assigned: true });

    await user.click(screen.getByRole('button', { name: 'Remove assignment' }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(unassignCourse).toHaveBeenCalledWith('n1');
    expect(screen.queryByRole('button', { name: 'Remove assignment' })).not.toBeInTheDocument();
  });
});
