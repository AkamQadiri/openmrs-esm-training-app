import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate, showModal, userHasAccess } from '@openmrs/esm-framework';
import {
  createCourseRevision,
  duplicateCourse,
  purgeCourse,
  restoreCourse,
  retireCourse,
  useCourseRevisions,
} from '../../resources/course.resource';
import CourseManageActions from './course-manage-actions.component';

vi.mock('../../resources/course.resource', () => ({
  createCourseRevision: vi.fn(),
  useCourseRevisions: vi.fn(() => ({ revisions: [], mutate: vi.fn() })),
  duplicateCourse: vi.fn(),
  purgeCourse: vi.fn(),
  restoreCourse: vi.fn(),
  retireCourse: vi.fn(),
}));

function grant(...privileges: string[]) {
  vi.mocked(userHasAccess).mockImplementation((privilege) => privileges.includes(privilege as string));
}

/** Opens the menu of what a manager does less often and chooses an action in it. */
async function chooseMoreAction(user: ReturnType<typeof userEvent.setup>, action: RegExp | string) {
  await user.click(screen.getByRole('button', { name: 'More actions' }));
  await user.click(await screen.findByRole('menuitem', { name: action }));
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

describe('CourseManageActions', () => {
  it('retires a course once the manager confirms it', async () => {
    const user = userEvent.setup();
    grant('Manage Training Courses');
    vi.mocked(retireCourse).mockResolvedValue({ data: '' } as never);
    const onChange = vi.fn();
    render(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: false, published: true }}
        onChange={onChange}
      />,
    );

    await chooseMoreAction(user, 'Retire course');
    expect(retireCourse).not.toHaveBeenCalled();
    confirmDialog();

    await waitFor(() => expect(onChange).toHaveBeenCalledWith());
    expect(retireCourse).toHaveBeenCalledWith('c1');
  });

  it('restores a retired course, and offers to delete it only to those who may purge courses', async () => {
    const user = userEvent.setup();
    grant('Manage Training Courses');
    // The overview passes SWR's mutate, which would cache an argument in place of the course.
    vi.mocked(restoreCourse).mockResolvedValue({ data: { uuid: 'c1' } } as never);
    const onChange = vi.fn();
    const { rerender } = render(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: true, published: true }}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'More actions' }));
    expect(await screen.findByRole('menuitem', { name: 'Duplicate course' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Delete permanently/ })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Restore course' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith());
    expect(restoreCourse).toHaveBeenCalledWith('c1');

    grant('Manage Training Courses', 'Purge Training Courses');
    vi.mocked(purgeCourse).mockResolvedValue(undefined as never);
    rerender(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: true, published: true }}
        onChange={onChange}
      />,
    );
    await chooseMoreAction(user, /Delete permanently/);
    confirmDialog();

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(purgeCourse).toHaveBeenCalledWith('c1');
  });

  it('makes one copy of a course when Duplicate is chosen again while the first copy is being made', async () => {
    const user = userEvent.setup();
    grant('Manage Training Courses');
    vi.mocked(duplicateCourse).mockReturnValue(new Promise(() => {}));
    render(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: false, published: true }}
        onChange={vi.fn()}
      />,
    );

    await chooseMoreAction(user, 'Duplicate course');
    await chooseMoreAction(user, 'Duplicate course');

    expect(duplicateCourse).toHaveBeenCalledTimes(1);
  });

  it('opens the copy of a course once it is made', async () => {
    const user = userEvent.setup();
    grant('Manage Training Courses');
    vi.mocked(duplicateCourse).mockResolvedValue({ data: { uuid: 'copy' } } as Awaited<
      ReturnType<typeof duplicateCourse>
    >);
    render(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: false, published: true }}
        onChange={vi.fn()}
      />,
    );

    await chooseMoreAction(user, 'Duplicate course');

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: expect.stringMatching(/\/training\/courses\/copy$/) }),
    );
    expect(duplicateCourse).toHaveBeenCalledWith('c1');
  });

  it('shows nothing to those who do not manage courses', () => {
    grant('Take Training Courses');
    const { container } = render(
      <CourseManageActions
        courseUuid="c1"
        course={{ name: 'Forms', retired: false, published: true }}
        onChange={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('creates a revision of the open course, unless there is a later one that is not retired', async () => {
    const user = userEvent.setup();
    grant('Manage Training Courses');
    vi.mocked(createCourseRevision).mockResolvedValue({ data: { uuid: 'c2' } } as never);
    vi.mocked(useCourseRevisions).mockReturnValue({
      revisions: [
        { uuid: 'c1', revision: 1 },
        { uuid: 'c0', revision: 2, retired: true },
      ],
    } as never);
    const course = { name: 'Forms', retired: false, published: true };
    const { rerender } = render(<CourseManageActions courseUuid="c1" course={course} onChange={vi.fn()} />);

    await chooseMoreAction(user, 'Create revision');
    confirmDialog();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/spa/training/courses/c2/edit' }));

    vi.mocked(useCourseRevisions).mockReturnValue({
      revisions: [
        { uuid: 'c1', revision: 1 },
        { uuid: 'c2', revision: 3 },
      ],
    } as never);
    rerender(<CourseManageActions courseUuid="c1" course={course} onChange={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Create revision' })).not.toBeInTheDocument();
  });
});
