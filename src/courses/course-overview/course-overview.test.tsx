import React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { navigate, showModal, userHasAccess } from '@openmrs/esm-framework';
import { useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { enrollInCourse, resetEnrollment, retakeCourse, useEnrollment } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule, type CourseStructure } from '../../types';
import CourseOverview from './course-overview.component';

vi.mock('../../resources/enrollment.resource', () => ({
  enrollInCourse: vi.fn(),
  resetEnrollment: vi.fn(),
  retakeCourse: vi.fn(),
  useEnrollment: vi.fn(),
}));
vi.mock('../../resources/course.resource', () => ({
  useCourseFeedback: vi.fn(),
  useCourseRevisions: () => ({ revisions: [] }),
  useCourseStructure: vi.fn(),
}));

const modules = [
  { uuid: 'm0', display: 'Basics', moduleType: 'LESSON', lesson: { uuid: 'l0' }, required: true },
  { uuid: 'm1', display: 'Extra', moduleType: 'EXERCISE', exercise: { uuid: 'e1' }, required: false },
  {
    uuid: 'm2',
    display: 'Quiz',
    moduleType: 'EXERCISE',
    exercise: { uuid: 'e2', exerciseType: 'MULTIPLE_CHOICE' },
    required: true,
  },
  { uuid: 'm3', display: 'Wrap-up', moduleType: 'LESSON', lesson: { uuid: 'l3' }, required: true },
] as Array<CourseModule>;
const courseStructure = { name: 'Course', modules } as CourseStructure;
const enrollment = { uuid: 'enrollment-uuid', progressPercentage: 66 } as CourseEnrollment;

function showCourseOverview(
  completedModuleUuids: Array<string>,
  shownEnrollment = enrollment,
  startedModuleUuids = completedModuleUuids,
  feedback: object | null = null,
  shownCourse = courseStructure,
) {
  vi.mocked(useCourseFeedback).mockReturnValue({ feedback, isLoading: false, mutate: vi.fn() } as never);
  vi.mocked(useCourseStructure).mockReturnValue({ courseStructure: shownCourse, isLoading: false } as ReturnType<
    typeof useCourseStructure
  >);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: shownEnrollment,
    completedModuleUuids: new Set(completedModuleUuids),
    startedModuleUuids: new Set(startedModuleUuids),
    isLoading: false,
  } as ReturnType<typeof useEnrollment>);

  const page = () => (
    <MemoryRouter initialEntries={['/courses/course-uuid']}>
      <Routes>
        <Route path="/courses/:courseUuid" element={<CourseOverview />} />
      </Routes>
    </MemoryRouter>
  );
  const { rerender } = render(page());
  return () => rerender(page());
}

/** Confirms the dialog the last click opened, which closes it first as the dialog does. */
async function confirmDialog() {
  const [, { onConfirm }, onClose] = vi.mocked(showModal).mock.lastCall as [
    string,
    { onConfirm: () => Promise<void> },
    () => void,
  ];
  onClose();
  await act(() => onConfirm());
}

