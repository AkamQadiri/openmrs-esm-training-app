import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
import { retireStudentMetadata, useStudentMetadata } from '../resources/student-metadata.resource';
import StudentMetadataPage from './student-metadata.component';

vi.mock('../resources/student-metadata.resource', () => ({
  retireStudentMetadata: vi.fn(),
  useStudentMetadata: vi.fn(),
}));

const base = { studentName: 'Nadia Rahman', courseName: 'Concepts', dateSubmitted: 1766188800000 };

describe('StudentMetadataPage', () => {
  it('retires a concept a student created once the manager confirms it, and finds items by student', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    vi.mocked(useStudentMetadata).mockReturnValue({
      metadata: [
        { ...base, type: 'CONCEPT', uuid: 'c1', name: 'Practice weight', retired: false, exerciseName: 'Weight' },
        {
          ...base,
          type: 'FORM',
          uuid: 'f1',
          name: 'Practice intake',
          retired: true,
          exerciseName: 'Intake',
          studentName: 'Sam Okoye',
        },
      ],
      isLoading: false,
      mutate,
    } as unknown as ReturnType<typeof useStudentMetadata>);
    vi.mocked(retireStudentMetadata).mockResolvedValue(undefined as never);
    render(<StudentMetadataPage />);

    expect(within(screen.getByRole('row', { name: /Practice intake/ })).getByText('Retired')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('row', { name: /Practice weight/ })).getByRole('button', { name: 'Retire' }),
    );
    const [, { onConfirm }, onClose] = vi.mocked(showModal).mock.lastCall as [
      string,
      { onConfirm: () => void },
      () => void,
    ];
    onClose();
    onConfirm();
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(retireStudentMetadata).toHaveBeenCalledWith('c1');

    await user.type(screen.getByRole('searchbox'), 'sam');
    expect(screen.queryByRole('row', { name: /Practice weight/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Practice intake/ })).toBeInTheDocument();
  });
});
