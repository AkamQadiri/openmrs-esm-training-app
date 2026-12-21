import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showModal, showSnackbar } from '@openmrs/esm-framework';
import { createStudent, findTakenUsernames } from '../resources/user.resource';
import BulkStudentCreation from './bulk-student-creation.component';

vi.mock('../resources/user.resource', () => ({ createStudent: vi.fn(), findTakenUsernames: vi.fn() }));

const csv = [
  'username,givenName,familyName,gender,password',
  'amina,Amina,Okafor,F,Secret123',
  'taken,Taken,User,M,Secret223',
  ',Missing,Username,F,Secret323',
  'AMINA,Amina,Again,F,Secret423',
].join('\n');

/** Starts a navigation to another page as single-spa announces it, and returns the function that can hold it. */
function navigateAway() {
  const cancelNavigation = vi.fn();
  window.dispatchEvent(
    new CustomEvent('single-spa:before-routing-event', {
      detail: {
        oldUrl: 'http://localhost/openmrs/spa/training/students/create',
        newUrl: 'http://localhost/openmrs/spa/training/courses',
        cancelNavigation,
      },
    }),
  );
  return cancelNavigation;
}

function closeTab() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('BulkStudentCreation', () => {
  beforeEach(() => {
    vi.mocked(findTakenUsernames).mockResolvedValue(new Set());
  });

  it('marks a row whose username a user already has as needing a fix', async () => {
    const user = userEvent.setup();
    vi.mocked(findTakenUsernames).mockResolvedValue(new Set(['taken']));
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File([csv], 'students.csv', { type: 'text/csv' }),
    );

    expect(findTakenUsernames).toHaveBeenCalledWith(['amina', 'taken', 'AMINA']);
    const rows = within(screen.getByRole('table', { name: 'students.csv' }))
      .getAllByRole('row')
      .slice(1);
    expect(within(rows[1]).getAllByRole('cell')[1]).toHaveTextContent('Needs fixes');
    expect(rows[1]).toHaveTextContent('A user with this username already exists');
  });

  it('stays on the file choice when the usernames cannot be checked', async () => {
    const user = userEvent.setup();
    vi.mocked(findTakenUsernames).mockRejectedValue(new Error('Network error'));
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File([csv], 'students.csv', { type: 'text/csv' }),
    );

    expect(showSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'error', title: 'The usernames could not be checked' }),
    );
    expect(screen.getByLabelText(/Drag and drop a CSV file/)).toBeInTheDocument();
  });

  it('refuses a file that is not saved as UTF-8, and asks for CSV UTF-8', async () => {
    const user = userEvent.setup();
    render(<BulkStudentCreation />);

    // "Hélène" as Excel on a Western Windows PC saves a plain CSV, in Windows-1252.
    const windows1252 = new Uint8Array([0x48, 0xe9, 0x6c, 0xe8, 0x6e, 0x65]);
    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File([new TextEncoder().encode('username,givenName,gender\njdoe,'), windows1252, ',F'], 'class.csv', {
        type: 'text/csv',
      }),
    );

    expect(showSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'error',
        title: 'The file is not saved as UTF-8',
        subtitle: 'In Excel, save it as CSV UTF-8, then choose it again.',
      }),
    );
    expect(findTakenUsernames).not.toHaveBeenCalled();
  });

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

  it('generates a password for a row without one and shows it only in the results', async () => {
    const user = userEvent.setup();
    vi.mocked(createStudent).mockResolvedValue(undefined);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:passwords');
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender,password\njdoe,Jane,F,\nasmith,Alex,M,Secret123'], 'class.csv', {
        type: 'text/csv',
      }),
    );
    await user.click(screen.getByRole('button', { name: /Create/ }));

    const [[, generated], [, given]] = vi.mocked(createStudent).mock.calls;
    expect(generated).toMatch(/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{12}$/);
    expect(given).toBe('Secret123');
    const results = within(await screen.findByRole('table', { name: 'class.csv' }))
      .getAllByRole('row')
      .slice(1);
    expect(results[0]).toHaveTextContent(generated);
    expect(results[1]).not.toHaveTextContent('Secret123');

    await user.click(screen.getByRole('button', { name: /Download passwords/ }));

    expect(await (createObjectURL.mock.calls[0][0] as Blob).text()).toBe(
      `\ufeffusername,password\njdoe,${generated}\n`,
    );
  });

  it('asks before the manager leaves the generated passwords without downloading them', async () => {
    const user = userEvent.setup();
    vi.mocked(createStudent).mockResolvedValue(undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:passwords');
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender\njdoe,Jane,F'], 'class.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: /Create/ }));
    await screen.findByRole('button', { name: /Download passwords/ });

    const cancelNavigation = navigateAway();
    expect(cancelNavigation).toHaveBeenCalled();
    expect(vi.mocked(showModal).mock.lastCall[1]).toMatchObject({ title: 'Leave without the passwords?' });
    expect(closeTab()).toBe(true);

    await user.click(screen.getByRole('button', { name: /Download passwords/ }));

    expect(closeTab()).toBe(false);
  });

  it('asks before the manager leaves while students with generated passwords are being created', async () => {
    const user = userEvent.setup();
    let finishCreating: () => void;
    vi.mocked(createStudent).mockReturnValue(new Promise((resolve) => (finishCreating = () => resolve(undefined))));
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender\njdoe,Jane,F'], 'class.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: /Create/ }));

    expect(navigateAway()).toHaveBeenCalled();
    expect(vi.mocked(showModal).mock.lastCall[1]).toMatchObject({ title: 'Leave without the passwords?' });

    finishCreating();
    await user.click(await screen.findByRole('button', { name: /Download passwords/ }));

    expect(closeTab()).toBe(false);
  });

  it('stops creating students once the manager has left the page', async () => {
    const user = userEvent.setup();
    let finishCreating: () => void;
    vi.mocked(createStudent).mockReset();
    vi.mocked(createStudent).mockReturnValue(new Promise((resolve) => (finishCreating = () => resolve(undefined))));
    const { unmount } = render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender\njdoe,Jane,F\nasmith,Alex,M'], 'class.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: /Create/ }));
    unmount();
    finishCreating();
    await new Promise((resolve) => setTimeout(resolve));

    expect(createStudent).toHaveBeenCalledTimes(1);
  });

  it('asks before Create more students leaves the generated passwords without downloading them', async () => {
    const user = userEvent.setup();
    vi.mocked(createStudent).mockResolvedValue(undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:passwords');
    render(<BulkStudentCreation />);

    await user.upload(
      screen.getByLabelText(/Drag and drop a CSV file/),
      new File(['username,givenName,gender\njdoe,Jane,F'], 'class.csv', { type: 'text/csv' }),
    );
    await user.click(screen.getByRole('button', { name: /Create/ }));
    await screen.findByRole('button', { name: /Download passwords/ });

    vi.mocked(showModal).mockClear();
    await user.click(screen.getByRole('button', { name: 'Create more students' }));
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    expect(props).toMatchObject({ title: 'Leave without the passwords?' });
    onClose();
    expect(await screen.findByRole('button', { name: /Download passwords/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Download passwords/ }));
    vi.mocked(showModal).mockClear();
    await user.click(screen.getByRole('button', { name: 'Create more students' }));

    expect(showModal).not.toHaveBeenCalled();
    expect(await screen.findByLabelText(/Drag and drop a CSV file/)).toBeInTheDocument();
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