describe('CourseOverview', () => {
  it('shows each module as completed or locked by its own progress, not by the first incomplete module', () => {
    // The student finished the lesson and the required quiz, and skipped the optional exercise between them.
    showCourseOverview(['m0', 'm2']);

    expect(screen.getAllByLabelText('Completed')).toHaveLength(2);
    expect(screen.queryByLabelText('Locked')).not.toBeInTheDocument();
  });

  it('links each open module and tells why the others are locked', () => {
    showCourseOverview([]);

    expect(screen.getByRole('link', { name: 'Basics' })).toHaveAttribute(
      'href',
      expect.stringContaining('/training/courses/course-uuid/lesson/l0'),
    );
    expect(screen.queryByRole('link', { name: 'Quiz' })).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Locked')).toHaveLength(3);
    expect(screen.getByText('Modules open once you finish the required modules before them.')).toBeInTheDocument();
  });

  it('shows a completed module that a new required module locked again as locked only', () => {
    // The student finished the wrap-up before the modules before it were made required.
    showCourseOverview(['m3']);

    expect(screen.queryByLabelText('Completed')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Locked')).toHaveLength(3);
  });

  it('opens the modules after a started lesson, as opening one completes the lesson', () => {
    showCourseOverview([], enrollment, ['m0']);

    expect(screen.getByRole('link', { name: 'Extra' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quiz' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Wrap-up' })).not.toBeInTheDocument();
  });

  it('marks optional modules', () => {
    showCourseOverview([]);

    expect(screen.getAllByText('Optional')).toHaveLength(1);
  });

  it('offers to review a completed course, and to give feedback on it until the student has', () => {
    const completed = { ...enrollment, dateCompleted: '2026-12-18T10:00:00.000+0000' };
    showCourseOverview(['m0', 'm1', 'm2', 'm3'], completed);

    expect(screen.getByRole('button', { name: 'Review course' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Give feedback' })).toBeInTheDocument();
    expect(useCourseFeedback).toHaveBeenLastCalledWith('enrollment-uuid');
  });

  it('does not offer feedback on a course the student gave feedback on', () => {
    const completed = { ...enrollment, dateCompleted: '2026-12-18T10:00:00.000+0000' };
    showCourseOverview(['m0', 'm1', 'm2', 'm3'], completed, undefined, { overallRating: 4 });

    expect(screen.queryByRole('button', { name: 'Give feedback' })).not.toBeInTheDocument();
  });

  it('does not offer feedback on a course the student has not completed, nor look for it', () => {
    showCourseOverview(['m0']);

    expect(screen.queryByRole('button', { name: 'Give feedback' })).not.toBeInTheDocument();
    expect(useCourseFeedback).toHaveBeenLastCalledWith(undefined);
  });

  it('marks the module that Continue course opens and the modules started but not finished', () => {
    showCourseOverview(['m0'], { ...enrollment, lastAccessedModule: { uuid: 'm2' } } as CourseEnrollment, [
      'm0',
      'm1',
      'm2',
    ]);

    const quiz = screen.getAllByRole('listitem').find((item) => within(item).queryByRole('link', { name: 'Quiz' }));
    expect(within(quiz).getByText('Up next')).toBeInTheDocument();
    expect(within(quiz).getByText('Multiple choice')).toBeInTheDocument();
    expect(screen.getAllByText('Up next')).toHaveLength(1);
    expect(screen.getAllByLabelText('In progress')).toHaveLength(2);
  });

  it('lets a manager try out an unpublished course', () => {
    vi.mocked(userHasAccess).mockImplementation((privilege) => privilege === 'Manage Training Courses');
    showCourseOverview([], null, [], null, { ...courseStructure, published: false });
    expect(screen.getByRole('button', { name: 'Try out the course' })).toBeInTheDocument();
  });

  it('starts a test enrollment over', async () => {
    const user = userEvent.setup();
    vi.mocked(userHasAccess).mockImplementation((privilege) => privilege === 'Manage Training Courses');
    vi.mocked(resetEnrollment).mockResolvedValue(undefined as never);
    showCourseOverview([], { ...enrollment, test: true }, ['m0'], null, { ...courseStructure, published: false });

    expect(screen.getByText('Test enrollment')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start over' }));
    expect(resetEnrollment).not.toHaveBeenCalled();
    await confirmDialog();
    expect(resetEnrollment).toHaveBeenCalledWith('enrollment-uuid');
  });

  it('lets a manager enroll for real in a course they tried out and that was published since', () => {
    vi.mocked(userHasAccess).mockImplementation((privilege) => privilege === 'Manage Training Courses');
    showCourseOverview([], { ...enrollment, test: true }, ['m0'], null, { ...courseStructure, published: true });

    expect(screen.getByRole('button', { name: 'Enroll in course' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue course|Start course/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument();
  });

  it('offers no start over before a test enrollment has progress', () => {
    vi.mocked(userHasAccess).mockImplementation((privilege) => privilege === 'Manage Training Courses');
    showCourseOverview([], { ...enrollment, test: true, progressPercentage: 0 }, [], null, {
      ...courseStructure,
      published: false,
    });

    expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument();
  });

  it('offers no certificate to a student below the pass mark, and says that they did not pass', () => {
    showCourseOverview(['m0', 'm2', 'm3'], {
      ...enrollment,
      dateCompleted: '2026-12-01',
      score: 50,
      passMark: 80,
      passed: false,
    });
    expect(screen.queryByRole('button', { name: 'View certificate' })).not.toBeInTheDocument();
    // Once, in the tags. The progress shows an error rather than a completed course's check.
    expect(screen.getAllByText('Not passed')).toHaveLength(1);
    expect(screen.getByRole('progressbar', { name: 'Completed' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Your score is {{score}}, and the pass mark was {{passMark}}.')).toBeInTheDocument();
  });

  it('tells a student what passing takes before they complete the course', () => {
    showCourseOverview([], enrollment, [], null, { ...courseStructure, passMark: 80 });

    expect(
      screen.getByText(
        'You need a score of {{passMark}} to pass. Your first answer to each required exercise counts toward your score.',
      ),
    ).toBeInTheDocument();
  });

  it('tells a student that a course they cannot see is not found, as for an unpublished one', () => {
    vi.mocked(useCourseFeedback).mockReturnValue({ feedback: null, isLoading: false } as ReturnType<
      typeof useCourseFeedback
    >);
    vi.mocked(useCourseStructure).mockReturnValue({
      error: { response: { status: 404 } },
      isLoading: false,
    } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: null,
      completedModuleUuids: new Set(),
      startedModuleUuids: new Set(),
      isLoading: false,
    } as ReturnType<typeof useEnrollment>);
    render(
      <MemoryRouter initialEntries={['/courses/course-uuid']}>
        <Routes>
          <Route path="/courses/:courseUuid" element={<CourseOverview />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Course not found')).toBeInTheDocument();
    expect(screen.getByText('It does not exist, or it is not published.')).toBeInTheDocument();
  });

  it('moves the focus to the button that starts the course once the student enrolls', async () => {
    const user = userEvent.setup();
    vi.mocked(enrollInCourse).mockResolvedValue({ data: { course: { uuid: 'course-uuid' } } } as never);
    const showAgain = showCourseOverview([], null, [], null, { ...courseStructure, published: true });
    // The enrollment loads again, as SWR would on mutate.
    const mutate = vi.fn(() => {
      vi.mocked(useEnrollment).mockReturnValue({
        enrollment: { ...enrollment, progressPercentage: 0 },
        completedModuleUuids: new Set(),
        startedModuleUuids: new Set(),
        isLoading: false,
      } as ReturnType<typeof useEnrollment>);
      showAgain();
    });
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: null,
      completedModuleUuids: new Set(),
      startedModuleUuids: new Set(),
      isLoading: false,
      mutate,
    } as never);
    showAgain();

    await user.click(screen.getByRole('button', { name: 'Enroll in course' }));

    expect(await screen.findByRole('button', { name: 'Start course' })).toHaveFocus();
  });

  it('lets a student whose certificate runs out take the course again, in its latest revision', async () => {
    const user = userEvent.setup();
    vi.mocked(retakeCourse).mockResolvedValue({ data: { course: { uuid: 'second-revision' } } } as never);
    showCourseOverview(['m0', 'm2', 'm3'], {
      ...enrollment,
      dateCompleted: '2025-12-18T10:00:00.000+0000',
      dateExpires: '2026-12-18',
      canRetake: true,
    });

    await user.click(screen.getByRole('button', { name: 'Take the course again' }));
    await confirmDialog();

    expect(retakeCourse).toHaveBeenCalledWith('enrollment-uuid');
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/training/courses/second-revision') });
  });

  it('lists the objectives, one from each line, and offers no enrollment in a revision that was replaced', () => {
    vi.mocked(userHasAccess).mockReturnValue(true);
    showCourseOverview([], null, [], null, {
      ...courseStructure,
      published: true,
      superseded: true,
      objectives: { en: 'Register a patient\n\nStart a visit' },
    });

    expect(screen.getByText('Register a patient')).toBeInTheDocument();
    expect(screen.getByText('Start a visit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Enroll|Try out|Assign/ })).not.toBeInTheDocument();
  });
});
