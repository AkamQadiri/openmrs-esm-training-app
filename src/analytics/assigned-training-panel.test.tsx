import React from 'react';
import { showModal, userHasAccess } from '@openmrs/esm-framework';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  fetchAllAssignedEnrollments,
  useAssignedEnrollmentCounts,
  useAssignedEnrollments,
} from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { useAllLocations, useRoles } from '../resources/user.resource';
import { type AssignedEnrollment } from '../types';
import { downloadCSV } from '../utils/csv';
import AssignedTrainingPanel from './assigned-training-panel.component';

vi.mock('../resources/analytics.resource', () => ({
  fetchAllAssignedEnrollments: vi.fn(),
  useAssignedEnrollmentCounts: vi.fn(),
  useAssignedEnrollments: vi.fn(),
  useRevalidateAnalytics: vi.fn(),
}));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));
vi.mock('../resources/user.resource', () => ({ useAllLocations: vi.fn(), useRoles: vi.fn() }));
vi.mock('../utils/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/csv')>()),
  downloadCSV: vi.fn(),
}));

const student = { uuid: 'u1', display: 'nadia', person: { display: 'Nadia Rahman' } };
const enrollments: Array<AssignedEnrollment> = [
  {
    uuid: 'e1',
    user: student,
    course: { uuid: 'c1', display: 'Registering patients', revision: 2 },
    dateAssigned: '2026-11-01T10:00:00.000+0000',
    assignedBy: { uuid: 'm1', display: 'grace' },
    progressPercentage: 0,
    dateEnrolled: '2026-11-01T10:00:00.000+0000',
    dateDue: '2026-12-01',
    overdue: true,
    assigned: true,
  },
  {
    uuid: 'e2',
    user: student,
    course: { uuid: 'c2', display: 'Concepts', revision: 1 },
    dateAssigned: '2026-11-01T10:00:00.000+0000',
    assignedBy: { uuid: 'm1', display: 'grace' },
    progressPercentage: 40,
    dateEnrolled: '2026-11-01T10:00:00.000+0000',
    lastAccessedModule: { uuid: 'm1' },
    assigned: true,
  },
];

function renderPanel(
  counts = { OVERDUE: 1, NOT_STARTED: 2, IN_PROGRESS: 3, NOT_PASSED: 0, COMPLETED: 4, completedLate: 0 },
) {
  vi.mocked(useAllCourses).mockReturnValue({ courses: [] } as never);
  vi.mocked(useRoles).mockReturnValue({ roles: [{ uuid: 'r1', display: 'Nurse' }] } as never);
  vi.mocked(useAllLocations).mockReturnValue({ locations: [{ uuid: 'l1', display: 'Pharmacy' }] } as never);
  vi.mocked(useAssignedEnrollmentCounts).mockReturnValue({ counts } as never);
  vi.mocked(useAssignedEnrollments).mockReturnValue({
    enrollments,
    totalCount: 2,
    currentPage: 1,
    goTo: vi.fn(),
    isLoading: false,
  } as never);
  render(<AssignedTrainingPanel onSelectStudent={vi.fn()} />);
}

describe('AssignedTrainingPanel', () => {
  it('sums up how many assigned courses the filters keep are in each status', () => {
    renderPanel();

    // 10 assigned, of which 4 completed; nobody failed, so there is no tile for it.
    expect(screen.getByText('10', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('4', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.queryByText('Not passed', { selector: 'dt' })).not.toBeInTheDocument();
  });

  it('counts a course finished without the pass mark as not passed rather than completed, as the status filter does', () => {
    renderPanel({ OVERDUE: 0, NOT_STARTED: 5, IN_PROGRESS: 0, NOT_PASSED: 1, COMPLETED: 4, completedLate: 0 });

    // Each tile is a term and its value, in order: Assigned, Completed, Not passed, In progress, Not started, Overdue.
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Assigned',
      'Completed',
      'Not passed',
      'In progress',
      'Not started',
      'Overdue',
    ]);
    expect(values.slice(0, 4)).toEqual(['10', '4', '{{rate}} completion rate', '1']);
  });

  it('counts only the completions while days of completion filter the report, which leave out the other statuses', () => {
    renderPanel();

    fireEvent.change(screen.getByLabelText('Completed from'), { target: { value: '2026-12-01' } });

    expect(useAssignedEnrollmentCounts).toHaveBeenLastCalledWith(
      expect.objectContaining({ completedFrom: '2026-12-01' }),
    );
    expect(screen.getByText('Completed', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.queryByText('Assigned', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText(/completion rate/)).not.toBeInTheDocument();
  });

  it('shows where each student is in each assigned course, and filters by role, location and status', async () => {
    const user = userEvent.setup();
    renderPanel();

    expect(within(screen.getByRole('row', { name: /Registering patients/ })).getByText('Overdue')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Concepts/ })).getByText('In progress')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'NOT_STARTED');
    await user.click(screen.getByRole('combobox', { name: 'Role' }));
    await user.click(screen.getByRole('option', { name: 'Nurse' }));
    await user.click(screen.getByRole('combobox', { name: 'Location' }));
    await user.click(screen.getByRole('option', { name: 'Pharmacy' }));

    expect(useAssignedEnrollments).toHaveBeenLastCalledWith(
      { courseUuid: undefined, roleUuid: 'r1', locationUuid: 'l1', status: 'NOT_STARTED', query: '' },
      10,
    );
  });

  it('says how many assigned courses the filters keep, from a status region that stays while they load', async () => {
    const user = userEvent.setup();
    renderPanel();
    const status = screen.getByRole('status');
    expect(status).not.toBeEmptyDOMElement();

    vi.mocked(useAssignedEnrollments).mockReturnValue({ enrollments: [], totalCount: 0, isLoading: true } as never);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'NOT_STARTED');
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toBeEmptyDOMElement();

    vi.mocked(useAssignedEnrollments).mockReturnValue({ enrollments: [], totalCount: 0, isLoading: false } as never);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'IN_PROGRESS');
    expect(screen.getByRole('status')).toBe(status);
    expect(status).not.toBeEmptyDOMElement();
  });

  it('exports every assigned enrollment that the filters keep', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchAllAssignedEnrollments).mockResolvedValue(enrollments);
    renderPanel();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'OVERDUE');
    await user.click(screen.getByRole('button', { name: /Export CSV/ }));

    await waitFor(() => expect(downloadCSV).toHaveBeenCalled());
    expect(fetchAllAssignedEnrollments).toHaveBeenCalledWith(expect.objectContaining({ status: 'OVERDUE' }));
    const [, rows] = vi.mocked(downloadCSV).mock.lastCall;
    expect(rows[1]).toHaveLength(rows[0].length);
    expect(rows[1].slice(0, 9)).toEqual([
      'Nadia Rahman',
      'nadia',
      'Registering patients',
      2,
      'Overdue',
      0,
      '2026-11-01',
      'grace',
      '2026-12-01',
    ]);
  });

  it('changes the due date only of the courses the filters keep that are not completed', async () => {
    const user = userEvent.setup();
    vi.mocked(userHasAccess).mockReturnValue(true);
    vi.mocked(fetchAllAssignedEnrollments).mockResolvedValue([
      enrollments[0],
      { ...enrollments[1], dateCompleted: '2026-12-01T10:00:00.000+0000' },
    ]);
    renderPanel();

    await user.click(screen.getByRole('button', { name: /Change due dates/ }));

    await waitFor(() =>
      expect(showModal).toHaveBeenCalledWith(
        'training-change-due-date-modal',
        expect.objectContaining({ enrollmentUuids: ['e1'] }),
        expect.any(Function),
      ),
    );
  });
});
