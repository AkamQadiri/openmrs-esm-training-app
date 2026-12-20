import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
import {
  retireStudentMetadata,
  useRevalidateStudentMetadata,
  useStudentMetadata,
} from '../resources/student-metadata.resource';
import StudentMetadataPage from './student-metadata.component';

vi.mock('../resources/student-metadata.resource', () => ({
  retireStudentMetadata: vi.fn(),
  useRevalidateStudentMetadata: vi.fn(),
  useStudentMetadata: vi.fn(),
}));

const base = { studentName: 'Nadia Rahman', courseName: 'Concepts', dateSubmitted: 1766188800000 };
const metadata = [
  { ...base, type: 'CONCEPT', uuid: 'c1', name: 'Practice weight', retired: false, exerciseName: 'Weight' },
  { ...base, type: 'CONCEPT', uuid: 'c2', name: 'Practice height', retired: false, exerciseName: 'Height' },
  { ...base, type: 'FORM', uuid: 'f1', name: 'Practice intake', retired: true, exerciseName: 'Intake' },
];

function renderPage() {
  const revalidate = vi.fn();
  vi.mocked(useRevalidateStudentMetadata).mockReturnValue(revalidate);
  vi.mocked(useStudentMetadata).mockReturnValue({
    metadata,
    totalCount: metadata.length,
    currentPage: 1,
    goTo: vi.fn(),
    isLoading: false,
  } as unknown as ReturnType<typeof useStudentMetadata>);
  vi.mocked(retireStudentMetadata).mockResolvedValue(undefined as never);
  render(<StudentMetadataPage />);
  return { revalidate };
}

function confirmLastModal() {
  const [, { onConfirm }, onClose] = vi.mocked(showModal).mock.lastCall as [
    string,
    { onConfirm: () => void },
    () => void,
  ];
  onClose();
  onConfirm();
}

describe('StudentMetadataPage', () => {
  it('retires a concept a student created once the manager confirms it', async () => {
    const user = userEvent.setup();
    const { revalidate } = renderPage();

    expect(within(screen.getByRole('row', { name: /Practice intake/ })).getByText('Retired')).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('row', { name: /Practice weight/ })).getByRole('button', { name: 'Retire: {{name}}' }),
    );
    confirmLastModal();

    await waitFor(() => expect(revalidate).toHaveBeenCalled());
    expect(retireStudentMetadata).toHaveBeenCalledWith('c1');
  });

  it('retires the selected concepts and forms together, and offers no selection of a retired one', async () => {
    const user = userEvent.setup();
    const { revalidate } = renderPage();

    expect(screen.getAllByRole('checkbox', { name: 'Select {{name}}' })[2]).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    await user.click(screen.getByRole('button', { name: 'Retire selected ({{count}})' }));
    confirmLastModal();

    await waitFor(() => expect(revalidate).toHaveBeenCalled());
    expect(retireStudentMetadata).toHaveBeenCalledTimes(2);
    expect(retireStudentMetadata).toHaveBeenCalledWith('c1');
    expect(retireStudentMetadata).toHaveBeenCalledWith('c2');
    expect(screen.getByRole('button', { name: 'Retire selected ({{count}})' })).toBeDisabled();
  });

  it('searches on the server', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('searchbox'), 'nadia');

    await waitFor(() => expect(useStudentMetadata).toHaveBeenLastCalledWith('nadia', 10));
  });
});
