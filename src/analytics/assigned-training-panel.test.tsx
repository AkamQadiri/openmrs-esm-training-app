import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fetchAllAssignedEnrollments, useAssignedEnrollments } from '../resources/analytics.resource';
import { useAllCourses } from '../resources/course.resource';
import { useRoles } from '../resources/user.resource';
import { type AssignedEnrollment } from '../types';
import { downloadCSV } from '../utils/csv';
import AssignedTrainingPanel from './assigned-training-panel.component';

vi.mock('../resources/analytics.resource', () => ({
  fetchAllAssignedEnrollments: vi.fn(),
  useAssignedEnrollments: vi.fn(),
}));
vi.mock('../resources/course.resource', () => ({ useAllCourses: vi.fn() }));
vi.mock('../resources/user.resource', () => ({ useRoles: vi.fn() }));
vi.mock('../utils/csv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/csv')>()),
  downloadCSV: vi.fn(),
}));

const student = { uuid: 'u1', display: 'nadia', person: { display: 'Nadia Rahman' } };
const enrollments: Array<AssignedEnrollment> = [
  {
    uuid: 'e1',
    user: student,
    course: { uuid: 'c1', display: 'Registering patients' },
    progressPercentage: 0,
    dateEnrolled: '2026-11-01T10:00:00.000+0000',
    dateDue: '2026-12-01T12:00:00.000+0000',
    assigned: true,
  },
  {
    uuid: 'e2',
    user: student,
    course: { uuid: 'c2', display: 'Concepts' },
    progressPercentage: 40,
    dateEnrolled: '2026-11-01T10:00:00.000+0000',
    lastAccessedModule: { uuid: 'm1' },
    assigned: true,
  },
];

function renderPanel() {
  vi.mocked(useAllCourses).mockReturnValue({ courses: [] } as never);
  vi.mocked(useRoles).mockReturnValue({ roles: [{ uuid: 'r1', display: 'Nurse' }] } as never);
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
  it('shows where each student is in each assigned course, and filters by role and status', async () => {
    const user = userEvent.setup();
    renderPanel();

    expect(within(screen.getByRole('row', { name: /Registering patients/ })).getByText('Overdue')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Concepts/ })).getByText('In progress')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'NOT_STARTED');
    await user.click(screen.getByRole('combobox', { name: 'Role' }));
    await user.click(screen.getByRole('option', { name: 'Nurse' }));

    expect(useAssignedEnrollments).toHaveBeenLastCalledWith(
      { courseUuid: undefined, roleUuid: 'r1', status: 'NOT_STARTED', query: '' },
      10,
    );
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
    expect(rows[1]).toEqual(['Nadia Rahman', 'nadia', 'Registering patients', 'Overdue', 0, '2026-12-01', '', '', '']);
  });
});
