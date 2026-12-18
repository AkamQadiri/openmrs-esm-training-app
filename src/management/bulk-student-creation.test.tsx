import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createStudent } from '../resources/user.resource';
import BulkStudentCreation from './bulk-student-creation.component';

vi.mock('../resources/user.resource', () => ({ createStudent: vi.fn() }));

const csv = [
  'username,givenName,familyName,gender,password',
  'amina,Amina,Okafor,F,secret1',
  'taken,Taken,User,M,secret2',
  ',Missing,Username,F,secret3',
  'AMINA,Amina,Again,F,secret4',
].join('\n');

describe('BulkStudentCreation', () => {
  it('creates only the rows that are ready and reports each by its row in the file', async () => {
    const user = userEvent.setup();
    vi.mocked(createStudent).mockImplementation(async (student) => {
      if (student.username === 'taken') {
        throw { responseBody: { error: { message: '[Username taken is already in use.]' } } };
      }
      return undefined;
    });
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File([csv], 'students.csv', { type: 'text/csv' }),
    );

    const rows = within(screen.getByRole('table', { name: 'students.csv' }))
      .getAllByRole('row')
      .slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[1].textContent)).toEqual([
      'Ready',
      'Ready',
      'Needs fixes',
      'Needs fixes',
    ]);
    expect(rows[3]).toHaveTextContent('An earlier row has this username');

    await user.click(screen.getByRole('button', { name: /Create/ }));

    expect(vi.mocked(createStudent).mock.calls.map(([student]) => student.username)).toEqual(['amina', 'taken']);
    const results = within(await screen.findByRole('table', { name: 'students.csv' }))
      .getAllByRole('row')
      .slice(1);
    expect(results.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['2', '3']);
    expect(results[0]).toHaveTextContent('Created');
    expect(results[1]).toHaveTextContent('FailedtakenTakenUserMUsername taken is already in use.');
  });

  it('shows each value as the file has it', async () => {
    const user = userEvent.setup();
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender\njdoe,Jane,male'], 'students.csv', { type: 'text/csv' }),
    );

    const [row] = within(screen.getByRole('table', { name: 'students.csv' }))
      .getAllByRole('row')
      .slice(1);
    expect(within(row).getAllByRole('cell')[5]).toHaveTextContent(/^male$/);
  });
});
