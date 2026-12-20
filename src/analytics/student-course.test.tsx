import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal, userHasAccess } from '@openmrs/esm-framework';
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

function showStudentCourse(privileges: Array<string>, assigned = false) {
  vi.mocked(userHasAccess).mockImplementation((privilege) => privileges.includes(privilege as string));
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Forms', modules } as CourseStructure,
    isLoading: false,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useStudentModuleRecords).mockReturnValue({
    progressByModule: new Map([['m1', { uuid: 'p1', courseModule: { uuid: 'm1' }, completed: true }]]),
    attemptsByExercise: () => [
      { uuid: 'a1', correct: false },
      { uuid: 'a2', correct: true },
    ],
    isLoading: false,
    mutate: vi.fn().mockResolvedValue([]),
  } as unknown as ReturnType<typeof useStudentModuleRecords>);
  const onChange = vi.fn();
  render(
    <StudentCourseModal detail={{ ...detail, assigned }} studentName="Nadia" onChange={onChange} close={vi.fn()} />,
  );
  return onChange;
}

/** Confirms the dialog the last click opened, which closes it first as the dialog does. */
function confirmDialog() {
  const [, { onConfirm }, onClose] = vi.mocked(showModal).mock.lastCall as [
    string,
    { onConfirm: () => void },
    () => void,
  ];
  onClose();
  onConfirm();
}

describe('StudentCourseModal', () => {
  it("shows each module's progress and the student's graded attempts in order", () => {
    showStudentCourse(['View Training Analytics']);

    expect(screen.getByText('Not started')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('{{number}}: wrong')).toBeInTheDocument();
    expect(screen.getByText('{{number}}: correct')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reset course' })).not.toBeInTheDocument();
  });

  it('resets a module the student started once the manager confirms it', async () => {
    const user = userEvent.setup();
    vi.mocked(resetModule).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(vi.mocked(showModal).mock.lastCall[1]).toMatchObject({
      title: "Reset {{student}}'s progress in {{module}}?",
      confirmLabel: 'Reset module',
    });
    expect(resetModule).not.toHaveBeenCalled();
    confirmDialog();

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(resetModule).toHaveBeenCalledWith('n1', 'p1');
  });

  it('resets the course once the manager confirms it', async () => {
    const user = userEvent.setup();
    vi.mocked(resetEnrollment).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses']);

    await user.click(screen.getByRole('button', { name: 'Reset course' }));
    expect(vi.mocked(showModal).mock.lastCall[1]).toMatchObject({
      title: "Reset {{student}}'s progress in {{course}}?",
      confirmLabel: 'Reset course',
    });
    expect(resetEnrollment).not.toHaveBeenCalled();
    confirmDialog();

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(resetEnrollment).toHaveBeenCalledWith('n1');
  });

  it('hides the button to remove the assignment once it is removed', async () => {
    const user = userEvent.setup();
    vi.mocked(unassignCourse).mockResolvedValue(undefined as never);
    const onChange = showStudentCourse(['View Training Analytics', 'Manage Training Courses'], true);

    await user.click(screen.getByRole('button', { name: 'Remove assignment' }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(unassignCourse).toHaveBeenCalledWith('n1');
    expect(screen.queryByRole('button', { name: 'Remove assignment' })).not.toBeInTheDocument();
  });
});
