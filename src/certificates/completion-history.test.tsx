import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useUserCompletions } from '../resources/completion.resource';
import { type CourseCompletion } from '../types';
import CompletionHistory from './completion-history.component';

vi.mock('../resources/completion.resource', () => ({ useUserCompletions: vi.fn() }));

const completion = (uuid: string, verificationCode: string, dateCompleted: string): CourseCompletion => ({
  uuid,
  verificationCode,
  user: { uuid: 'amina-uuid', display: 'amina' },
  course: { uuid: 'c1', display: 'Registering patients' },
  dateCompleted,
  score: 90,
  passMark: 80,
  passed: true,
  status: 'VALID',
  dateExpires: null,
  revokeReason: null,
});

describe('CompletionHistory', () => {
  it('lists every completion of a course, those from before a reset included, each linked to its verification', () => {
    vi.mocked(useUserCompletions).mockReturnValue({
      completions: [
        completion('second', 'K7QX-2M9P', '2026-12-10T10:00:00.000+0000'),
        completion('first', 'A1B2-C3D4', '2026-11-01T10:00:00.000+0000'),
      ],
      isLoading: false,
    } as ReturnType<typeof useUserCompletions>);
    render(<CompletionHistory userUuid="amina-uuid" />);

    const rows = within(screen.getByRole('table', { name: 'Completion history' }))
      .getAllByRole('row')
      .slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole('link', { name: 'K7QX-2M9P' })).toHaveAttribute(
      'href',
      '/spa/training/verify?code=K7QX-2M9P',
    );
    expect(within(rows[1]).getByRole('link', { name: 'A1B2-C3D4' })).toBeInTheDocument();
    expect(useUserCompletions).toHaveBeenCalledWith('amina-uuid');
  });

  it('links a student to their own certificates, except a revoked one, which it gives the reason of', () => {
    vi.mocked(useUserCompletions).mockReturnValue({
      completions: [
        completion('second', 'K7QX-2M9P', '2026-12-10T10:00:00.000+0000'),
        {
          ...completion('first', 'A1B2-C3D4', '2026-11-01T10:00:00.000+0000'),
          status: 'REVOKED',
          revokeReason: 'Shared',
        },
      ],
      isLoading: false,
    } as ReturnType<typeof useUserCompletions>);
    render(<CompletionHistory userUuid="amina-uuid" isOwn />);

    expect(screen.getByRole('table', { name: 'My certificates' })).toHaveTextContent('Shared');
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/spa/training/certificates/second',
    ]);
  });
});
